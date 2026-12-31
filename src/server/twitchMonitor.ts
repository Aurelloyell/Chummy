import WebSocket from 'ws';
import { badgeIconForRole } from '../shared/badgeIcons.js';
import {
  ChannelConfig,
  ChannelLiveState,
  ChatBadge,
  ChatMessage,
  ChatSegment
} from '../shared/types.js';
import { fetchWithTimeout } from './http.js';
import { isAllowedFetchUrl, sanitizeCssColor, sanitizeImageUrl } from './security.js';
import { applyThirdPartyEmotes, EmoteMap, ThirdPartyEmoteCache } from './thirdPartyEmotes.js';
import { pickAuthorColor } from './youtubeMonitor.js';

const TWITCH_GQL_URL = 'https://gql.twitch.tv/gql';
const TWITCH_WEB_CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko';
const TWITCH_IRC_WS = 'wss://irc-ws.chat.twitch.tv:443';
const TWITCH_GLOBAL_BADGES_URL = 'https://api.ivr.fi/v2/twitch/badges/global';
const TWITCH_CHANNEL_BADGES_URL = 'https://api.ivr.fi/v2/twitch/badges/channel';
const GLOBAL_BADGE_TTL_MS = 6 * 60 * 60 * 1000;
const GLOBAL_BADGE_RETRY_MS = 5 * 60 * 1000;

export interface ParsedTwitchStatus {
  exists: boolean;
  userId: string | null;
  isLive: boolean;
  displayName: string | null;
  avatarUrl: string | null;
  streamId: string | null;
  streamTitle: string | null;
  viewerCount: number | null;
}

export function parseTwitchGqlResponse(payload: any): ParsedTwitchStatus {
  const user = payload?.data?.user;
  if (!user) {
    return {
      exists: false,
      userId: null,
      isLive: false,
      displayName: null,
      avatarUrl: null,
      streamId: null,
      streamTitle: null,
      viewerCount: null
    };
  }

  const stream = user.stream ?? null;
  const titleParts = [stream?.title, stream?.game?.name].filter(
    (s): s is string => typeof s === 'string' && s.trim().length > 0
  );

  return {
    exists: true,
    userId: typeof user.id === 'string' ? user.id : null,
    isLive: Boolean(stream && stream.id),
    displayName: typeof user.displayName === 'string' ? user.displayName : user.login || null,
    avatarUrl: sanitizeImageUrl(user.profileImageURL) ?? null,
    streamId: typeof stream?.id === 'string' ? stream.id : null,
    streamTitle: titleParts.length > 0 ? titleParts.join(' | ') : null,
    viewerCount: typeof stream?.viewersCount === 'number' ? stream.viewersCount : null
  };
}

export function parseTwitchHtmlFallback(html: string): ParsedTwitchStatus {
  const isLive = html.includes('"isLiveBroadcast":true');
  const titleMatch = html.match(/<meta property="og:description" content="([^"]*)"/i);
  const imgMatch = html.match(/<meta property="og:image" content="([^"]*)"/i);
  return {
    exists: !html.includes('Time Machine') && html.length > 500,
    userId: null,
    isLive,
    displayName: null,
    avatarUrl: sanitizeImageUrl(imgMatch?.[1]) ?? null,
    streamId: isLive ? 'twitch-live' : null,
    streamTitle: titleMatch?.[1] ?? null,
    viewerCount: null
  };
}

function unescapeIrcTagValue(value: string): string {
  return value
    .replace(/\\s/g, ' ')
    .replace(/\\:/g, ';')
    .replace(/\\r/g, '\r')
    .replace(/\\n/g, '\n')
    .replace(/\\\\/g, '\\');
}

function parseIrcTags(rawTags: string): Record<string, string> {
  const tags: Record<string, string> = {};
  for (const part of rawTags.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) {
      tags[part] = '';
    } else {
      tags[part.slice(0, eq)] = unescapeIrcTagValue(part.slice(eq + 1));
    }
  }
  return tags;
}

function parseTwitchBadges(
  rawBadges: string | undefined,
  badgeImages?: Map<string, string>
): ChatBadge[] {
  if (!rawBadges) return [];
  const badges: ChatBadge[] = [];
  for (const token of rawBadges.split(',')) {
    const [name, version] = token.split('/');
    if (!name) continue;
    let role: ChatBadge['role'] = 'other';
    if (name === 'broadcaster') role = 'broadcaster';
    else if (name === 'moderator' || name === 'lead_moderator') role = 'moderator';
    else if (name === 'vip') role = 'vip';
    else if (name === 'subscriber' || name === 'founder') role = 'subscriber';
    else if (name === 'staff' || name === 'admin') role = 'staff';

    const channelImage = version
      ? badgeImages?.get(`${name}/${version}`) ?? badgeImages?.get(name)
      : badgeImages?.get(name);

    badges.push({
      label: name.replace(/_/g, ' '),
      iconUrl: channelImage ?? badgeIconForRole(role),
      role
    });
  }
  return badges;
}

/**
 * Twitch's public GQL payload lists the channel-specific badge artwork that
 * Helix exposes through /chat/badges. Keep both the exact set/version key and
 * the first image for each set so unknown versions still resolve.
 */
export function parseTwitchBroadcastBadges(payload: any): Map<string, string> {
  const images = new Map<string, string>();
  const list = payload?.data?.user?.broadcastBadges;
  if (!Array.isArray(list)) return images;

  for (const badge of list) {
    if (typeof badge?.setID !== 'string' || typeof badge?.version !== 'string') continue;
    const url = sanitizeImageUrl(badge.imageURL);
    if (!url) continue;
    images.set(`${badge.setID}/${badge.version}`, url);
    if (!images.has(badge.setID)) {
      images.set(badge.setID, url);
    }
  }
  return images;
}

/**
 * Global badges are exposed by Helix only to authenticated clients. Chummy is
 * deliberately sign-in free, so it reads the same Helix-shaped payload from a
 * public mirror and keeps only the static-cdn.jtvnw.net artwork.
 */
export function parseTwitchGlobalBadges(payload: any): Map<string, string> {
  const images = new Map<string, string>();
  if (!Array.isArray(payload)) return images;

  for (const set of payload) {
    const setId = typeof set?.set_id === 'string' ? set.set_id : set?.setID;
    if (typeof setId !== 'string' || !setId) continue;
    const versions = Array.isArray(set?.versions) ? set.versions : [];
    for (const version of versions) {
      const versionId =
        typeof version?.id === 'string' ? version.id : String(version?.id ?? '');
      if (!versionId) continue;
      const url = sanitizeImageUrl(
        version?.image_url_1x ?? version?.image_url_2x ?? version?.imageURL
      );
      if (!url) continue;
      images.set(`${setId}/${versionId}`, url);
      if (!images.has(setId)) {
        images.set(setId, url);
      }
    }
  }
  return images;
}

/**
 * Channel badges mirror Helix /chat/badges?broadcaster_id=... The public
 * mirror accepts a login and returns the same {set_id, versions[]} shape as
 * the global endpoint, so the parser is shared.
 */
export function parseTwitchChannelBadges(payload: any): Map<string, string> {
  return parseTwitchGlobalBadges(payload);
}

function parseTwitchEmoteSegments(text: string, emotesTag: string | undefined): ChatSegment[] {
  if (!emotesTag) {
    return [{ type: 'text', text }];
  }

  const codePoints = Array.from(text);
  const occurrences: Array<{ start: number; end: number; id: string }> = [];

  for (const emoteGroup of emotesTag.split('/')) {
    const [emoteId, rangesRaw] = emoteGroup.split(':');
    if (!emoteId || !rangesRaw) continue;
    for (const range of rangesRaw.split(',')) {
      const [sRaw, eRaw] = range.split('-');
      const start = Number.parseInt(sRaw, 10);
      const end = Number.parseInt(eRaw, 10);
      if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end >= start && end < codePoints.length) {
        occurrences.push({ start, end, id: emoteId });
      }
    }
  }

  if (occurrences.length === 0) {
    return [{ type: 'text', text }];
  }

  occurrences.sort((a, b) => a.start - b.start);

  const segments: ChatSegment[] = [];
  let cursor = 0;

  for (const occ of occurrences) {
    if (occ.start < cursor) continue;
    if (occ.start > cursor) {
      segments.push({ type: 'text', text: codePoints.slice(cursor, occ.start).join('') });
    }
    const emoteName = codePoints.slice(occ.start, occ.end + 1).join('');
    segments.push({
      type: 'emote',
      name: emoteName,
      url: `https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(occ.id)}/default/dark/1.0`
    });
    cursor = occ.end + 1;
  }

  if (cursor < codePoints.length) {
    segments.push({ type: 'text', text: codePoints.slice(cursor).join('') });
  }

  return segments;
}

export type ParsedTwitchIrcEvent =
  | { type: 'ping'; payload: string }
  | { type: 'message'; message: ChatMessage }
  | { type: 'delete_message'; messageId: string; channelId: string }
  | { type: 'clear_chat'; channelId: string; authorName?: string; clearAll: boolean }
  | null;

export function parseTwitchIrcLine(
  rawLine: string,
  channel: Pick<ChannelConfig, 'id' | 'displayName' | 'accentColor'>,
  thirdPartyEmotes?: EmoteMap,
  badgeImages?: Map<string, string>
): ParsedTwitchIrcEvent {
  const line = rawLine.replace(/\r?\n$/, '');
  if (!line) return null;

  if (line.startsWith('PING ')) {
    return { type: 'ping', payload: line.slice(5) };
  }

  let rest = line;
  let tags: Record<string, string> = {};
  if (rest.startsWith('@')) {
    const spaceIdx = rest.indexOf(' ');
    if (spaceIdx === -1) return null;
    tags = parseIrcTags(rest.slice(1, spaceIdx));
    rest = rest.slice(spaceIdx + 1);
  }

  let prefix = '';
  if (rest.startsWith(':')) {
    const spaceIdx = rest.indexOf(' ');
    if (spaceIdx === -1) return null;
    prefix = rest.slice(1, spaceIdx);
    rest = rest.slice(spaceIdx + 1);
  }

  const trailingIdx = rest.indexOf(' :');
  const commandPart = trailingIdx === -1 ? rest : rest.slice(0, trailingIdx);
  const trailing = trailingIdx === -1 ? '' : rest.slice(trailingIdx + 2);
  const parts = commandPart.trim().split(' ');
  const command = parts[0];

  if (command === 'CLEARMSG') {
    const targetId = tags['target-msg-id'];
    if (targetId) {
      return { type: 'delete_message', messageId: `tw:${targetId}`, channelId: channel.id };
    }
    return null;
  }

  if (command === 'CLEARCHAT') {
    const authorName = trailing.trim() || undefined;
    return {
      type: 'clear_chat',
      channelId: channel.id,
      authorName,
      clearAll: !authorName
    };
  }

  if (command === 'USERNOTICE') {
    const systemMsg = tags['system-msg'] || trailing;
    if (!systemMsg) return null;
    const author = tags['display-name'] || tags['login'] || 'Twitch Viewer';
    const msgId = tags['id'] || `un-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const ts = tags['tmi-sent-ts'] ? Number.parseInt(tags['tmi-sent-ts'], 10) : Date.now();
    const fullText = trailing && tags['system-msg'] ? `${tags['system-msg']}: ${trailing}` : systemMsg;
    return {
      type: 'message',
      message: {
        id: `tw:${msgId}`,
        channelId: channel.id,
        channelLabel: channel.displayName,
        channelColor: channel.accentColor,
        platform: 'twitch',
        eventType: 'membership',
        author,
        authorId: tags['user-id'],
        authorColor: sanitizeCssColor(tags['color'], pickAuthorColor(author)),
        badges: parseTwitchBadges(tags['badges']),
        segments: [{ type: 'text', text: fullText }],
        rawText: fullText,
        highlightAmount: 'Sub / Event',
        highlightColor: '#7C3AED',
        timestamp: Number.isFinite(ts) ? ts : Date.now()
      }
    };
  }

  if (command !== 'PRIVMSG') return null;

  let text = trailing;
  if (text.startsWith('\x01ACTION ') && text.endsWith('\x01')) {
    text = text.slice(8, -1);
  }

  const loginFromPrefix = prefix.split('!')[0] || 'twitch_user';
  const author = tags['display-name'] || loginFromPrefix;
  const msgId = tags['id'] || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const ts = tags['tmi-sent-ts'] ? Number.parseInt(tags['tmi-sent-ts'], 10) : Date.now();
  const bits = tags['bits'] ? Number.parseInt(tags['bits'], 10) : 0;

  return {
    type: 'message',
    message: {
      id: `tw:${msgId}`,
      channelId: channel.id,
      channelLabel: channel.displayName,
      channelColor: channel.accentColor,
      platform: 'twitch',
      eventType: bits > 0 ? 'cheer' : 'chat',
      author,
      authorId: tags['user-id'],
      authorColor: sanitizeCssColor(tags['color'], pickAuthorColor(author)),
      badges: parseTwitchBadges(tags['badges'], badgeImages),
      segments: thirdPartyEmotes
        ? applyThirdPartyEmotes(parseTwitchEmoteSegments(text, tags['emotes']), thirdPartyEmotes)
        : parseTwitchEmoteSegments(text, tags['emotes']),
      rawText: text,
      highlightAmount: bits > 0 ? `${bits} Bits` : undefined,
      highlightColor: bits > 0 ? '#7C3AED' : undefined,
      timestamp: Number.isFinite(ts) ? ts : Date.now()
    }
  };
}

export interface TwitchMonitorCallbacks {
  onLiveState: (
    channelId: string,
    state: Partial<ChannelLiveState>,
    meta?: { displayName?: string; avatarUrl?: string | null }
  ) => void;
  onMessage: (message: ChatMessage) => void;
  onAvatar?: (payload: {
    channelId: string;
    authorId?: string;
    authorName?: string;
    avatarUrl: string | null;
  }) => void;
  onDelete: (payload: { channelId: string; messageId?: string; authorName?: string; clearAll?: boolean }) => void;
}

export class TwitchChannelWorker {
  private channel: ChannelConfig;
  private callbacks: TwitchMonitorCallbacks;
  private ws: WebSocket | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private shouldRun = false;
  private backoffMs = 2000;
  private checkInFlight = false;
  private twitchUserId: string | null = null;
  private channelBadgeImages = new Map<string, string>();
  private channelBadgesLogin: string | null = null;
  private channelBadgesLoadedAt = 0;
  private badgeImages = new Map<string, string>();
  private static emoteCache = new ThirdPartyEmoteCache();
  private static chatterAvatarCache = new Map<string, string | null>();
  private static pendingAvatarFetches = new Set<string>();
  private static globalBadgeImages = new Map<string, string>();
  private static globalBadgesLoadedAt = 0;
  private static globalBadgesAttemptedAt = 0;
  private static globalBadgesPromise: Promise<Map<string, string>> | null = null;

  constructor(channel: ChannelConfig, callbacks: TwitchMonitorCallbacks) {
    this.channel = channel;
    this.callbacks = callbacks;
    void this.loadGlobalBadges();
  }

  private rebuildBadgeImages(global: Map<string, string>): void {
    this.badgeImages = new Map([...global, ...this.channelBadgeImages]);
  }

  /**
   * Channel badges power subscriber, founder, and bit-tier artwork that the
   * global set cannot describe. The GQL broadcastBadges query is often empty,
   * so the public Helix-shaped mirror is the dependable source.
   */
  private async loadChannelBadges(): Promise<void> {
    const login = this.channel.handleOrLogin.trim().toLowerCase();
    if (!login) return;
    const now = Date.now();
    if (
      this.channelBadgesLogin === login &&
      now - this.channelBadgesLoadedAt < GLOBAL_BADGE_TTL_MS
    ) {
      return;
    }
    const url = `${TWITCH_CHANNEL_BADGES_URL}?login=${encodeURIComponent(login)}`;
    try {
      if (!isAllowedFetchUrl(url)) return;
      const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 10_000);
      if (!res.ok) return;
      const images = parseTwitchChannelBadges(await res.json());
      if (images.size > 0) {
        this.channelBadgeImages = new Map([...this.channelBadgeImages, ...images]);
        this.rebuildBadgeImages(TwitchChannelWorker.globalBadgeImages);
      }
      this.channelBadgesLogin = login;
      this.channelBadgesLoadedAt = now;
    } catch {
      // Badge artwork is decorative; keep the built-in role icons on failure.
    }
  }

  private loadGlobalBadges(): Promise<Map<string, string>> {
    const now = Date.now();
    const cacheFresh =
      TwitchChannelWorker.globalBadgeImages.size > 0 &&
      now - TwitchChannelWorker.globalBadgesLoadedAt < GLOBAL_BADGE_TTL_MS;
    if (cacheFresh) {
      this.rebuildBadgeImages(TwitchChannelWorker.globalBadgeImages);
      return Promise.resolve(TwitchChannelWorker.globalBadgeImages);
    }
    if (
      !TwitchChannelWorker.globalBadgesPromise &&
      now - TwitchChannelWorker.globalBadgesAttemptedAt < GLOBAL_BADGE_RETRY_MS
    ) {
      this.rebuildBadgeImages(TwitchChannelWorker.globalBadgeImages);
      return Promise.resolve(TwitchChannelWorker.globalBadgeImages);
    }

    if (!TwitchChannelWorker.globalBadgesPromise) {
      TwitchChannelWorker.globalBadgesAttemptedAt = now;
      TwitchChannelWorker.globalBadgesPromise = (async () => {
        try {
          if (!isAllowedFetchUrl(TWITCH_GLOBAL_BADGES_URL)) {
            return TwitchChannelWorker.globalBadgeImages;
          }
          const res = await fetchWithTimeout(
            TWITCH_GLOBAL_BADGES_URL,
            { headers: { Accept: 'application/json' } },
            10_000
          );
          if (res.ok) {
            const images = parseTwitchGlobalBadges(await res.json());
            if (images.size > 0) {
              TwitchChannelWorker.globalBadgeImages = images;
              TwitchChannelWorker.globalBadgesLoadedAt = Date.now();
            }
          }
        } catch {
          // Built-in role icons remain available when the mirror is unreachable.
        }
        return TwitchChannelWorker.globalBadgeImages;
      })();
    }

    const pending = TwitchChannelWorker.globalBadgesPromise;
    return pending.then((global) => {
      this.rebuildBadgeImages(global);
      if (TwitchChannelWorker.globalBadgesPromise === pending) {
        TwitchChannelWorker.globalBadgesPromise = null;
      }
      return global;
    });
  }

  public updateChannel(channel: ChannelConfig): void {
    this.channel = channel;
  }

  public async checkLiveStatus(): Promise<ChannelLiveState> {
    if (this.checkInFlight) {
      return this.channel.liveState;
    }
    this.checkInFlight = true;

    try {
      let parsed: ParsedTwitchStatus | null = null;

      if (isAllowedFetchUrl(TWITCH_GQL_URL)) {
        try {
          const gqlRes = await fetchWithTimeout(
            TWITCH_GQL_URL,
            {
              method: 'POST',
              headers: {
                'Client-ID': TWITCH_WEB_CLIENT_ID,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                query: `query($login: String!) {
                user(login: $login) {
                  id
                  login
                  displayName
                  profileImageURL(width: 70)
                  broadcastBadges {
                    id
                    setID
                    version
                    imageURL
                    title
                  }
                  stream {
                    id
                    title
                    viewersCount
                    game { name }
                  }
                }
              }`,
                variables: { login: this.channel.handleOrLogin }
              })
            },
            12_000
          );
          if (gqlRes.ok) {
            const json = await gqlRes.json();
            parsed = parseTwitchGqlResponse(json);
            const channelBadges = parseTwitchBroadcastBadges(json);
            if (channelBadges.size > 0) {
              this.channelBadgeImages = new Map([
                ...this.channelBadgeImages,
                ...channelBadges
              ]);
              this.rebuildBadgeImages(TwitchChannelWorker.globalBadgeImages);
            }
          }
        } catch {
          // Fall back to HTML scrape below
        }
      }

      await this.loadChannelBadges();

      if (!parsed) {
        const pageUrl = `https://www.twitch.tv/${encodeURIComponent(this.channel.handleOrLogin)}`;
        if (!isAllowedFetchUrl(pageUrl)) {
          throw new Error('Blocked non-Twitch URL.');
        }
        const pageRes = await fetchWithTimeout(
          pageUrl,
          {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
            }
          },
          15_000
        );
        const html = await pageRes.text();
        parsed = parseTwitchHtmlFallback(html);
      }

      if (!parsed.exists) {
        const errState: ChannelLiveState = {
          status: 'error',
          isLive: false,
          activeStreams: [],
          videoId: null,
          streamTitle: null,
          viewerCount: null,
          lastCheckedAt: new Date().toISOString(),
          lastError: `Twitch channel "${this.channel.handleOrLogin}" not found.`,
          chatConnected: Boolean(this.ws && this.ws.readyState === WebSocket.OPEN)
        };
        this.callbacks.onLiveState(this.channel.id, errState);
        return errState;
      }

      if (parsed.userId) {
        this.twitchUserId = parsed.userId;
        void TwitchChannelWorker.emoteCache.loadChannelEmotes(parsed.userId);
      }

      const nextState: ChannelLiveState = {
        status: parsed.isLive ? 'live' : 'offline',
        isLive: parsed.isLive,
        activeStreams: parsed.isLive && parsed.streamId
          ? [
              {
                videoId: parsed.streamId,
                title: parsed.streamTitle || 'Twitch Live',
                viewerCount: parsed.viewerCount,
                isLive: true
              }
            ]
          : [],
        videoId: parsed.streamId,
        streamTitle: parsed.streamTitle,
        viewerCount: parsed.viewerCount,
        lastCheckedAt: new Date().toISOString(),
        lastError: null,
        chatConnected: Boolean(this.ws && this.ws.readyState === WebSocket.OPEN)
      };

      this.callbacks.onLiveState(this.channel.id, nextState, {
        displayName: parsed.displayName || undefined,
        avatarUrl: parsed.avatarUrl
      });

      return nextState;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to check Twitch status';
      const errState: ChannelLiveState = {
        ...this.channel.liveState,
        status: 'error',
        lastCheckedAt: new Date().toISOString(),
        lastError: msg,
        chatConnected: Boolean(this.ws && this.ws.readyState === WebSocket.OPEN)
      };
      this.callbacks.onLiveState(this.channel.id, errState);
      return errState;
    } finally {
      this.checkInFlight = false;
    }
  }

  public syncChatConnection(shouldConnect: boolean): void {
    if (!shouldConnect) {
      this.stopChat();
      return;
    }
    if (this.shouldRun && this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.shouldRun = true;
    this.connectIrc();
  }

  public stopChat(): void {
    this.shouldRun = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    this.callbacks.onLiveState(this.channel.id, { chatConnected: false });
  }

  private connectIrc(): void {
    if (!this.shouldRun) return;

    const ws = new WebSocket(TWITCH_IRC_WS, { handshakeTimeout: 10_000 });
    this.ws = ws;

    ws.on('open', () => {
      this.backoffMs = 2000;
      void TwitchChannelWorker.emoteCache.ensureGlobalLoaded();
      void this.loadGlobalBadges();
      const anonNum = Math.floor(10000 + Math.random() * 89999);
      ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
      ws.send('PASS SCHMOOPIIE');
      ws.send(`NICK justinfan${anonNum}`);
      ws.send(`JOIN #${this.channel.handleOrLogin.toLowerCase()}`);
      this.callbacks.onLiveState(this.channel.id, { chatConnected: true, lastError: null });
    });

    ws.on('message', (data) => {
      const text = typeof data === 'string' ? data : data.toString('utf8');
      for (const line of text.split(/\r?\n/)) {
        if (!line) continue;
        const emotes = TwitchChannelWorker.emoteCache.getEmotesForUser(this.twitchUserId);
        const parsed = parseTwitchIrcLine(line, this.channel, emotes, this.badgeImages);
        if (!parsed) continue;
        if (parsed.type === 'ping') {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(`PONG ${parsed.payload}`);
          }
        } else if (parsed.type === 'message') {
          const login = parsed.message.author.toLowerCase();
          const cachedAv = TwitchChannelWorker.chatterAvatarCache.get(login);
          if (cachedAv) {
            parsed.message.authorAvatar = cachedAv;
          } else if (
            !TwitchChannelWorker.chatterAvatarCache.has(login) &&
            !TwitchChannelWorker.pendingAvatarFetches.has(login)
          ) {
            void this.fetchChatterAvatar(login, parsed.message.authorId, parsed.message.author);
          }
          this.callbacks.onMessage(parsed.message);
        } else if (parsed.type === 'delete_message') {
          this.callbacks.onDelete({ channelId: parsed.channelId, messageId: parsed.messageId });
        } else if (parsed.type === 'clear_chat') {
          this.callbacks.onDelete({
            channelId: parsed.channelId,
            authorName: parsed.authorName,
            clearAll: parsed.clearAll
          });
        }
      }
    });

    ws.on('error', (err) => {
      this.callbacks.onLiveState(this.channel.id, {
        lastError: err.message || 'Twitch IRC error'
      });
    });

    ws.on('close', () => {
      if (this.ws === ws) {
        this.ws = null;
      }
      this.callbacks.onLiveState(this.channel.id, { chatConnected: false });
      if (this.shouldRun) {
        this.reconnectTimer = setTimeout(() => {
          this.reconnectTimer = null;
          this.connectIrc();
        }, this.backoffMs);
        this.backoffMs = Math.min(this.backoffMs * 2, 30000);
      }
    });
  }

  private async fetchChatterAvatar(
    login: string,
    authorId?: string,
    authorName?: string
  ): Promise<void> {
    if (!/^[a-z0-9_]{2,25}$/.test(login)) return;
    if (TwitchChannelWorker.chatterAvatarCache.has(login)) return;
    if (TwitchChannelWorker.pendingAvatarFetches.size >= 4) return;
    TwitchChannelWorker.pendingAvatarFetches.add(login);
    try {
      const res = await fetchWithTimeout(
        TWITCH_GQL_URL,
        {
          method: 'POST',
          headers: {
            'Client-ID': TWITCH_WEB_CLIENT_ID,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            query: 'query($login: String!) { user(login: $login) { profileImageURL(width: 70) } }',
            variables: { login }
          })
        },
        3_000
      );
      if (res.ok) {
        const json = (await res.json()) as any;
        const url = sanitizeImageUrl(json?.data?.user?.profileImageURL) ?? null;
        if (TwitchChannelWorker.chatterAvatarCache.size > 500) {
          const oldest = TwitchChannelWorker.chatterAvatarCache.keys().next().value;
          if (oldest) TwitchChannelWorker.chatterAvatarCache.delete(oldest);
        }
        TwitchChannelWorker.chatterAvatarCache.set(login, url);
        if (url) {
          this.callbacks.onAvatar?.({
            channelId: this.channel.id,
            authorId,
            authorName: authorName || login,
            avatarUrl: url
          });
        }
      }
    } catch {
      // Negative-cache failures for the session so one flaky lookup does not
      // hammer the API on every message from this chatter.
      TwitchChannelWorker.chatterAvatarCache.set(login, null);
    } finally {
      TwitchChannelWorker.pendingAvatarFetches.delete(login);
    }
  }
}
