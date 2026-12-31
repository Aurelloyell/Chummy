import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_CHAT_FEED_POPUP,
  DEFAULT_HUB_THEME,
  DEFAULT_PINNED_CHAT,
  sanitizeChatFeedMode,
  sanitizeChatFeedPopup,
  sanitizeChatFeedProfiles,
  sanitizeHubTheme,
  sanitizeHubUi,
  sanitizePinnedChat
} from '../shared/appearancePresets.js';
import { compileOverlayDesignCss } from '../shared/overlayCssCompiler.js';
import { DEFAULT_OVERLAY_DESIGN } from '../shared/overlayPresets.js';
import { sanitizeOverlayDesign } from '../shared/overlaySanitize.js';
import { isSupportedPlatform } from '../shared/platforms.js';
import {
  sanitizePlatformBadgeLogo,
  sanitizePlatformBadgeStyle
} from '../shared/platformBadges.js';
import { AppSettings, ChannelConfig, OverlaySettings } from '../shared/types.js';
import { sanitizeCssColor, sanitizeCustomCss } from './security.js';

const MIN_POLL_SECONDS = 10;
const MAX_POLL_SECONDS = 300;
const MIN_BUFFER_MESSAGES = 50;
const MAX_BUFFER_MESSAGES = 1000;
const CHANNEL_FALLBACK_ACCENTS = ['#f59e0b', '#38bdf8', '#34d399', '#a78bfa', '#f472b6'];

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function clampedNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
  round = false
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const clamped = Math.max(min, Math.min(max, value));
  return round ? Math.round(clamped) : clamped;
}

export interface PersistedState {
  channels: ChannelConfig[];
  settings: AppSettings;
}

export const DEFAULT_OVERLAY_CSS = '';

export const DEFAULT_SETTINGS: AppSettings = {
  autoDetectEnabled: true,
  pollIntervalSeconds: 20,
  autoSelectOnLive: true,
  autoDeselectOnOffline: false,
  maxBufferMessages: 300,
  overlay: {
    direction: 'bottom',
    maxMessages: 50,
    fadeSeconds: 0,
    showPlatformBadge: true,
    platformBadgeStyle: 'text',
    platformBadgeCustomYouTube: '',
    platformBadgeCustomTwitch: '',
    showChannelTag: true,
    showBadges: true,
    badgeDisplayMode: 'auto',
    showTimestamps: false,
    showAvatars: false,
    avatarDisplayMode: 'image',
    avatarSize: 22,
    avatarRadius: 999,
    design: structuredClone(DEFAULT_OVERLAY_DESIGN),
    customCss: DEFAULT_OVERLAY_CSS
  },
  hubTheme: { ...DEFAULT_HUB_THEME },
  hubUi: 'choom',
  pinnedChat: { ...DEFAULT_PINNED_CHAT },
  chatFeedPopup: { ...DEFAULT_CHAT_FEED_POPUP },
  chatFeedMode: 'selected',
  chatFeedProfiles: []
};

function sanitizeOverlaySettings(raw: unknown): OverlaySettings {
  const source = isRecord(raw) ? raw : {};
  const fallback = DEFAULT_SETTINGS.overlay;
  return {
    direction: source.direction === 'top' ? 'top' : 'bottom',
    maxMessages: clampedNumber(source.maxMessages, fallback.maxMessages, 1, 200, true),
    fadeSeconds: clampedNumber(source.fadeSeconds, fallback.fadeSeconds, 0, 600),
    showPlatformBadge: booleanOr(source.showPlatformBadge, fallback.showPlatformBadge),
    platformBadgeStyle: sanitizePlatformBadgeStyle(source.platformBadgeStyle),
    platformBadgeCustomYouTube: sanitizePlatformBadgeLogo(source.platformBadgeCustomYouTube),
    platformBadgeCustomTwitch: sanitizePlatformBadgeLogo(source.platformBadgeCustomTwitch),
    showChannelTag: booleanOr(source.showChannelTag, fallback.showChannelTag),
    showBadges: booleanOr(source.showBadges, fallback.showBadges),
    badgeDisplayMode:
      source.badgeDisplayMode === 'auto' ||
      source.badgeDisplayMode === 'icon' ||
      source.badgeDisplayMode === 'text'
        ? source.badgeDisplayMode
        : fallback.badgeDisplayMode,
    showTimestamps: booleanOr(source.showTimestamps, fallback.showTimestamps),
    showAvatars: booleanOr(source.showAvatars, fallback.showAvatars),
    avatarDisplayMode:
      source.avatarDisplayMode === 'image' || source.avatarDisplayMode === 'initials'
        ? source.avatarDisplayMode
        : fallback.avatarDisplayMode,
    avatarSize: clampedNumber(source.avatarSize, fallback.avatarSize, 8, 96, true),
    avatarRadius: clampedNumber(source.avatarRadius, fallback.avatarRadius, 0, 999, true),
    design: sanitizeOverlayDesign(source.design),
    customCss: sanitizeCustomCss(typeof source.customCss === 'string' ? source.customCss : '')
  };
}

export function mergeAppSettings(raw?: Partial<AppSettings>): AppSettings {
  const source = isRecord(raw) ? raw : {};
  return {
    autoDetectEnabled: booleanOr(source.autoDetectEnabled, DEFAULT_SETTINGS.autoDetectEnabled),
    pollIntervalSeconds: clampedNumber(
      source.pollIntervalSeconds,
      DEFAULT_SETTINGS.pollIntervalSeconds,
      MIN_POLL_SECONDS,
      MAX_POLL_SECONDS,
      true
    ),
    autoSelectOnLive: booleanOr(source.autoSelectOnLive, DEFAULT_SETTINGS.autoSelectOnLive),
    autoDeselectOnOffline: booleanOr(
      source.autoDeselectOnOffline,
      DEFAULT_SETTINGS.autoDeselectOnOffline
    ),
    maxBufferMessages: clampedNumber(
      source.maxBufferMessages,
      DEFAULT_SETTINGS.maxBufferMessages,
      MIN_BUFFER_MESSAGES,
      MAX_BUFFER_MESSAGES,
      true
    ),
    overlay: sanitizeOverlaySettings(source.overlay),
    hubTheme: sanitizeHubTheme(source.hubTheme),
    hubUi: sanitizeHubUi(source.hubUi),
    pinnedChat: sanitizePinnedChat(source.pinnedChat),
    chatFeedPopup: sanitizeChatFeedPopup(source.chatFeedPopup),
    chatFeedMode: sanitizeChatFeedMode(source.chatFeedMode),
    chatFeedProfiles: sanitizeChatFeedProfiles(source.chatFeedProfiles)
  };
}

export const POLL_INTERVAL_LIMITS = {
  min: MIN_POLL_SECONDS,
  max: MAX_POLL_SECONDS
} as const;

export const BUFFER_MESSAGE_LIMITS = {
  min: MIN_BUFFER_MESSAGES,
  max: MAX_BUFFER_MESSAGES
} as const;

export function buildFullOverlayCss(overlay: AppSettings['overlay']): string {
  const compiled = compileOverlayDesignCss(overlay.design);
  const extra = overlay.customCss?.trim() ? `\n\n/* Extra Custom CSS */\n${overlay.customCss.trim()}` : '';
  return `${compiled}${extra}`;
}

export class ConfigStore {
  private filePath: string;
  private saveChain: Promise<void> = Promise.resolve();

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  private emptyState(): PersistedState {
    return {
      channels: [],
      settings: structuredClone(DEFAULT_SETTINGS)
    };
  }

  private async backupCorruptConfig(raw: string): Promise<void> {
    const backupPath = `${this.filePath}.corrupt-${Date.now()}-${crypto
      .randomUUID()
      .slice(0, 8)}.bak`;
    try {
      await fs.writeFile(backupPath, raw, 'utf8');
      console.warn(`Chummy config was unreadable; saved a backup to ${backupPath} and started with defaults.`);
    } catch {
      console.warn('Chummy config was unreadable and the backup could not be written.');
    }
  }

  public async load(): Promise<PersistedState> {
    let raw: string;
    try {
      raw = await fs.readFile(this.filePath, 'utf8');
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== 'ENOENT') {
        console.warn(`Chummy could not read its config (${code || 'unknown error'}); starting with defaults.`);
      }
      return this.emptyState();
    }

    const normalized = raw.replace(/^\uFEFF/, '');
    let parsed: unknown;
    try {
      parsed = JSON.parse(normalized);
    } catch {
      await this.backupCorruptConfig(raw);
      return this.emptyState();
    }
    if (!isRecord(parsed)) {
      await this.backupCorruptConfig(raw);
      return this.emptyState();
    }

    const settings = mergeAppSettings(parsed.settings as Partial<AppSettings> | undefined);

    const channels: ChannelConfig[] = Array.isArray(parsed.channels)
      ? parsed.channels
          .filter(
            (ch): ch is ChannelConfig =>
              isRecord(ch) &&
              typeof ch.id === 'string' &&
              ch.id.trim().length > 0 &&
              typeof ch.handleOrLogin === 'string' &&
              ch.handleOrLogin.trim().length > 0 &&
              isSupportedPlatform(ch.platform)
          )
          .map((ch, index) => {
            const handle = ch.handleOrLogin.trim();
            return {
              ...ch,
              id: ch.id.trim(),
              input: typeof ch.input === 'string' && ch.input.trim() ? ch.input.trim() : handle,
              handleOrLogin: handle,
              displayName:
                typeof ch.displayName === 'string' && ch.displayName.trim()
                  ? ch.displayName.trim()
                  : handle,
              accentColor: sanitizeCssColor(
                typeof ch.accentColor === 'string' ? ch.accentColor : undefined,
                CHANNEL_FALLBACK_ACCENTS[index % CHANNEL_FALLBACK_ACCENTS.length]
              ),
              avatarUrl: typeof ch.avatarUrl === 'string' ? ch.avatarUrl : null,
              enabled: booleanOr(ch.enabled, true),
              selected: booleanOr(ch.selected, false),
              connectWhenOffline: booleanOr(ch.connectWhenOffline, ch.platform === 'twitch'),
              pinnedVideoId:
                typeof ch.pinnedVideoId === 'string' && ch.pinnedVideoId.trim()
                  ? ch.pinnedVideoId.trim()
                  : null,
              liveState: {
                status: 'unknown',
                isLive: false,
                activeStreams: [],
                videoId: null,
                streamTitle: null,
                viewerCount: null,
                lastCheckedAt: null,
                lastError: null,
                chatConnected: false
              }
            };
          })
      : [];

    return { channels, settings };
  }

  private async renameWithRetry(from: string, to: string): Promise<void> {
    for (let attempt = 0; ; attempt++) {
      try {
        await fs.rename(from, to);
        return;
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code;
        if (
          attempt >= 4 ||
          (code !== 'EPERM' && code !== 'EACCES' && code !== 'EBUSY')
        ) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 15 * (attempt + 1)));
      }
    }
  }

  public save(state: PersistedState): Promise<void> {
    const payload = JSON.stringify(state, null, 2);
    const run = async () => {
      const dir = path.dirname(this.filePath);
      await fs.mkdir(dir, { recursive: true });
      const tmpPath = `${this.filePath}.${process.pid}.${crypto
        .randomUUID()
        .slice(0, 8)}.tmp`;
      try {
        await fs.writeFile(tmpPath, payload, 'utf8');
        await this.renameWithRetry(tmpPath, this.filePath);
      } catch (err) {
        await fs.rm(tmpPath, { force: true }).catch(() => {});
        throw err;
      }
    };
    const next = this.saveChain.then(run, run);
    this.saveChain = next.catch(() => {});
    return next;
  }
}
