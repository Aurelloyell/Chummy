import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_HUB_THEME,
  DEFAULT_PINNED_CHAT,
  sanitizeHubTheme,
  sanitizePinnedChat
} from '../shared/appearancePresets.js';
import { compileOverlayDesignCss } from '../shared/overlayCssCompiler.js';
import {
  DEFAULT_ANIMATION_CONFIG,
  DEFAULT_HIGHLIGHT_CONFIG,
  DEFAULT_OVERLAY_DESIGN,
  DEFAULT_ROLE_STYLES
} from '../shared/overlayPresets.js';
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
  pinnedChat: { ...DEFAULT_PINNED_CHAT }
};

export function mergeAppSettings(raw?: Partial<AppSettings>): AppSettings {
  const rawDesign = raw?.overlay?.design;
  const mergedDesign = {
    ...DEFAULT_OVERLAY_DESIGN,
    ...(rawDesign ?? {}),
    anim: {
      ...DEFAULT_ANIMATION_CONFIG,
      ...(rawDesign?.animation ? { inAnimation: rawDesign.animation } : {}),
      ...(typeof rawDesign?.animationMs === 'number' ? { inDurationMs: rawDesign.animationMs } : {}),
      ...(rawDesign?.anim ?? {})
    },
    highlight: {
      ...DEFAULT_HIGHLIGHT_CONFIG,
      ...(rawDesign?.highlight ?? {})
    },
    roles: {
      broadcaster: { ...DEFAULT_ROLE_STYLES.broadcaster, ...(rawDesign?.roles?.broadcaster ?? {}) },
      moderator: { ...DEFAULT_ROLE_STYLES.moderator, ...(rawDesign?.roles?.moderator ?? {}) },
      vip: { ...DEFAULT_ROLE_STYLES.vip, ...(rawDesign?.roles?.vip ?? {}) },
      subscriber: { ...DEFAULT_ROLE_STYLES.subscriber, ...(rawDesign?.roles?.subscriber ?? {}) },
      viewer: { ...DEFAULT_ROLE_STYLES.viewer, ...(rawDesign?.roles?.viewer ?? {}) }
    },
    bubble: {
      ...DEFAULT_OVERLAY_DESIGN.bubble,
      ...(rawDesign?.bubble ?? {}),
      // Older saves only had header pill colors. Keep those values when the
      // newer username pill fields are missing.
      metaBubbleBgColor:
        rawDesign?.bubble?.metaBubbleBgColor ??
        rawDesign?.bubble?.headerBgColor ??
        DEFAULT_OVERLAY_DESIGN.bubble.metaBubbleBgColor,
      metaBubbleBgOpacity:
        rawDesign?.bubble?.metaBubbleBgOpacity ??
        rawDesign?.bubble?.headerBgOpacity ??
        DEFAULT_OVERLAY_DESIGN.bubble.metaBubbleBgOpacity,
      metaBubbleRadius:
        rawDesign?.bubble?.metaBubbleRadius ??
        rawDesign?.bubble?.headerRadius ??
        DEFAULT_OVERLAY_DESIGN.bubble.metaBubbleRadius,
      metaBubbleRotation:
        typeof rawDesign?.bubble?.metaBubbleRotation === 'number' &&
        Number.isFinite(rawDesign.bubble.metaBubbleRotation)
          ? Math.max(-180, Math.min(180, rawDesign.bubble.metaBubbleRotation))
          : DEFAULT_OVERLAY_DESIGN.bubble.metaBubbleRotation,
      metaShowColon: rawDesign?.bubble?.metaShowColon !== false,
      metaShowAtPrefix: rawDesign?.bubble?.metaShowAtPrefix !== false
    },
    typography: {
      ...DEFAULT_OVERLAY_DESIGN.typography,
      ...(rawDesign?.typography ?? {})
    },
    vector: {
      ...DEFAULT_OVERLAY_DESIGN.vector,
      ...(rawDesign?.vector ?? {})
    },
    filters: {
      ...DEFAULT_OVERLAY_DESIGN.filters,
      ...(rawDesign?.filters ?? {})
    }
  };

  return {
    ...DEFAULT_SETTINGS,
    ...(raw ?? {}),
    overlay: {
      ...DEFAULT_SETTINGS.overlay,
      ...(raw?.overlay ?? {}),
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
        ? parsed.channels.map((ch) => ({
            ...ch,
            pinnedVideoId: ch.pinnedVideoId ?? null,
            connectWhenOffline: ch.connectWhenOffline ?? ch.platform === 'twitch',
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
