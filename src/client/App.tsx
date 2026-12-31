import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_CHAT_FEED_POPUP,
  DEFAULT_HUB_THEME,
  DEFAULT_HUB_UI,
  DEFAULT_PINNED_CHAT,
  cycleFeedOpacity,
  hubThemeCssVariables,
  isLightHubTheme,
  sanitizeHubUi
} from '../shared/appearancePresets';
import { DEFAULT_OVERLAY_DESIGN } from '../shared/overlayPresets';
import {
  DEFAULT_CHAT_FEED_GHOST_SHORTCUT,
  DEFAULT_CHAT_FEED_LOCK_SHORTCUT,
  DEFAULT_CHAT_FEED_OPACITY_SHORTCUT,
  DEFAULT_CHAT_FEED_SHORTCUT,
  DEFAULT_PIN_LOCK_SHORTCUT,
  eventMatchesShortcut,
  normalizeShortcut,
  resolvePinFindShortcut
} from '../shared/shortcuts';
import {
  AppSettings,
  ChannelConfig,
  ChatFeedPopupSettings,
  ChatMessage,
  OverlaySettings,
  PinnedChatSettings,
  Platform,
  ServerWsEvent
} from '../shared/types';
import { ChannelSidebar } from './components/ChannelSidebar';
import { CombinedChatFeed } from './components/CombinedChatFeed';
import { ObsOverlayStudio } from './components/ObsOverlayStudio';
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
    customCss: ''
  },
  hubTheme: { ...DEFAULT_HUB_THEME },
  hubUi: DEFAULT_HUB_UI,
  pinnedChat: { ...DEFAULT_PINNED_CHAT },
  chatFeedPopup: { ...DEFAULT_CHAT_FEED_POPUP },
  chatFeedMode: 'selected',
  chatFeedProfiles: []
};

const TEST_AUTHORS: Record<Platform, string> = {
  youtube: 'YoshiViewer',
  twitch: 'KappaTester'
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
  const pinLockShortcut = normalizeShortcut(
    pinnedChat.lockShortcut,
    DEFAULT_PIN_LOCK_SHORTCUT
  );
  const feedShortcut = normalizeShortcut(
    settings.chatFeedPopup?.shortcut,
    DEFAULT_CHAT_FEED_SHORTCUT
  );
  const feedLockShortcut = normalizeShortcut(
    settings.chatFeedPopup?.lockShortcut,
    DEFAULT_CHAT_FEED_LOCK_SHORTCUT
  );
  const feedOpacityShortcut = normalizeShortcut(
    settings.chatFeedPopup?.opacityShortcut,
    DEFAULT_CHAT_FEED_OPACITY_SHORTCUT
  );
  const feedGhostShortcut = normalizeShortcut(
    settings.chatFeedPopup?.ghostShortcut,
    DEFAULT_CHAT_FEED_GHOST_SHORTCUT
  );
  const pinFindShortcut = resolvePinFindShortcut(pinnedChat, feedShortcut);
  const pinnedWindow = usePinnedChatWindow({
    width: pinnedChat.width,
    height: pinnedChat.height,
    shortcut: pinShortcut
  });
  const togglePinnedChat = pinnedWindow.toggle;
  const findPinnedChat = pinnedWindow.find;
  const resizePinnedWindow = pinnedWindow.resize;

  const togglePinLock = useCallback(async () => {
    try {
      const res = await apiJson<{ settings: AppSettings }>('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({ pinnedChat: { locked: !pinnedChat.locked } })
      });
      setSettings(res.settings);
    } catch {
      // The server broadcasts lock state; ignore transient shortcut failures.
    }
  }, [pinnedChat.locked]);

  const toggleFeedLock = useCallback(async () => {
    try {
      const res = await apiJson<{ settings: AppSettings }>('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          chatFeedPopup: { locked: !settings.chatFeedPopup?.locked }
        })
      });
      setSettings(res.settings);
    } catch {
      // The server broadcasts lock state; ignore transient shortcut failures.
    }
  }, [settings.chatFeedPopup?.locked]);

  const cycleFeedOpacityShortcut = useCallback(async () => {
    try {
      const next = cycleFeedOpacity(settings.chatFeedPopup ?? DEFAULT_CHAT_FEED_POPUP);
      const res = await apiJson<{ settings: AppSettings }>('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          chatFeedPopup: {
            backgroundOpacity: next.backgroundOpacity,
            contentOpacity: next.contentOpacity
          }
        })
      });
      setSettings(res.settings);
    } catch {
      // The server broadcasts settings updates; ignore transient shortcut failures.
    }
  }, [settings.chatFeedPopup]);

  const toggleFeedGhostShortcut = useCallback(async () => {
    try {
      const res = await apiJson<{ settings: AppSettings }>('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          chatFeedPopup: { ghostMode: !settings.chatFeedPopup?.ghostMode }
        })
      });
      setSettings(res.settings);
    } catch {
      // The server broadcasts settings updates; ignore transient shortcut failures.
    }
  }, [settings.chatFeedPopup?.ghostMode]);

  useEffect(() => {
    const root = document.documentElement;
    const variables = hubThemeCssVariables(hubTheme);
    for (const [name, value] of Object.entries(variables)) {
      root.style.setProperty(name, value);
    }
    root.dataset.theme = hubTheme.preset;
    root.dataset.hub = sanitizeHubUi(settings.hubUi);
    root.style.colorScheme = isLightHubTheme(hubTheme) ? 'light' : 'dark';
  }, [hubTheme, settings.hubUi]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (settingsOpen || event.defaultPrevented || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      ) {
        return;
      }
      if (eventMatchesShortcut(event, pinShortcut)) {
        event.preventDefault();
        void togglePinnedChat();
        return;
      }
      if (eventMatchesShortcut(event, pinLockShortcut)) {
        event.preventDefault();
        void togglePinLock();
        return;
      }
      if (eventMatchesShortcut(event, feedLockShortcut)) {
        event.preventDefault();
        void toggleFeedLock();
        return;
      }
      if (eventMatchesShortcut(event, feedOpacityShortcut)) {
        event.preventDefault();
        void cycleFeedOpacityShortcut();
        return;
      }
      if (eventMatchesShortcut(event, feedGhostShortcut)) {
        event.preventDefault();
        void toggleFeedGhostShortcut();
        return;
      }
      if (eventMatchesShortcut(event, pinFindShortcut)) {
        event.preventDefault();
        void findPinnedChat();
      }
    }

    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [
    pinShortcut,
    pinLockShortcut,
    feedLockShortcut,
    feedOpacityShortcut,
    feedGhostShortcut,
    pinFindShortcut,
    togglePinnedChat,
    toggleFeedLock,
    cycleFeedOpacityShortcut,
    toggleFeedGhostShortcut,
    togglePinLock,
    findPinnedChat,
    settingsOpen
  ]);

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
                  parsed.authorId &&
                  m.authorId &&
                  m.authorId === parsed.authorId
                ) {
                  return false;
                }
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

  const handleAddChannel = useCallback(async (input: string, platformHint?: Platform) => {
    await apiJson('/api/channels', {
      method: 'POST',
      body: JSON.stringify({ input, platformHint })
    });
  }, []);

  const handleToggleEnabled = useCallback(async (ch: ChannelConfig) => {
    await apiJson(`/api/channels/${encodeURIComponent(ch.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled: !ch.enabled })
    });
  }, []);

  const handleToggleSelected = useCallback(async (ch: ChannelConfig) => {
    await apiJson(`/api/channels/${encodeURIComponent(ch.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ selected: !ch.selected })
    });
  }, []);

  const handleToggleOfflineConnect = useCallback(async (ch: ChannelConfig) => {
    await apiJson(`/api/channels/${encodeURIComponent(ch.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ connectWhenOffline: !ch.connectWhenOffline })
    });
  }, []);

  const handlePinVideo = useCallback(async (ch: ChannelConfig, videoId: string | null) => {
    await apiJson(`/api/channels/${encodeURIComponent(ch.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ pinnedVideoId: videoId })
    });
  }, []);

  const handleCheckNow = useCallback(async (channelId: string) => {
    await apiJson(`/api/channels/${encodeURIComponent(channelId)}/check`, {
      method: 'POST'
    });
  }, []);

  const handleRemove = useCallback(async (channelId: string) => {
    await apiJson(`/api/channels/${encodeURIComponent(channelId)}`, {
      method: 'DELETE'
    });
  }, []);

  const handleScanAll = useCallback(async () => {
    setScanningAll(true);
    try {
      await apiJson('/api/channels/scan', { method: 'POST' });
    } finally {
      setScanningAll(false);
    }
  }, []);

  const handleSelectAllLive = useCallback(async () => {
    await apiJson('/api/channels/select-live', { method: 'POST' });
  }, []);

  const handleSaveSettings = useCallback(async (patch: Partial<AppSettings>) => {
    if (patch.pinnedChat) {
      // Run synchronously inside the Save click so browsers treat the resize
      // as user-gesture initiated (required for Document PiP windows).
      resizePinnedWindow(patch.pinnedChat.width, patch.pinnedChat.height);
    }
    const res = await apiJson<{ settings: AppSettings }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch)
    });
    setSettings(res.settings);
  }, [resizePinnedWindow]);

  const handlePreviewPinnedChat = useCallback(async (draft: PinnedChatSettings | null) => {
    try {
      await apiJson('/api/pinned-preview', {
        method: 'POST',
        body: JSON.stringify({ pinnedChat: draft })
      });
    } catch {
      // Live preview is best effort. Save still persists the final values.
    }
  }, []);

  const handlePreviewChatFeed = useCallback(async (
    draft: ChatFeedPopupSettings | null,
    profileId?: string
  ) => {
    try {
      await apiJson('/api/chat-feed-preview', {
        method: 'POST',
        body: JSON.stringify({ chatFeedPopup: draft, profileId: profileId || undefined })
      });
    } catch {
      // Live preview is best effort. Save still persists the final values.
    }
  }, []);

  const handleOpenFeedProfile = useCallback((profileId: string) => {
    const tauri = (window as any).__TAURI_INTERNALS__;
    if (tauri && typeof tauri.invoke === 'function') {
      void tauri
        .invoke('open_chat_feed_profile', { profileId: profileId || null })
        .catch(() => {});
      return;
    }
    const query = profileId ? `?profile=${encodeURIComponent(profileId)}` : '';
    window.open(`/feed${query}`, '_blank', 'popup=yes,width=420,height=560');
  }, []);

  const handleApplyImportedSettings = useCallback((next: AppSettings) => {
    setSettings(next);
  }, []);

  const handleSaveOverlaySettings = useCallback(async (overlay: OverlaySettings) => {
    await handleSaveSettings({
      overlay
    });
  }, [handleSaveSettings]);

  const handleSendTestMessage = useCallback(async (
    platform: Platform,
    eventType: ChatMessage['eventType']
  ) => {
    await apiJson('/api/test-message', {
      method: 'POST',
      body: JSON.stringify({
        platform,
        eventType,
        author: TEST_AUTHORS[platform],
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
  }, []);

  const handleSendSampleBurst = useCallback(async () => {
    await apiJson('/api/test-burst', { method: 'POST' });
  }, []);

  const handleClearMessages = useCallback(async () => {
    await apiJson('/api/messages/clear', { method: 'POST' });
  }, []);

  const handleTogglePinnedChat = useCallback(() => {
    void togglePinnedChat();
  }, [togglePinnedChat]);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);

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
              onTogglePinnedChat={handleTogglePinnedChat}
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

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        channels={channels}
        onClose={closeSettings}
        onSave={handleSaveSettings}
        onPreviewPinnedChat={handlePreviewPinnedChat}
        onPreviewChatFeed={handlePreviewChatFeed}
        onOpenFeedProfile={handleOpenFeedProfile}
        onApplyImportedSettings={handleApplyImportedSettings}
      />
    </div>
  );
};
