import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_HUB_THEME,
  DEFAULT_PINNED_CHAT,
  HUB_THEME_PRESETS,
  hubThemeCssVariables,
  isLightHubTheme,
  sanitizeHubTheme
} from '../shared/appearancePresets';
import { DEFAULT_OVERLAY_DESIGN } from '../shared/overlayPresets';
import { eventMatchesShortcut, normalizeShortcut } from '../shared/shortcuts';
import {
  AppSettings,
  ChannelConfig,
  ChatMessage,
  HubThemeConfig,
  OverlaySettings,
  Platform,
  ServerWsEvent
} from '../shared/types';
import { ChannelSidebar } from './components/ChannelSidebar';
import { CombinedChatFeed } from './components/CombinedChatFeed';
import { ObsOverlayStudio } from './components/ObsOverlayStudio';
import { PinnedChatView } from './components/PinnedChatView';
import { SettingsModal } from './components/SettingsModal';
import { usePinnedChatWindow } from './hooks/usePinnedChatWindow';

const DEFAULT_CLIENT_SETTINGS: AppSettings = {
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
    showChannelTag: true,
    showBadges: true,
    badgeDisplayMode: 'auto',
    showTimestamps: false,
    showAvatars: false,
    avatarDisplayMode: 'image',
    avatarSize: 22,
    avatarRadius: 999,
    design: structuredClone(DEFAULT_OVERLAY_DESIGN),
    customCss: ''
  },
  hubTheme: { ...DEFAULT_HUB_THEME },
  pinnedChat: { ...DEFAULT_PINNED_CHAT }
};

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const App: React.FC = () => {
  const [channels, setChannels] = useState<ChannelConfig[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_CLIENT_SETTINGS);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scanningAll, setScanningAll] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'overlay'>('chat');
  const [mobilePane, setMobilePane] = useState<'channels' | 'chat' | 'overlay'>('chat');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const maxBufferRef = useRef(settings.maxBufferMessages);

  const hubTheme = settings.hubTheme ?? DEFAULT_HUB_THEME;
  const pinnedChat = settings.pinnedChat ?? DEFAULT_PINNED_CHAT;
  const pinShortcut = normalizeShortcut(pinnedChat.shortcut);
  const pinnedWindow = usePinnedChatWindow({
    width: pinnedChat.width,
    height: pinnedChat.height,
    shortcut: pinShortcut
  });
  const togglePinnedChat = pinnedWindow.toggle;
  const themeIsLight = isLightHubTheme(hubTheme);

  useEffect(() => {
    const root = document.documentElement;
    const variables = hubThemeCssVariables(hubTheme);
    for (const [name, value] of Object.entries(variables)) {
      root.style.setProperty(name, value);
    }
    root.dataset.theme = hubTheme.preset;
    root.style.colorScheme = isLightHubTheme(hubTheme) ? 'light' : 'dark';
  }, [hubTheme]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) return;
      if (!eventMatchesShortcut(event, pinShortcut)) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      ) {
        return;
      }
      event.preventDefault();
      void togglePinnedChat();
    }

    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [pinShortcut, togglePinnedChat]);

  useEffect(() => {
    maxBufferRef.current = settings.maxBufferMessages;
  }, [settings.maxBufferMessages]);

  const loadSnapshot = useCallback(async () => {
    try {
      setLoadError(null);
      const snap = await apiJson<{
        channels: ChannelConfig[];
        settings: AppSettings;
        messages: ChatMessage[];
      }>('/api/state');
      setChannels(snap.channels);
      setSettings(snap.settings);
      setMessages(snap.messages);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach Chummy server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    function connect() {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);

      ws.onopen = () => {
        setWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as ServerWsEvent;
          if (parsed.type === 'snapshot') {
            setChannels(parsed.data.channels);
            setSettings(parsed.data.settings);
            setMessages(parsed.data.messages);
            setLoading(false);
          } else if (parsed.type === 'channel_upsert') {
            setChannels((prev) => {
              const idx = prev.findIndex((c) => c.id === parsed.channel.id);
              if (idx === -1) return [...prev, parsed.channel];
              const copy = [...prev];
              copy[idx] = parsed.channel;
              return copy;
            });
          } else if (parsed.type === 'channel_remove') {
            setChannels((prev) => prev.filter((c) => c.id !== parsed.channelId));
          } else if (parsed.type === 'settings_update') {
            setSettings(parsed.settings);
            setMessages((prev) => prev.slice(-parsed.settings.maxBufferMessages));
          } else if (parsed.type === 'chat_message') {
            setMessages((prev) => {
              if (prev.some((m) => m.id === parsed.message.id)) return prev;
              const next = [...prev, parsed.message];
              return next.slice(-maxBufferRef.current);
            });
          } else if (parsed.type === 'chat_avatar') {
            if (!parsed.avatarUrl) return;
            setMessages((prev) => {
              let changed = false;
              const next = prev.map((m) => {
                const sameUser = parsed.authorId
                  ? m.authorId === parsed.authorId
                  : m.channelId === parsed.channelId &&
                    Boolean(parsed.authorName) &&
                    m.author.toLowerCase() === parsed.authorName!.toLowerCase();
                if (!sameUser || m.authorAvatar === parsed.avatarUrl) return m;
                changed = true;
                return { ...m, authorAvatar: parsed.avatarUrl };
              });
              return changed ? next : prev;
            });
          } else if (parsed.type === 'chat_delete') {
            setMessages((prev) =>
              prev.filter((m) => {
                if (m.channelId !== parsed.channelId) return true;
                if (parsed.clearAll) return false;
                if (parsed.messageId && m.id === parsed.messageId) return false;
                if (
                  parsed.authorName &&
                  m.author.toLowerCase() === parsed.authorName.toLowerCase()
                ) {
                  return false;
                }
                return true;
              })
            );
          } else if (parsed.type === 'chat_clear') {
            setMessages([]);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    }

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  async function handleAddChannel(input: string, platformHint?: Platform) {
    await apiJson('/api/channels', {
      method: 'POST',
      body: JSON.stringify({ input, platformHint })
    });
  }

  async function handleToggleEnabled(ch: ChannelConfig) {
    await apiJson(`/api/channels/${encodeURIComponent(ch.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled: !ch.enabled })
    });
  }

  async function handleToggleSelected(ch: ChannelConfig) {
    await apiJson(`/api/channels/${encodeURIComponent(ch.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ selected: !ch.selected })
    });
  }

  async function handleToggleOfflineConnect(ch: ChannelConfig) {
    await apiJson(`/api/channels/${encodeURIComponent(ch.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ connectWhenOffline: !ch.connectWhenOffline })
    });
  }

  async function handlePinVideo(ch: ChannelConfig, videoId: string | null) {
    await apiJson(`/api/channels/${encodeURIComponent(ch.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ pinnedVideoId: videoId })
    });
  }

  async function handleCheckNow(channelId: string) {
    await apiJson(`/api/channels/${encodeURIComponent(channelId)}/check`, {
      method: 'POST'
    });
  }

  async function handleRemove(channelId: string) {
    await apiJson(`/api/channels/${encodeURIComponent(channelId)}`, {
      method: 'DELETE'
    });
  }

  async function handleScanAll() {
    setScanningAll(true);
    try {
      await apiJson('/api/channels/scan', { method: 'POST' });
    } finally {
      setScanningAll(false);
    }
  }

  async function handleSelectAllLive() {
    await apiJson('/api/channels/select-live', { method: 'POST' });
  }

  async function handleSaveSettings(patch: Partial<AppSettings>) {
    const res = await apiJson<{ settings: AppSettings }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch)
    });
    setSettings(res.settings);
  }

  async function handleSaveOverlaySettings(patch: Partial<OverlaySettings>) {
    await handleSaveSettings({
      overlay: {
        ...settings.overlay,
        ...patch
      }
    });
  }

  async function handleToggleHubTheme() {
    const next: HubThemeConfig = {
      ...(themeIsLight ? HUB_THEME_PRESETS.dark : HUB_THEME_PRESETS.light)
    };
    await handleSaveSettings({ hubTheme: sanitizeHubTheme(next) });
  }

  async function handleSendTestMessage(
    platform: Platform,
    eventType: ChatMessage['eventType']
  ) {
    await apiJson('/api/test-message', {
      method: 'POST',
      body: JSON.stringify({
        platform,
        eventType,
        author: platform === 'youtube' ? 'YoshiViewer' : 'KappaTester',
        text:
          eventType === 'superchat'
            ? 'Test Super Chat across multiple YouTube channels!'
            : eventType === 'cheer'
              ? 'Test Twitch cheer for your OBS overlay CSS!'
              : `Testing live ${platform} chat integration in Chummy.`,
        highlightAmount:
          eventType === 'superchat' ? '$5.00' : eventType === 'cheer' ? '500 Bits' : undefined
      })
    });
  }

  async function handleSendSampleBurst() {
    await apiJson('/api/test-burst', { method: 'POST' });
  }

  async function handleClearMessages() {
    await apiJson('/api/messages/clear', { method: 'POST' });
  }

  const liveCount = channels.filter((c) => c.enabled && c.liveState.isLive).length;
  const ytCount = channels.filter((c) => c.platform === 'youtube').length;
  const twCount = channels.filter((c) => c.platform === 'twitch').length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-mark">
            <span className="brand-icon" aria-hidden="true">
              CH
            </span>
            <span>Chummy</span>
          </div>
          <div className="status-summary">
            <span className={`summary-chip ${liveCount > 0 ? 'is-live' : ''}`}>
              {liveCount} Live
            </span>
            <span className="summary-chip">{ytCount} YouTube</span>
            <span className="summary-chip">{twCount} Twitch</span>
            <span>{wsConnected ? 'Hub connected' : 'Offline'}</span>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn theme-toggle-btn"
            onClick={() => void handleToggleHubTheme()}
            title={themeIsLight ? 'Switch hub to dark theme' : 'Switch hub to light theme'}
            aria-label={themeIsLight ? 'Switch hub to dark theme' : 'Switch hub to light theme'}
          >
            {themeIsLight ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
              >
                <circle cx="12" cy="12" r="4.2" />
                <path d="M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M19.1 4.9l-1.7 1.7M6.6 17.4l-1.7 1.7" />
              </svg>
            )}
            {themeIsLight ? 'Dark' : 'Light'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => void handleScanAll()}
            disabled={scanningAll || channels.length === 0}
          >
            {scanningAll ? 'Scanning...' : 'Scan Live Now'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setSettingsOpen(true)}
          >
            Settings
          </button>
        </div>
      </header>

      {loadError && (
        <div
          role="alert"
          style={{
            padding: '10px 16px',
            background: '#450a0a',
            borderBottom: '1px solid #7f1d1d',
            color: '#fecaca',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span>{loadError}</span>
          <button type="button" className="btn" onClick={() => void loadSnapshot()}>
            Retry
          </button>
        </div>
      )}

      <nav className="mobile-nav" aria-label="Workspace sections">
        <button
          type="button"
          className="mobile-nav-btn"
          aria-selected={mobilePane === 'channels'}
          onClick={() => setMobilePane('channels')}
        >
          Channels ({channels.length})
        </button>
        <button
          type="button"
          className="mobile-nav-btn"
          aria-selected={mobilePane === 'chat'}
          onClick={() => {
            setMobilePane('chat');
            setActiveTab('chat');
          }}
        >
          Chat ({messages.length})
        </button>
        <button
          type="button"
          className="mobile-nav-btn"
          aria-selected={mobilePane === 'overlay'}
          onClick={() => {
            setMobilePane('overlay');
            setActiveTab('overlay');
          }}
        >
          OBS CSS
        </button>
      </nav>

      <main className="workspace">
        <ChannelSidebar
          channels={channels}
          loading={loading}
          scanningAll={scanningAll}
          onAddChannel={handleAddChannel}
          onToggleEnabled={handleToggleEnabled}
          onToggleSelected={handleToggleSelected}
          onToggleOfflineConnect={handleToggleOfflineConnect}
          onPinVideo={handlePinVideo}
          onCheckNow={handleCheckNow}
          onRemove={handleRemove}
          onSelectAllLive={handleSelectAllLive}
          hiddenOnMobile={mobilePane !== 'channels'}
        />

        <section
          className={`stage ${mobilePane === 'channels' ? 'mobile-hidden' : ''}`}
          aria-label="Chat and OBS Overlay Workspace"
        >
          <div className="stage-tabs">
            <div className="tab-list" role="tablist">
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={activeTab === 'chat'}
                onClick={() => {
                  setActiveTab('chat');
                  setMobilePane('chat');
                }}
              >
                Combined Chat
              </button>
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={activeTab === 'overlay'}
                onClick={() => {
                  setActiveTab('overlay');
                  setMobilePane('overlay');
                }}
              >
                OBS Overlay &amp; Custom CSS
              </button>
            </div>
            <span className="rail-toolbar-label">
              Auto-select live: {settings.autoSelectOnLive ? 'ON' : 'OFF'}
            </span>
          </div>

          {activeTab === 'chat' ? (
            <CombinedChatFeed
              channels={channels}
              messages={messages}
              overlay={settings.overlay}
              connected={wsConnected}
              pinnedOpen={pinnedWindow.isOpen}
              pinnedSupported={pinnedWindow.supported}
              pinShortcut={pinShortcut}
              pinNotice={pinnedWindow.notice}
              onTogglePinnedChat={() => void togglePinnedChat()}
              onClearMessages={handleClearMessages}
              onSendTestMessage={handleSendTestMessage}
            />
          ) : (
            <ObsOverlayStudio
              channels={channels}
              settings={settings}
              onSaveOverlaySettings={handleSaveOverlaySettings}
              onSendTestMessage={handleSendTestMessage}
              onSendSampleBurst={handleSendSampleBurst}
            />
          )}
        </section>
      </main>

      <PinnedChatView
        container={pinnedWindow.container}
        channels={channels}
        messages={messages}
        overlay={settings.overlay}
        pinnedChat={pinnedChat}
        connected={wsConnected}
        onClose={pinnedWindow.close}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </div>
  );
};
