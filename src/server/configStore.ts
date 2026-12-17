import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_HUB_THEME,
  DEFAULT_PINNED_CHAT,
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
import { AppSettings, ChannelConfig } from '../shared/types.js';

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
  pinnedChat: { ...DEFAULT_PINNED_CHAT }
};

export function mergeAppSettings(raw?: Partial<AppSettings>): AppSettings {
  const mergedDesign = sanitizeOverlayDesign(raw?.overlay?.design);

  const rawOverlay = { ...(raw?.overlay ?? {}) } as Record<string, unknown>;
  delete rawOverlay.platformBadgeCustomKick;
  delete rawOverlay.platformBadgeCustomTiktok;

  return {
    ...DEFAULT_SETTINGS,
    ...(raw ?? {}),
    overlay: {
      ...DEFAULT_SETTINGS.overlay,
      ...(rawOverlay as Partial<AppSettings['overlay']>),
      platformBadgeStyle: sanitizePlatformBadgeStyle(raw?.overlay?.platformBadgeStyle),
      platformBadgeCustomYouTube: sanitizePlatformBadgeLogo(
        raw?.overlay?.platformBadgeCustomYouTube
      ),
      platformBadgeCustomTwitch: sanitizePlatformBadgeLogo(
        raw?.overlay?.platformBadgeCustomTwitch
      ),
      design: mergedDesign
    },
    hubTheme: sanitizeHubTheme(raw?.hubTheme),
    hubUi: sanitizeHubUi(raw?.hubUi),
    pinnedChat: sanitizePinnedChat(raw?.pinnedChat)
  };
}

export function buildFullOverlayCss(overlay: AppSettings['overlay']): string {
  const compiled = compileOverlayDesignCss(overlay.design);
  const extra = overlay.customCss?.trim() ? `\n\n/* Extra Custom CSS */\n${overlay.customCss.trim()}` : '';
  return `${compiled}${extra}`;
}

export class ConfigStore {
  private filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  public async load(): Promise<PersistedState> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const settings = mergeAppSettings(parsed.settings);

      const channels: ChannelConfig[] = Array.isArray(parsed.channels)
        ? parsed.channels
            .filter((ch) => isSupportedPlatform(ch.platform))
            .map((ch) => ({
              ...ch,
              pinnedVideoId: ch.pinnedVideoId ?? null,
              connectWhenOffline:
                ch.connectWhenOffline ?? ch.platform === 'twitch',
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
            }))
        : [];

      return { channels, settings };
    } catch {
      return {
        channels: [],
        settings: structuredClone(DEFAULT_SETTINGS)
      };
    }
  }

  public async save(state: PersistedState): Promise<void> {
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    const tmpPath = `${this.filePath}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    await fs.rename(tmpPath, this.filePath);
  }
}
