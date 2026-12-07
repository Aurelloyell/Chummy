import fs from 'node:fs/promises';
import path from 'node:path';
import { AppSettings, ChannelConfig } from '../shared/types.js';

export interface PersistedState {
  channels: ChannelConfig[];
  settings: AppSettings;
}

export const DEFAULT_OVERLAY_CSS = `/* Chummy OBS Overlay Default Variables
   Override any variable or selector below inside OBS Custom CSS. */
:root {
  --chummy-font: 'Plus Jakarta Sans', 'Segoe UI', sans-serif;
  --chummy-font-size: 15px;
  --chummy-line-height: 1.4;
  --chummy-msg-bg: rgba(14, 17, 22, 0.84);
  --chummy-msg-border: rgba(255, 255, 255, 0.12);
  --chummy-msg-radius: 8px;
  --chummy-msg-padding: 8px 12px;
  --chummy-msg-gap: 8px;
  --chummy-text-color: #f3f4f6;
  --chummy-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
}
`;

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
    customCss: DEFAULT_OVERLAY_CSS
  }
};

export class ConfigStore {
  private filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  public async load(): Promise<PersistedState> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const settings: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        overlay: {
          ...DEFAULT_SETTINGS.overlay,
          ...(parsed.settings?.overlay ?? {})
        }
      };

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
