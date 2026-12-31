import crypto from 'node:crypto';
import {
  AppSettings,
  ChannelConfig,
  ChannelLiveState,
  ChatBadge,
  ChatFeedPopupSettings,
  ChatFeedProfile,
  ChatMessage,
  HubSnapshot,
  PinnedChatSettings,
  Platform,
  ServerWsEvent
} from '../shared/types.js';
import {
  sanitizeChatFeedProfile,
  sanitizeChatFeedPopup,
  sanitizeHubTheme,
  sanitizePinnedChat
} from '../shared/appearancePresets.js';
import {
  buildChatFeedCss,
  buildChatFeedProfileCssMap
} from '../shared/chatFeedTheme.js';
import { buildPinnedChatCss } from '../shared/pinnedChatTheme.js';
import { parseChannelInput } from './channelParser.js';
import {
  BUFFER_MESSAGE_LIMITS,
  buildFullOverlayCss,
  ConfigStore,
  DEFAULT_SETTINGS,
  mergeAppSettings,
  POLL_INTERVAL_LIMITS
} from './configStore.js';
import { isSupportedPlatform } from '../shared/platforms.js';
import { sanitizeCssColor, sanitizeCustomCss } from './security.js';
import { TwitchChannelWorker, TwitchMonitorCallbacks } from './twitchMonitor.js';
import { YouTubeChannelWorker, YouTubeMonitorCallbacks } from './youtubeMonitor.js';

const CHANNEL_ACCENTS = [
  '#EF4444',
  '#F59E0B',
  '#10B981',
  '#38BDF8',
  '#A78BFA',
  '#F472B6',
  '#FB923C',
  '#2DD4BF'
];

const CHANNEL_ID_PREFIX: Record<Platform, string> = {
  youtube: 'yt',
  twitch: 'tw'
};

const DEMO_CHANNEL: Record<Platform, { label: string; color: string; authorColor: string }> = {
  youtube: { label: '@DemoYouTube', color: '#EF4444', authorColor: '#F59E0B' },
  twitch: { label: 'demotwitch', color: '#7C3AED', authorColor: '#38BDF8' }
};

function makeDemoAvatar(name: string, color: string): string {
  const initial = (name.replace(/[^a-z0-9]/gi, '')[0] || '?').toUpperCase();
  const fill = sanitizeCssColor(color, '#f59e0b');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" rx="32" fill="${fill}"/>` +
    `<text x="32" y="42" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="700" fill="#ffffff">${initial}</text>` +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export interface ChannelWorkerLike {
  updateChannel(channel: ChannelConfig): void;
  checkLiveStatus(): Promise<ChannelLiveState>;
  stop(): void;
  sync(channel: ChannelConfig): void;
}

export type WorkerFactory = (
  channel: ChannelConfig,
  callbacks: {
    onLiveState: (
      channelId: string,
      state: Partial<ChannelLiveState>,
      meta?: { displayName?: string; avatarUrl?: string | null }
    ) => void;
    onMessages: (messages: ChatMessage[]) => void;
    onAvatar?: (payload: {
      channelId: string;
      authorId?: string;
      authorName?: string;
      avatarUrl: string | null;
    }) => void;
    onDelete: (payload: {
      channelId: string;
      messageId?: string;
      authorId?: string;
      authorName?: string;
      clearAll?: boolean;
    }) => void;
  }
) => ChannelWorkerLike;

function createDefaultWorker(
  channel: ChannelConfig,
  callbacks: Parameters<WorkerFactory>[1]
): ChannelWorkerLike {
  if (channel.platform === 'youtube') {
    const ytCallbacks: YouTubeMonitorCallbacks = {
      onLiveState: callbacks.onLiveState,
      onMessages: callbacks.onMessages,
      onDelete: (payload) => callbacks.onDelete(payload)
    };
    const worker = new YouTubeChannelWorker(channel, ytCallbacks);
    return {
      updateChannel: (c) => worker.updateChannel(c),
      checkLiveStatus: () => worker.checkLiveStatus(),
      stop: () => worker.stopAllChats(),
      sync: (c) => {
        worker.updateChannel(c);
        const liveVids = c.liveState.activeStreams
          .filter((s) => s.isLive)
          .map((s) => s.videoId);
        const targetVids = c.pinnedVideoId
          ? [c.pinnedVideoId]
          : liveVids.length > 0
            ? liveVids
            : c.selected && c.connectWhenOffline && c.liveState.videoId
              ? [c.liveState.videoId]
              : [];
        const shouldConnect = c.enabled && targetVids.length > 0 && (c.liveState.isLive || c.selected);
        worker.syncChatConnections(shouldConnect, targetVids);
      }
    };
  }

  const twCallbacks: TwitchMonitorCallbacks = {
    onLiveState: callbacks.onLiveState,
    onMessage: (msg) => callbacks.onMessages([msg]),
    onAvatar: (payload) => callbacks.onAvatar?.(payload),
    onDelete: (payload) => callbacks.onDelete(payload)
  };
  const worker = new TwitchChannelWorker(channel, twCallbacks);
  return {
    updateChannel: (c) => worker.updateChannel(c),
    checkLiveStatus: () => worker.checkLiveStatus(),
    stop: () => worker.stopChat(),
    sync: (c) => {
      worker.updateChannel(c);
      const shouldConnect =
        c.enabled && (c.liveState.isLive || (c.selected && c.connectWhenOffline));
      worker.syncChatConnection(shouldConnect);
    }
  };
}

export class ChatHub {
  private store: ConfigStore;
  private workerFactory: WorkerFactory;
  private channels = new Map<string, ChannelConfig>();
  private workers = new Map<string, ChannelWorkerLike>();
  private settings: AppSettings = structuredClone(DEFAULT_SETTINGS);
  private messages: ChatMessage[] = [];
  private listeners = new Set<(event: ServerWsEvent) => void>();
  private pollTimer: NodeJS.Timeout | null = null;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(store: ConfigStore, workerFactory: WorkerFactory = createDefaultWorker) {
    this.store = store;
    this.workerFactory = workerFactory;
  }

  public async init(startPolling = true): Promise<void> {
    const loaded = await this.store.load();
    this.settings = loaded.settings;
    this.channels.clear();
    for (const ch of loaded.channels) {
      this.channels.set(ch.id, ch);
      this.ensureWorker(ch);
    }

    if (startPolling) {
      this.restartPollTimer();
      void this.pollAllEnabled();
      for (const ch of this.channels.values()) {
        this.syncWorker(ch);
      }
    }
  }

  public subscribe(listener: (event: ServerWsEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: ServerWsEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.persistNow();
    }, 150);
  }

  public async persistNow(): Promise<void> {
    await this.store.save({
      channels: this.getChannels(),
      settings: this.settings
    });
  }

  public getChannels(): ChannelConfig[] {
    return Array.from(this.channels.values());
  }

  public getChannel(id: string): ChannelConfig | undefined {
    return this.channels.get(id);
  }

  public getSettings(): AppSettings {
    return this.settings;
  }

  public getMessages(): ChatMessage[] {
    return this.messages;
  }

  public getSnapshot(): HubSnapshot {
    return {
      channels: this.getChannels(),
      settings: this.settings,
      messages: this.messages
    };
  }

  /**
   * Broadcast an unsaved pinned-chat draft so pinned windows preview slider and
   * colour edits live. Passing null reverts open pinned windows to saved
   * settings. Nothing is persisted here.
   */
  public previewPinnedChat(raw: Partial<PinnedChatSettings> | null): PinnedChatSettings {
    const pinnedChat = raw
      ? sanitizePinnedChat({ ...this.settings.pinnedChat, ...raw })
      : this.settings.pinnedChat;
    this.emit({
      type: 'pinned_preview',
      pinnedChat,
      pinCss: buildPinnedChatCss(pinnedChat),
      pinCssTransparent: buildPinnedChatCss(pinnedChat, { transparent: true, tauri: true })
    });
    return pinnedChat;
  }

  /**
   * Broadcast an unsaved chat-feed monitor draft for the floating popup.
   * When profileId is supplied, preview against that named feed profile.
   */
  public previewChatFeedPopup(
    raw: Partial<ChatFeedPopupSettings> | null,
    profileId?: string
  ): ChatFeedPopupSettings {
    const normalizedProfileId =
      typeof profileId === 'string' && profileId.trim() ? profileId.trim() : '';
    const profile = normalizedProfileId
      ? this.settings.chatFeedProfiles.find((entry) => entry.id === normalizedProfileId)
      : undefined;
    if (normalizedProfileId && !profile) {
      throw new Error('Feed profile not found.');
    }
    const base = profile ? profile.settings : this.settings.chatFeedPopup;
    const chatFeedPopup = raw
      ? sanitizeChatFeedPopup({ ...base, ...raw })
      : base;
    const event: ServerWsEvent = {
      type: 'feed_preview',
      chatFeedPopup,
      feedCss: buildChatFeedCss(chatFeedPopup),
      feedCssTransparent: buildChatFeedCss(chatFeedPopup, { transparent: true, tauri: true })
    };
    if (profile) event.profileId = profile.id;
    this.emit(event);
    return chatFeedPopup;
  }

  public async addChannel(
    rawInput: string,
    options?: {
      platformHint?: Platform;
      displayName?: string;
      enabled?: boolean;
      selected?: boolean;
      connectWhenOffline?: boolean;
      skipInitialCheck?: boolean;
    }
  ): Promise<ChannelConfig> {
    const parsed = parseChannelInput(rawInput, options?.platformHint);

    for (const existing of this.channels.values()) {
      if (
        existing.platform === parsed.platform &&
        existing.handleOrLogin.toLowerCase() === parsed.handleOrLogin.toLowerCase() &&
        existing.pinnedVideoId === parsed.pinnedVideoId
      ) {
        throw new Error(`Channel "${parsed.displayName}" is already added.`);
      }
    }

    const index = this.channels.size;
    const displayName =
      typeof options?.displayName === 'string' && options.displayName.trim()
        ? options.displayName.trim().slice(0, 100)
        : parsed.displayName;
    const channel: ChannelConfig = {
      id: `${CHANNEL_ID_PREFIX[parsed.platform]}-${crypto.randomUUID().slice(0, 8)}`,
      platform: parsed.platform,
      input: rawInput.trim(),
      handleOrLogin: parsed.handleOrLogin,
      displayName,
      avatarUrl: null,
      accentColor: CHANNEL_ACCENTS[index % CHANNEL_ACCENTS.length],
      enabled: typeof options?.enabled === 'boolean' ? options.enabled : true,
      selected: typeof options?.selected === 'boolean' ? options.selected : false,
      connectWhenOffline:
        typeof options?.connectWhenOffline === 'boolean'
          ? options.connectWhenOffline
          : parsed.platform === 'twitch',
      pinnedVideoId: parsed.pinnedVideoId,
      liveState: {
        status: 'checking',
        isLive: false,
        activeStreams: [],
        videoId: parsed.pinnedVideoId,
        streamTitle: null,
        viewerCount: null,
        lastCheckedAt: null,
        lastError: null,
        chatConnected: false
      }
    };

    this.channels.set(channel.id, channel);
    this.ensureWorker(channel);
    this.emit({ type: 'channel_upsert', channel });
    this.scheduleSave();

    if (channel.enabled && !options?.skipInitialCheck) {
      await this.checkChannelNow(channel.id);
    } else if (channel.enabled) {
      this.syncWorker(channel);
    }

    return this.channels.get(channel.id)!;
  }

  public async updateChannel(
    channelId: string,
    patch: Partial<
      Pick<
        ChannelConfig,
        'displayName' | 'enabled' | 'selected' | 'connectWhenOffline' | 'pinnedVideoId' | 'accentColor'
      >
    >
  ): Promise<ChannelConfig> {
    const existing = this.channels.get(channelId);
    if (!existing) {
      throw new Error('Channel not found.');
    }
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new Error('Channel update must be an object.');
    }

    const source = patch as Record<string, unknown>;
    const has = (key: string) => Object.prototype.hasOwnProperty.call(source, key);
    const clean: Partial<
      Pick<
        ChannelConfig,
        'displayName' | 'enabled' | 'selected' | 'connectWhenOffline' | 'pinnedVideoId' | 'accentColor'
      >
    > = {};

    if (has('displayName')) {
      if (typeof source.displayName !== 'string' || !source.displayName.trim()) {
        throw new Error('displayName must be a non-empty string.');
      }
      clean.displayName = source.displayName.trim().slice(0, 80);
    }
    for (const key of ['enabled', 'selected', 'connectWhenOffline'] as const) {
      if (!has(key)) continue;
      if (typeof source[key] !== 'boolean') {
        throw new Error(`${key} must be a boolean.`);
      }
      clean[key] = source[key] as boolean;
    }
    if (has('pinnedVideoId')) {
      const value = source.pinnedVideoId;
      if (value === null || value === '') {
        clean.pinnedVideoId = null;
      } else if (typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value.trim())) {
        clean.pinnedVideoId = value.trim();
      } else {
        throw new Error('pinnedVideoId must be a valid video ID or null.');
      }
    }
    if (has('accentColor')) {
      if (
        typeof source.accentColor !== 'string' ||
        !/^#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?$/.test(source.accentColor.trim())
      ) {
        throw new Error('accentColor must be a 3 or 6 digit hex color.');
      }
      clean.accentColor = source.accentColor.trim().toLowerCase();
    }

    const updated: ChannelConfig = {
      ...existing,
      ...clean
    };

    this.channels.set(channelId, updated);
    this.syncWorker(updated);
    this.emit({ type: 'channel_upsert', channel: updated });
    this.scheduleSave();

    if (!existing.enabled && updated.enabled) {
      void this.checkChannelNow(channelId);
    }

    return updated;
  }

  public async removeChannel(channelId: string): Promise<void> {
    const existing = this.channels.get(channelId);
    if (!existing) {
      throw new Error('Channel not found.');
    }
    const worker = this.workers.get(channelId);
    if (worker) {
      worker.stop();
      this.workers.delete(channelId);
    }
    this.channels.delete(channelId);
    this.emit({ type: 'channel_remove', channelId });
    this.scheduleSave();
  }

  /** Update a single named feed profile, merging settings and policy fields. */
  public async updateFeedProfile(
    profileId: string,
    patch: {
      name?: unknown;
      mode?: unknown;
      channels?: unknown;
      settings?: unknown;
    }
  ): Promise<ChatFeedProfile> {
    const existing = this.settings.chatFeedProfiles.find(
      (profile) => profile.id === profileId
    );
    if (!existing) throw new Error('Feed profile not found.');
    const source = patch && typeof patch === 'object' ? patch : {};
    const settingsPatch =
      source.settings &&
      typeof source.settings === 'object' &&
      !Array.isArray(source.settings)
        ? (source.settings as Record<string, unknown>)
        : {};
    const merged = {
      ...existing,
      ...(source.name !== undefined ? { name: source.name } : {}),
      ...(source.mode !== undefined ? { mode: source.mode } : {}),
      ...(source.channels !== undefined ? { channels: source.channels } : {}),
      id: existing.id,
      settings: { ...existing.settings, ...settingsPatch }
    };
    const sanitized = sanitizeChatFeedProfile(merged, 0);
    if (!sanitized) throw new Error('Invalid feed profile.');
    const profile: ChatFeedProfile = { ...sanitized, id: existing.id };
    const profiles = this.settings.chatFeedProfiles.map((entry) =>
      entry.id === existing.id ? profile : entry
    );
    await this.updateSettings({ chatFeedProfiles: profiles });
    return profile;
  }

  public async updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
    const source =
      patch && typeof patch === 'object' && !Array.isArray(patch)
        ? (patch as Partial<AppSettings>)
        : {};
    const overlayPatch =
      source.overlay && typeof source.overlay === 'object' && !Array.isArray(source.overlay)
        ? source.overlay
        : undefined;
    const designPatch =
      overlayPatch?.design &&
      typeof overlayPatch.design === 'object' &&
      !Array.isArray(overlayPatch.design)
        ? overlayPatch.design
        : undefined;
    const mergedOverlay = overlayPatch
      ? {
          ...this.settings.overlay,
          ...overlayPatch,
          design: designPatch
            ? {
                ...this.settings.overlay.design,
                ...designPatch,
                anim: {
                  ...this.settings.overlay.design.anim,
                  ...(designPatch.anim ?? {})
                },
                highlight: {
                  ...this.settings.overlay.design.highlight,
                  ...(designPatch.highlight ?? {})
                },
                roles: designPatch.roles
                  ? {
                      broadcaster: {
                        ...this.settings.overlay.design.roles.broadcaster,
                        ...(designPatch.roles.broadcaster ?? {})
                      },
                      moderator: {
                        ...this.settings.overlay.design.roles.moderator,
                        ...(designPatch.roles.moderator ?? {})
                      },
                      vip: {
                        ...this.settings.overlay.design.roles.vip,
                        ...(designPatch.roles.vip ?? {})
                      },
                      subscriber: {
                        ...this.settings.overlay.design.roles.subscriber,
                        ...(designPatch.roles.subscriber ?? {})
                      },
                      viewer: {
                        ...this.settings.overlay.design.roles.viewer,
                        ...(designPatch.roles.viewer ?? {})
                      }
                    }
                  : this.settings.overlay.design.roles,
                bubble: {
                  ...this.settings.overlay.design.bubble,
                  ...(designPatch.bubble ?? {})
                },
                typography: {
                  ...this.settings.overlay.design.typography,
                  ...(designPatch.typography ?? {})
                },
                vector: {
                  ...this.settings.overlay.design.vector,
                  ...(designPatch.vector ?? {})
                },
                vectors:
                  designPatch.vectors !== undefined
                    ? designPatch.vectors
                    : this.settings.overlay.design.vectors,
                filters: {
                  ...this.settings.overlay.design.filters,
                  ...(designPatch.filters ?? {})
                }
              }
            : this.settings.overlay.design,
          customCss:
            typeof overlayPatch.customCss === 'string'
              ? sanitizeCustomCss(overlayPatch.customCss)
              : this.settings.overlay.customCss
        }
      : this.settings.overlay;

    const previousAutoDetect = this.settings.autoDetectEnabled;
    const previousPollSeconds = this.settings.pollIntervalSeconds;
    const pollSeconds =
      typeof source.pollIntervalSeconds === 'number' &&
      Number.isFinite(source.pollIntervalSeconds)
        ? Math.max(
            POLL_INTERVAL_LIMITS.min,
            Math.min(
              POLL_INTERVAL_LIMITS.max,
              Math.round(source.pollIntervalSeconds)
            )
          )
        : this.settings.pollIntervalSeconds;

    const maxBuffer =
      typeof source.maxBufferMessages === 'number' &&
      Number.isFinite(source.maxBufferMessages)
        ? Math.max(
            BUFFER_MESSAGE_LIMITS.min,
            Math.min(
              BUFFER_MESSAGE_LIMITS.max,
              Math.round(source.maxBufferMessages)
            )
          )
        : this.settings.maxBufferMessages;

    const recordPatch = (value: unknown): Record<string, any> =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, any>)
        : {};

    this.settings = mergeAppSettings({
      ...this.settings,
      ...source,
      pollIntervalSeconds: pollSeconds,
      maxBufferMessages: maxBuffer,
      overlay: mergedOverlay,
      hubTheme: sanitizeHubTheme({
        ...this.settings.hubTheme,
        ...recordPatch(source.hubTheme)
      }),
      pinnedChat: sanitizePinnedChat({
        ...this.settings.pinnedChat,
        ...recordPatch(source.pinnedChat)
      }),
      chatFeedPopup: sanitizeChatFeedPopup({
        ...this.settings.chatFeedPopup,
        ...recordPatch(source.chatFeedPopup)
      })
    });

    if (this.messages.length > this.settings.maxBufferMessages) {
      this.messages = this.messages.slice(-this.settings.maxBufferMessages);
    }

    if (
      this.settings.autoDetectEnabled !== previousAutoDetect ||
      this.settings.pollIntervalSeconds !== previousPollSeconds
    ) {
      this.restartPollTimer();
    }
    this.emit({
      type: 'settings_update',
      settings: this.settings,
      css: buildFullOverlayCss(this.settings.overlay),
      pinCss: buildPinnedChatCss(this.settings.pinnedChat),
      pinCssTransparent: buildPinnedChatCss(this.settings.pinnedChat, {
        transparent: true,
        tauri: true
      }),
      feedCss: buildChatFeedCss(this.settings.chatFeedPopup),
      feedCssTransparent: buildChatFeedCss(this.settings.chatFeedPopup, {
        transparent: true,
        tauri: true
      }),
      feedProfileCss: buildChatFeedProfileCssMap(this.settings.chatFeedProfiles),
      feedProfileCssTransparent: buildChatFeedProfileCssMap(
        this.settings.chatFeedProfiles,
        { transparent: true, tauri: true }
      )
    });
    this.scheduleSave();
    return this.settings;
  }

  public async checkChannelNow(channelId: string): Promise<ChannelConfig> {
    const ch = this.channels.get(channelId);
    if (!ch) throw new Error('Channel not found.');
    const worker = this.ensureWorker(ch);

    ch.liveState = { ...ch.liveState, status: 'checking' };
    this.emit({ type: 'channel_upsert', channel: ch });

    await worker.checkLiveStatus();
    return this.channels.get(channelId)!;
  }

  public async pollAllEnabled(): Promise<void> {
    const enabledChannels = this.getChannels().filter((c) => c.enabled);
    const concurrency = 4;
    let idx = 0;

    const runNext = async (): Promise<void> => {
      while (idx < enabledChannels.length) {
        const ch = enabledChannels[idx];
        idx += 1;
        const worker = this.ensureWorker(ch);
        await worker.checkLiveStatus();
      }
    };

    const runners = Array.from({ length: Math.min(concurrency, enabledChannels.length) }, () => runNext());
    await Promise.all(runners);
  }

  public selectAllLive(): ChannelConfig[] {
    const updated: ChannelConfig[] = [];
    for (const ch of this.channels.values()) {
      if (!ch.enabled) continue;
      const shouldSelect = ch.liveState.isLive;
      if (ch.selected !== shouldSelect) {
        const next = { ...ch, selected: shouldSelect };
        this.channels.set(ch.id, next);
        this.syncWorker(next);
        this.emit({ type: 'channel_upsert', channel: next });
        updated.push(next);
      }
    }
    if (updated.length > 0) this.scheduleSave();
    return this.getChannels();
  }

  public pushSyntheticMessage(input: {
    channelId?: string;
    platform?: Platform;
    author?: string;
    text?: string;
    eventType?: ChatMessage['eventType'];
    highlightAmount?: string;
    badges?: ChatBadge[];
    authorAvatar?: string | null;
  }): ChatMessage {
    const requestedPlatform = input.platform;
    if (requestedPlatform !== undefined && !isSupportedPlatform(requestedPlatform)) {
      throw new Error('Unsupported platform. Choose YouTube or Twitch.');
    }
    const target =
      (input.channelId && this.channels.get(input.channelId)) ||
      (requestedPlatform
        ? this.getChannels().find((c) => c.platform === requestedPlatform && c.enabled && c.selected) ||
          this.getChannels().find((c) => c.platform === requestedPlatform)
        : this.getChannels().find((c) => c.enabled && c.selected) || this.getChannels()[0]);

    const platform: Platform = requestedPlatform || target?.platform || 'youtube';
    const useTargetLabel = target && target.platform === platform;
    const demo = DEMO_CHANNEL[platform];
    const author = input.author?.trim() || 'StreamTester';
    const authorColor = demo.authorColor;
    const message: ChatMessage = {
      id: `test:${crypto.randomUUID().slice(0, 8)}`,
      channelId: useTargetLabel ? target.id : `demo-${platform}`,
      channelLabel: useTargetLabel ? target.displayName : demo.label,
      channelColor: useTargetLabel ? target.accentColor : demo.color,
      platform,
      eventType: input.eventType || 'chat',
      author,
      authorColor,
      authorAvatar:
        input.authorAvatar !== undefined
          ? input.authorAvatar
          : makeDemoAvatar(author, authorColor),
      badges: input.badges ?? [{ label: 'Moderator', role: 'moderator' }],
      segments: [{ type: 'text', text: input.text?.trim() || 'Testing combined OBS chat overlay styling!' }],
      rawText: input.text?.trim() || 'Testing combined OBS chat overlay styling!',
      highlightAmount: input.highlightAmount,
      highlightColor: input.eventType === 'superchat' ? '#D97706' : input.eventType === 'cheer' ? '#7C3AED' : input.eventType === 'membership' ? '#047857' : undefined,
      timestamp: Date.now()
    };

    this.appendMessages([message], true);
    return message;
  }

  public pushSampleBurst(): ChatMessage[] {
    const now = Date.now();
    const samples: Array<Parameters<ChatHub['pushSyntheticMessage']>[0]> = [
      {
        platform: 'youtube',
        author: 'StreamerHost',
        text: 'Welcome to the multi-stream! Drop questions here.',
        eventType: 'chat',
        badges: [{ label: 'Owner', role: 'broadcaster' }]
      },
      {
        platform: 'twitch',
        author: 'ModKestrel',
        text: 'Reminder: keep chat friendly.',
        eventType: 'chat',
        badges: [{ label: 'Moderator', role: 'moderator' }]
      },
      {
        platform: 'twitch',
        author: 'VipNova',
        text: 'VIP check-in from Twitch!',
        eventType: 'chat',
        badges: [{ label: 'VIP', role: 'vip' }]
      },
      {
        platform: 'youtube',
        author: 'SubMochi',
        text: 'Member since day one!',
        eventType: 'chat',
        badges: [{ label: 'Member', role: 'member' }]
      },
      {
        platform: 'youtube',
        author: 'SuperFan',
        text: 'Testing Super Chat shimmer & styling across bubbles!',
        eventType: 'superchat',
        highlightAmount: '$5.00',
        badges: [{ label: 'Member', role: 'member' }]
      },
      {
        platform: 'twitch',
        author: 'CheerPal',
        text: 'Hype cheer test for OBS custom CSS!',
        eventType: 'cheer',
        highlightAmount: '500 Bits',
        badges: [{ label: 'Subscriber', role: 'subscriber' }]
      },
      {
        platform: 'twitch',
        author: 'Nightbot',
        text: 'Follow on socials for stream updates.',
        eventType: 'chat',
        badges: []
      },
      {
        platform: 'twitch',
        author: 'CommandUser',
        text: '!discord',
        eventType: 'chat',
        badges: []
      },
    ];

    return samples.map((s, idx) => {
      const msg = this.pushSyntheticMessage(s);
      msg.timestamp = now + idx * 100;
      return msg;
    });
  }

  public clearMessages(): void {
    this.messages = [];
    this.emit({ type: 'chat_clear' });
  }

  public stop(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    for (const worker of this.workers.values()) {
      worker.stop();
    }
    this.workers.clear();
  }

  private restartPollTimer(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.settings.autoDetectEnabled) {
      this.pollTimer = setInterval(() => {
        void this.pollAllEnabled();
      }, this.settings.pollIntervalSeconds * 1000);
    }
  }

  private ensureWorker(channel: ChannelConfig): ChannelWorkerLike {
    const existing = this.workers.get(channel.id);
    if (existing) {
      existing.updateChannel(channel);
      return existing;
    }

    const worker = this.workerFactory(channel, {
      onLiveState: (channelId, statePatch, meta) => {
        this.handleWorkerLiveState(channelId, statePatch, meta);
      },
      onMessages: (msgs) => {
        this.appendMessages(msgs, false);
      },
      onAvatar: (payload) => {
        this.handleChatterAvatar(payload);
      },
      onDelete: (payload) => {
        this.handleDelete(payload);
      }
    });
    this.workers.set(channel.id, worker);
    return worker;
  }

  private syncWorker(channel: ChannelConfig): void {
    const worker = this.workers.get(channel.id);
    if (!worker) return;
    worker.sync(channel);
  }

  private handleWorkerLiveState(
    channelId: string,
    statePatch: Partial<ChannelLiveState>,
    meta?: { displayName?: string; avatarUrl?: string | null }
  ): void {
    const ch = this.channels.get(channelId);
    if (!ch) return;

    const wasLive = ch.liveState.isLive;
    const nextLiveState: ChannelLiveState = {
      ...ch.liveState,
      ...statePatch
    };
    const nowLive = nextLiveState.isLive;

    let nextSelected = ch.selected;
    if (ch.enabled) {
      if (!wasLive && nowLive && this.settings.autoSelectOnLive) {
        nextSelected = true;
      } else if (wasLive && !nowLive && this.settings.autoDeselectOnOffline) {
        nextSelected = false;
      }
    }

    const nextDisplayName =
      meta?.displayName && (ch.displayName === ch.handleOrLogin || ch.displayName.startsWith('YouTube ('))
        ? meta.displayName
        : ch.displayName;

    const updated: ChannelConfig = {
      ...ch,
      displayName: nextDisplayName,
      avatarUrl: meta?.avatarUrl !== undefined ? meta.avatarUrl : ch.avatarUrl,
      selected: nextSelected,
      liveState: nextLiveState
    };

    this.channels.set(channelId, updated);
    this.emit({ type: 'channel_upsert', channel: updated });

    // Sync chat connection whenever live state or selection changed
    if (
      wasLive !== nowLive ||
      ch.selected !== nextSelected ||
      ch.liveState.videoId !== nextLiveState.videoId
    ) {
      this.syncWorker(updated);
      this.scheduleSave();
    }
  }

  private handleChatterAvatar(payload: {
    channelId: string;
    authorId?: string;
    authorName?: string;
    avatarUrl: string | null;
  }): void {
    if (!payload.avatarUrl) return;

    // Twitch user IDs are global, so an avatar learned from one channel can
    // fill in every buffered message from that same chatter.
    let changed = false;
    for (const msg of this.messages) {
      const sameUser = payload.authorId
        ? msg.authorId === payload.authorId
        : msg.channelId === payload.channelId &&
          Boolean(payload.authorName) &&
          msg.author.toLowerCase() === payload.authorName!.toLowerCase();
      if (!sameUser || msg.authorAvatar === payload.avatarUrl) continue;
      msg.authorAvatar = payload.avatarUrl;
      changed = true;
    }

    if (changed) {
      this.emit({
        type: 'chat_avatar',
        channelId: payload.channelId,
        authorId: payload.authorId,
        authorName: payload.authorName,
        avatarUrl: payload.avatarUrl
      });
    }
  }

  private appendMessages(incoming: ChatMessage[], bypassChannelCheck: boolean): void {
    for (const msg of incoming) {
      if (!bypassChannelCheck) {
        const ch = this.channels.get(msg.channelId);
        if (!ch || !ch.enabled) continue;
      }
      this.messages.push(msg);
      if (this.messages.length > this.settings.maxBufferMessages) {
        this.messages.shift();
      }
      this.emit({ type: 'chat_message', message: msg });
    }
  }

  private handleDelete(payload: {
    channelId: string;
    messageId?: string;
    authorId?: string;
    authorName?: string;
    clearAll?: boolean;
  }): void {
    this.messages = this.messages.filter((m) => {
      if (m.channelId !== payload.channelId) return true;
      if (payload.clearAll) return false;
      if (payload.messageId && m.id === payload.messageId) return false;
      if (payload.authorId && m.authorId === payload.authorId) return false;
      if (payload.authorName && m.author.toLowerCase() === payload.authorName.toLowerCase()) return false;
      return true;
    });
    this.emit({
      type: 'chat_delete',
      channelId: payload.channelId,
      messageId: payload.messageId,
      authorId: payload.authorId,
      authorName: payload.authorName,
      clearAll: payload.clearAll
    });
  }
}
