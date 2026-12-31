import { badgeIconForRole } from '../shared/badgeIcons.js';
import {
  ChannelConfig,
  ChannelLiveState,
  ChatBadge,
  ChatMessage,
  ChatSegment,
  StreamInfo
} from '../shared/types.js';
import { buildYouTubeLiveUrl, buildYouTubeStreamsUrl } from './channelParser.js';
import { fetchWithTimeout } from './http.js';
import { isAllowedFetchUrl, sanitizeCssColor, sanitizeImageUrl } from './security.js';

const YT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
  Cookie: 'CONSENT=YES+cb'
};

const AUTHOR_PALETTE = [
  '#F59E0B',
  '#38BDF8',
  '#34D399',
  '#FB7185',
  '#A78BFA',
  '#FBBF24',
  '#2DD4BF',
  '#F472B6'
];

export function pickAuthorColor(author: string): string {
  let hash = 0;
  for (let i = 0; i < author.length; i += 1) {
    hash = (hash * 31 + author.charCodeAt(i)) >>> 0;
  }
  return AUTHOR_PALETTE[hash % AUTHOR_PALETTE.length];
}

export function extractJsonObjectAfter(html: string, markerRegex: RegExp): Record<string, any> | null {
  const match = markerRegex.exec(html);
  if (!match) return null;

  let idx = match.index + match[0].length;
  while (idx < html.length && html[idx] !== '{') {
    idx += 1;
  }
  if (idx >= html.length) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = idx; i < html.length; i += 1) {
    const ch = html[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(idx, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

export interface ParsedYouTubeWatchPage {
  channelExists: boolean;
  apiKey: string | null;
  clientVersion: string;
  videoId: string | null;
  title: string | null;
  channelName: string | null;
  avatarUrl: string | null;
  isLive: boolean;
  isUpcoming: boolean;
  viewerCount: number | null;
  continuation: string | null;
}

function extractContinuationFromData(data: Record<string, any> | null): string | null {
  if (!data) return null;
  const liveChat = data?.contents?.twoColumnWatchNextResults?.conversationBar?.liveChatRenderer;
  if (!liveChat) return null;

  const first = liveChat?.continuations?.[0];
  return (
    first?.reloadContinuationData?.continuation ||
    first?.invalidationContinuationData?.continuation ||
    first?.timedContinuationData?.continuation ||
    null
  );
}

function parseViewerCount(rawText: string | undefined): number | null {
  if (!rawText) return null;
  const digits = rawText.replace(/[^0-9]/g, '');
  if (!digits) return null;
  const num = Number.parseInt(digits, 10);
  return Number.isFinite(num) ? num : null;
}

export function parseYouTubeWatchPage(html: string): ParsedYouTubeWatchPage {
  const apiKeyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
  const verMatch = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/);
  const playerResponse = extractJsonObjectAfter(html, /(?:var\s+ytInitialPlayerResponse\s*=|"ytInitialPlayerResponse"\s*:)/);
  const initialData = extractJsonObjectAfter(html, /(?:var\s+ytInitialData\s*=|"ytInitialData"\s*:)/);

  const videoDetails = playerResponse?.videoDetails ?? null;
  const microformat = playerResponse?.microformat?.playerMicroformatRenderer ?? null;
  const liveDetails = microformat?.liveBroadcastDetails ?? null;

  const channelMeta = initialData?.metadata?.channelMetadataRenderer ?? null;
  const videoId = typeof videoDetails?.videoId === 'string' ? videoDetails.videoId : null;
  const title = typeof videoDetails?.title === 'string' ? videoDetails.title : null;

  const ownerRenderer =
    initialData?.contents?.twoColumnWatchNextResults?.results?.results?.contents
      ?.find((c: any) => c?.videoSecondaryInfoRenderer)
      ?.videoSecondaryInfoRenderer?.owner?.videoOwnerRenderer ?? null;

  const channelName =
    (typeof videoDetails?.author === 'string' && videoDetails.author) ||
    (typeof channelMeta?.title === 'string' && channelMeta.title) ||
    (typeof ownerRenderer?.title?.runs?.[0]?.text === 'string' && ownerRenderer.title.runs[0].text) ||
    null;

  const rawAvatar =
    channelMeta?.avatar?.thumbnails?.[0]?.url ||
    ownerRenderer?.thumbnail?.thumbnails?.[0]?.url ||
    null;
  const avatarUrl = sanitizeImageUrl(rawAvatar) ?? null;

  const isLive = Boolean(videoDetails?.isLive === true || liveDetails?.isLiveNow === true);
  const isUpcoming = Boolean(
    !isLive &&
      (videoDetails?.isUpcoming === true ||
        playerResponse?.playabilityStatus?.status === 'LIVE_STREAM_OFFLINE')
  );

  let viewerCount: number | null = null;
  const primaryRenderer =
    initialData?.contents?.twoColumnWatchNextResults?.results?.results?.contents?.find(
      (c: any) => c?.videoPrimaryInfoRenderer
    )?.videoPrimaryInfoRenderer ?? null;
  const viewRuns =
    primaryRenderer?.viewCount?.videoViewCountRenderer?.viewCount?.runs ||
    primaryRenderer?.viewCount?.videoViewCountRenderer?.shortViewCount?.runs;
  if (Array.isArray(viewRuns)) {
    const joined = viewRuns.map((r: any) => r?.text || '').join('');
    if (/watching/i.test(joined)) {
      viewerCount = parseViewerCount(joined);
    }
  }

  const continuation = extractContinuationFromData(initialData);
  const channelExists = Boolean(playerResponse || initialData || channelMeta);

  return {
    channelExists,
    apiKey: apiKeyMatch?.[1] ?? null,
    clientVersion: verMatch?.[1] ?? '2.20261203.03.00',
    videoId,
    title,
    channelName,
    avatarUrl,
    isLive,
    isUpcoming,
    viewerCount,
    continuation
  };
}

export function parseYouTubeStreamsTab(html: string): {
  streams: StreamInfo[];
  channelName: string | null;
  avatarUrl: string | null;
} {
  const initialData = extractJsonObjectAfter(html, /(?:var\s+ytInitialData\s*=|"ytInitialData"\s*:)/);
  if (!initialData) {
    return { streams: [], channelName: null, avatarUrl: null };
  }

  const channelMeta = initialData?.metadata?.channelMetadataRenderer ?? null;
  const channelName = typeof channelMeta?.title === 'string' ? channelMeta.title : null;
  const avatarUrl = sanitizeImageUrl(channelMeta?.avatar?.thumbnails?.[0]?.url) ?? null;

  const tabs: any[] = initialData?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
  const selectedTab = tabs.find((t) => t?.tabRenderer?.selected) || tabs[0];
  const contents: any[] =
    selectedTab?.tabRenderer?.content?.richGridRenderer?.contents || [];

  const streams: StreamInfo[] = [];
  const seen = new Set<string>();

  for (const item of contents) {
    const content = item?.richItemRenderer?.content;
    if (!content) continue;

    // Handle modern YouTube lockupViewModel
    if (content.lockupViewModel) {
      const lvm = content.lockupViewModel;
      const vid = lvm.contentId;
      if (typeof vid !== 'string' || seen.has(vid)) continue;
      const overlays: any[] = lvm?.contentImage?.thumbnailViewModel?.overlays || [];
      const isLive = overlays.some((ov) =>
        ov?.thumbnailBottomOverlayViewModel?.badges?.some(
          (b: any) => b?.thumbnailBadgeViewModel?.badgeStyle === 'THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE'
        )
      );
      if (isLive) {
        seen.add(vid);
        const title =
          lvm?.metadata?.lockupMetadataViewModel?.title?.content || `Live (${vid})`;
        streams.push({ videoId: vid, title, viewerCount: null, isLive: true });
      }
      continue;
    }

    // Handle classic videoRenderer
    if (content.videoRenderer) {
      const vr = content.videoRenderer;
      const vid = vr.videoId;
      if (typeof vid !== 'string' || seen.has(vid)) continue;
      const isLive =
        vr.badges?.some(
          (b: any) => b?.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_LIVE_NOW'
        ) ||
        vr.thumbnailOverlays?.some(
          (o: any) => o?.thumbnailOverlayTimeStatusRenderer?.style === 'LIVE'
        );
      if (isLive) {
        seen.add(vid);
        const title = Array.isArray(vr.title?.runs)
          ? vr.title.runs.map((r: any) => r?.text || '').join('')
          : vr.title?.simpleText || `Live (${vid})`;
        streams.push({ videoId: vid, title, viewerCount: null, isLive: true });
      }
    }
  }

  return { streams, channelName, avatarUrl };
}

function parseYouTubeRuns(runs: any[] | undefined): { segments: ChatSegment[]; rawText: string } {
  if (!Array.isArray(runs)) return { segments: [], rawText: '' };
  const segments: ChatSegment[] = [];
  let rawText = '';

  for (const run of runs) {
    if (typeof run?.text === 'string') {
      segments.push({ type: 'text', text: run.text });
      rawText += run.text;
    } else if (run?.emoji) {
      const emoji = run.emoji;
      const shortcut =
        emoji.shortcuts?.[0] || emoji.emojiId || ':emoji:';
      const rawUrl = emoji.image?.thumbnails?.[0]?.url;
      const safeUrl = sanitizeImageUrl(rawUrl);
      if (safeUrl) {
        segments.push({ type: 'emote', name: shortcut, url: safeUrl });
        rawText += shortcut;
      } else {
        segments.push({ type: 'text', text: shortcut });
        rawText += shortcut;
      }
    }
  }

  return { segments, rawText };
}

function parseYouTubeBadges(rawBadges: any[] | undefined): ChatBadge[] {
  if (!Array.isArray(rawBadges)) return [];
  const badges: ChatBadge[] = [];

  for (const entry of rawBadges) {
    const r = entry?.liveChatAuthorBadgeRenderer;
    if (!r) continue;
    const tooltip = typeof r.tooltip === 'string' ? r.tooltip : 'Badge';
    const iconType = r.icon?.iconType;
    const iconUrl = sanitizeImageUrl(r.customThumbnail?.thumbnails?.[0]?.url);

    let role: ChatBadge['role'] = 'other';
    if (iconType === 'OWNER') role = 'broadcaster';
    else if (iconType === 'MODERATOR') role = 'moderator';
    else if (iconType === 'VERIFIED') role = 'staff';
    else if (/member/i.test(tooltip) || iconUrl) role = 'member';

    badges.push({
      label: tooltip,
      iconUrl: iconUrl || badgeIconForRole(role),
      role
    });
  }

  return badges;
}

function uint32ArgbToHex(argb: number | undefined, fallback: string): string {
  if (typeof argb !== 'number' || !Number.isFinite(argb)) return fallback;
  const rgb = (argb & 0xffffff).toString(16).padStart(6, '0');
  return `#${rgb}`;
}

export interface ParsedChatBatch {
  messages: ChatMessage[];
  deletions: Array<{ messageId?: string; authorId?: string }>;
}

export function parseYouTubeChatActions(
  actions: any[],
  channel: Pick<ChannelConfig, 'id' | 'displayName' | 'accentColor'>,
  videoId: string
): ParsedChatBatch {
  const messages: ChatMessage[] = [];
  const deletions: Array<{ messageId?: string; authorId?: string }> = [];

  for (const action of actions) {
    if (action?.markChatItemAsDeletedAction?.targetItemId) {
      deletions.push({ messageId: action.markChatItemAsDeletedAction.targetItemId });
      continue;
    }
    if (action?.markChatItemsByAuthorAsDeletedAction?.externalChannelId) {
      deletions.push({
        authorId: action.markChatItemsByAuthorAsDeletedAction.externalChannelId
      });
      continue;
    }

    const item = action?.addChatItemAction?.item;
    if (!item) continue;

    const renderer =
      item.liveChatTextMessageRenderer ||
      item.liveChatPaidMessageRenderer ||
      item.liveChatPaidStickerRenderer ||
      item.liveChatMembershipItemRenderer;
    if (!renderer || typeof renderer.id !== 'string') continue;

    const author =
      renderer.authorName?.simpleText ||
      renderer.authorName?.runs?.map((r: any) => r?.text || '').join('') ||
      'YouTube User';

    const badges = parseYouTubeBadges(renderer.authorBadges);
    const isOwner = badges.some((b) => b.role === 'broadcaster');
    const isMod = badges.some((b) => b.role === 'moderator');
    const authorColor = isOwner
      ? '#F59E0B'
      : isMod
        ? '#38BDF8'
        : pickAuthorColor(author);

    const timestampUsec = Number(renderer.timestampUsec);
    const timestamp = Number.isFinite(timestampUsec) && timestampUsec > 0
      ? Math.floor(timestampUsec / 1000)
      : Date.now();

    const authorAvatar = sanitizeImageUrl(renderer.authorPhoto?.thumbnails?.[0]?.url) ?? null;

    let eventType: ChatMessage['eventType'] = 'chat';
    let runs = renderer.message?.runs;
    let highlightAmount: string | undefined;
    let highlightColor: string | undefined;

    if (item.liveChatPaidMessageRenderer) {
      eventType = 'superchat';
      highlightAmount = renderer.purchaseAmountText?.simpleText;
      highlightColor = sanitizeCssColor(
        uint32ArgbToHex(renderer.bodyBackgroundColor, '#D97706'),
        '#D97706'
      );
    } else if (item.liveChatPaidStickerRenderer) {
      eventType = 'superchat';
      highlightAmount = renderer.purchaseAmountText?.simpleText;
      highlightColor = sanitizeCssColor(
        uint32ArgbToHex(renderer.backgroundColor, '#D97706'),
        '#D97706'
      );
      runs = [{ text: `Sent a Super Sticker (${highlightAmount || 'Super Chat'})` }];
    } else if (item.liveChatMembershipItemRenderer) {
      eventType = 'membership';
      const subText = renderer.headerSubtext?.runs?.map((r: any) => r?.text || '').join('') || 'New Channel Member';
      highlightAmount = 'Member';
      highlightColor = '#047857';
      if (!runs) {
        runs = [{ text: subText }];
      }
    }

    const { segments, rawText } = parseYouTubeRuns(runs);
    if (segments.length === 0 && !highlightAmount) continue;

    messages.push({
      id: `yt:${renderer.id}`,
      channelId: channel.id,
      channelLabel: channel.displayName,
      channelColor: channel.accentColor,
      platform: 'youtube',
      videoId,
      eventType,
      author,
      authorId: renderer.authorExternalChannelId,
      authorColor,
      authorAvatar,
      badges,
      segments: segments.length > 0 ? segments : [{ type: 'text', text: highlightAmount || '' }],
      rawText: rawText || highlightAmount || '',
      highlightAmount,
      highlightColor,
      timestamp
    });
  }

  return { messages, deletions };
}

export interface YouTubeMonitorCallbacks {
  onLiveState: (channelId: string, state: Partial<ChannelLiveState>, meta?: { displayName?: string; avatarUrl?: string | null }) => void;
  onMessages: (messages: ChatMessage[]) => void;
  onDelete: (payload: { channelId: string; messageId?: string; authorId?: string }) => void;
}

interface ActiveChatLoop {
  videoId: string;
  abort: AbortController;
}

export class YouTubeChannelWorker {
  private channel: ChannelConfig;
  private callbacks: YouTubeMonitorCallbacks;
  private loops = new Map<string, ActiveChatLoop>();
  private seenIds = new Set<string>();
  private checkInFlight = false;

  constructor(channel: ChannelConfig, callbacks: YouTubeMonitorCallbacks) {
    this.channel = channel;
    this.callbacks = callbacks;
  }

  public updateChannel(channel: ChannelConfig): void {
    this.channel = channel;
  }

  public getConnectedVideoIds(): string[] {
    return Array.from(this.loops.keys());
  }

  public async checkLiveStatus(): Promise<ChannelLiveState> {
    if (this.checkInFlight) {
      return this.channel.liveState;
    }
    this.checkInFlight = true;

    try {
      const liveUrl = buildYouTubeLiveUrl(this.channel.handleOrLogin, this.channel.pinnedVideoId);
      if (!isAllowedFetchUrl(liveUrl)) {
        throw new Error('Blocked non-YouTube URL.');
      }

      const res = await fetchWithTimeout(liveUrl, { headers: YT_HEADERS }, 15_000);
      if (res.status === 404) {
        const offlineState: ChannelLiveState = {
          status: 'error',
          isLive: false,
          activeStreams: [],
          videoId: null,
          streamTitle: null,
          viewerCount: null,
          lastCheckedAt: new Date().toISOString(),
          lastError: 'YouTube channel not found (404).',
          chatConnected: this.loops.size > 0
        };
        this.callbacks.onLiveState(this.channel.id, offlineState);
        return offlineState;
      }

      const html = await res.text();
      const parsed = parseYouTubeWatchPage(html);

      const streams: StreamInfo[] = [];
      if (parsed.videoId && (parsed.isLive || parsed.isUpcoming)) {
        streams.push({
          videoId: parsed.videoId,
          title: parsed.title || 'YouTube Live',
          viewerCount: parsed.viewerCount,
          isLive: parsed.isLive,
          isUpcoming: parsed.isUpcoming
        });
      }

      let channelName = parsed.channelName;
      let avatarUrl = parsed.avatarUrl;

      // Also scan /streams tab when watching a channel handle/ID so multiple concurrent streams are detected.
      if (!this.channel.pinnedVideoId) {
        const streamsUrl = buildYouTubeStreamsUrl(this.channel.handleOrLogin);
        if (streamsUrl && isAllowedFetchUrl(streamsUrl)) {
          try {
            const sRes = await fetchWithTimeout(streamsUrl, { headers: YT_HEADERS }, 15_000);
            if (sRes.ok) {
              const sHtml = await sRes.text();
              const tabInfo = parseYouTubeStreamsTab(sHtml);
              channelName = channelName || tabInfo.channelName;
              avatarUrl = avatarUrl || tabInfo.avatarUrl;
              for (const s of tabInfo.streams) {
                if (!streams.some((existing) => existing.videoId === s.videoId)) {
                  streams.push(s);
                }
              }
            }
          } catch {
            // /live already succeeded; ignore transient /streams failure.
          }
        }
      }

      const liveStreams = streams.filter((s) => s.isLive);
      const isLive = liveStreams.length > 0;
      const isUpcoming = !isLive && streams.some((s) => s.isUpcoming);
      const primary = liveStreams[0] || streams[0] || null;

      const status: ChannelLiveState['status'] = isLive
        ? 'live'
        : isUpcoming
          ? 'upcoming'
          : 'offline';

      const nextState: ChannelLiveState = {
        status,
        isLive,
        activeStreams: streams,
        videoId: primary?.videoId ?? null,
        streamTitle: primary?.title ?? null,
        viewerCount: primary?.viewerCount ?? null,
        lastCheckedAt: new Date().toISOString(),
        lastError: null,
        chatConnected: this.loops.size > 0
      };

      this.callbacks.onLiveState(this.channel.id, nextState, {
        displayName: channelName || undefined,
        avatarUrl
      });

      return nextState;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to check YouTube status';
      const errState: ChannelLiveState = {
        ...this.channel.liveState,
        status: 'error',
        lastCheckedAt: new Date().toISOString(),
        lastError: msg,
        chatConnected: this.loops.size > 0
      };
      this.callbacks.onLiveState(this.channel.id, errState);
      return errState;
    } finally {
      this.checkInFlight = false;
    }
  }

  public syncChatConnections(shouldConnect: boolean, targetVideoIds: string[]): void {
    if (!shouldConnect || targetVideoIds.length === 0) {
      this.stopAllChats();
      return;
    }

    const desired = new Set(targetVideoIds.slice(0, 3));
    for (const [vid, loop] of this.loops.entries()) {
      if (!desired.has(vid)) {
        loop.abort.abort();
        this.loops.delete(vid);
      }
    }

    for (const vid of desired) {
      if (!this.loops.has(vid)) {
        this.startChatLoop(vid);
      }
    }

    this.callbacks.onLiveState(this.channel.id, {
      chatConnected: this.loops.size > 0
    });
  }

  public stopAllChats(): void {
    if (this.loops.size === 0) return;
    for (const loop of this.loops.values()) {
      loop.abort.abort();
    }
    this.loops.clear();
    this.callbacks.onLiveState(this.channel.id, { chatConnected: false });
  }

  private startChatLoop(videoId: string): void {
    const abort = new AbortController();
    this.loops.set(videoId, { videoId, abort });
    void this.runChatLoop(videoId, abort.signal);
  }

  private async runChatLoop(videoId: string, signal: AbortSignal): Promise<void> {
    let apiKey: string | null = null;
    let clientVersion = '2.20261203.03.00';
    let continuation: string | null = null;
    let firstBatch = true;
    let backoffMs = 2000;

    while (!signal.aborted) {
      try {
        if (!apiKey || !continuation) {
          const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
          const res = await fetchWithTimeout(watchUrl, { headers: YT_HEADERS }, 15_000, signal);
          const html = await res.text();
          const parsed = parseYouTubeWatchPage(html);
          apiKey = parsed.apiKey;
          clientVersion = parsed.clientVersion;
          continuation = parsed.continuation;

          if (!apiKey || !continuation) {
            await delay(10000, signal);
            continue;
          }
          firstBatch = true;
        }

        const chatRes = await fetchWithTimeout(
          `https://www.youtube.com/youtubei/v1/live_chat/get_live_chat?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: {
              ...YT_HEADERS,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              context: {
                client: {
                  clientName: 'WEB',
                  clientVersion
                }
              },
              continuation
            })
          },
          15_000,
          signal
        );

        if (!chatRes.ok) {
          throw new Error(`YouTube chat HTTP ${chatRes.status}`);
        }

        const data = (await chatRes.json()) as Record<string, any>;
        const liveCont = data?.continuationContents?.liveChatContinuation;
        if (!liveCont) {
          // Stream chat ended or continuation expired
          continuation = null;
          await delay(5000, signal);
          continue;
        }

        const actions: any[] = liveCont.actions || [];
        const { messages, deletions } = parseYouTubeChatActions(actions, this.channel, videoId);

        // Deduplicate messages and skip flooding old history on initial attach (keep latest 10 on first load)
        const freshMessages: ChatMessage[] = [];
        const sliceStart = firstBatch && messages.length > 10 ? messages.length - 10 : 0;
        for (let i = 0; i < messages.length; i += 1) {
          const m = messages[i];
          if (this.seenIds.has(m.id)) continue;
          this.seenIds.add(m.id);
          if (this.seenIds.size > 5000) {
            const oldest = this.seenIds.values().next().value;
            if (oldest) this.seenIds.delete(oldest);
          }
          if (i >= sliceStart) {
            freshMessages.push(m);
          }
        }
        firstBatch = false;

        if (freshMessages.length > 0) {
          this.callbacks.onMessages(freshMessages);
        }
        for (const d of deletions) {
          this.callbacks.onDelete({
            channelId: this.channel.id,
            messageId: d.messageId ? `yt:${d.messageId}` : undefined,
            authorId: d.authorId
          });
        }

        const nextContObj = liveCont.continuations?.[0];
        const nextCont =
          nextContObj?.invalidationContinuationData ||
          nextContObj?.timedContinuationData ||
          nextContObj?.reloadContinuationData;

        continuation = nextCont?.continuation || null;
        const waitMs = Math.max(1000, Math.min(Number(nextCont?.timeoutMs) || 2500, 10000));
        backoffMs = 2000;
        await delay(waitMs, signal);
      } catch (err) {
        if (signal.aborted) break;
        const msg = err instanceof Error ? err.message : 'YouTube chat error';
        this.callbacks.onLiveState(this.channel.id, { lastError: msg });
        continuation = null;
        await delay(backoffMs, signal);
        backoffMs = Math.min(backoffMs * 2, 30000);
      }
    }
  }
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
