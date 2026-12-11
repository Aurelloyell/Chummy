import fs from 'node:fs/promises';
import path from 'node:path';
import { compileOverlayDesignCss } from '../shared/overlayCssCompiler.js';
import {
  DEFAULT_ANIMATION_CONFIG,
  DEFAULT_HIGHLIGHT_CONFIG,
  DEFAULT_OVERLAY_DESIGN,
  DEFAULT_ROLE_STYLES
} from '../shared/overlayPresets.js';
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
    showChannelTag: true,
    showBadges: true,
    showTimestamps: false,
    showAvatars: false,
    avatarSize: 22,
    avatarRadius: 999,
    design: structuredClone(DEFAULT_OVERLAY_DESIGN),
    customCss: DEFAULT_OVERLAY_CSS
  }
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
      ...(rawDesign?.bubble ?? {})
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
      design: mergedDesign
    }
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
