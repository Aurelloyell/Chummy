import React, { useEffect, useRef, useState } from 'react';
import {
  CHAT_FEED_PRESETS,
  DEFAULT_CHAT_FEED_POPUP,
  DEFAULT_HUB_THEME,
  DEFAULT_PINNED_CHAT,
  HUB_THEME_PRESETS,
  MAX_CHAT_FEED_PROFILES,
  applyChatFeedPreset,
  sanitizeChatFeedMode,
  sanitizeChatFeedPopup,
  sanitizeChatFeedProfile,
  sanitizeChatFeedProfiles,
  sanitizeHubTheme,
  sanitizeHubUi,
  sanitizeKeywordList,
  sanitizePinnedChat
} from '../../shared/appearancePresets';
import {
  DEFAULT_CHAT_FEED_GHOST_SHORTCUT,
  DEFAULT_CHAT_FEED_LOCK_SHORTCUT,
  DEFAULT_CHAT_FEED_OPACITY_SHORTCUT,
  DEFAULT_CHAT_FEED_SHORTCUT,
  DEFAULT_PIN_FIND_SHORTCUT,
  DEFAULT_PIN_LOCK_SHORTCUT,
  DEFAULT_PIN_SHORTCUT,
  formatShortcut,
  normalizeShortcut,
  resolvePinFindShortcut,
  shortcutFromKeyboardEvent
} from '../../shared/shortcuts';
import {
  AppSettings,
  ChannelConfig,
  ChatFeedMode,
  ChatFeedPopupSettings,
  ChatFeedProfile,
  HubThemeConfig,
  HubThemePreset,
  HubUiMode,
  PinnedChatSettings
} from '../../shared/types';
import { DesignRangeInput } from './overlay/DesignRangeInput';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  channels?: ChannelConfig[];
  onClose: () => void;
  onSave: (patch: Partial<AppSettings>) => Promise<void>;
  onPreviewPinnedChat?: (preview: PinnedChatSettings | null) => void | Promise<void>;
  onPreviewChatFeed?: (
    preview: ChatFeedPopupSettings | null,
    profileId?: string
  ) => void | Promise<void>;
  onOpenFeedProfile?: (profileId: string) => void;
  onApplyImportedSettings?: (settings: AppSettings) => void;
}

function normalizeFeedPopup(popup: ChatFeedPopupSettings): ChatFeedPopupSettings {
  return sanitizeChatFeedPopup({
    ...popup,
    shortcut: normalizeShortcut(popup.shortcut, DEFAULT_CHAT_FEED_SHORTCUT),
    lockShortcut: normalizeShortcut(popup.lockShortcut, DEFAULT_CHAT_FEED_LOCK_SHORTCUT),
    opacityShortcut: normalizeShortcut(
      popup.opacityShortcut,
      DEFAULT_CHAT_FEED_OPACITY_SHORTCUT
    ),
    ghostShortcut: normalizeShortcut(popup.ghostShortcut, DEFAULT_CHAT_FEED_GHOST_SHORTCUT)
  });
}

type SettingsTab = 'general' | 'appearance' | 'pinned' | 'feed';

const THEME_COLOR_FIELDS: Array<{ key: keyof HubThemeConfig; label: string }> = [
  { key: 'canvas', label: 'Canvas background' },
  { key: 'surface', label: 'Surface' },
  { key: 'elevated', label: 'Elevated surface' },
  { key: 'hover', label: 'Hover surface' },
  { key: 'border', label: 'Border' },
  { key: 'borderStrong', label: 'Strong border' },
  { key: 'text', label: 'Primary text' },
  { key: 'muted', label: 'Secondary text' },
  { key: 'accent', label: 'Accent' },
  { key: 'accentHover', label: 'Accent hover' },
  { key: 'accentInk', label: 'Accent text' }
];

const THEME_PRESET_LABELS: Record<Exclude<HubThemePreset, 'custom'>, string> = {
  dark: 'Dark',
  light: 'Light',
  midnight: 'Midnight',
  forest: 'Forest',
  paper: 'Paper'
};

const ColorField: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => (
  <label className="settings-color-field">
    <span className="setting-desc">{label}</span>
    <span className="settings-color-line">
      <input
        type="color"
        className="color-input settings-color-swatch"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="settings-color-hex">{value.toUpperCase()}</span>
    </span>
  </label>
);

const SettingsModalInner: React.FC<SettingsModalProps> = ({
  open,
  settings,
  channels = [],
  onClose,
  onSave,
  onPreviewPinnedChat,
  onPreviewChatFeed,
  onOpenFeedProfile,
  onApplyImportedSettings
}) => {
  const [tab, setTab] = useState<SettingsTab>('general');
  const [autoDetectEnabled, setAutoDetectEnabled] = useState(settings.autoDetectEnabled);
  const [pollIntervalSeconds, setPollIntervalSeconds] = useState(settings.pollIntervalSeconds);
  const [autoSelectOnLive, setAutoSelectOnLive] = useState(settings.autoSelectOnLive);
  const [autoDeselectOnOffline, setAutoDeselectOnOffline] = useState(settings.autoDeselectOnOffline);
  const [maxBufferMessages, setMaxBufferMessages] = useState(settings.maxBufferMessages);
  const [hubTheme, setHubTheme] = useState<HubThemeConfig>(() => sanitizeHubTheme(settings.hubTheme));
  const [hubUi, setHubUi] = useState<HubUiMode>(() => sanitizeHubUi(settings.hubUi));
  const [pinnedChat, setPinnedChat] = useState<PinnedChatSettings>(() =>
    sanitizePinnedChat(settings.pinnedChat)
  );
  const [chatFeedPopup, setChatFeedPopup] = useState<ChatFeedPopupSettings>(() =>
    sanitizeChatFeedPopup(settings.chatFeedPopup)
  );
  const [chatFeedMode, setChatFeedMode] = useState<ChatFeedMode>(() =>
    sanitizeChatFeedMode(settings.chatFeedMode)
  );
  const [chatFeedProfiles, setChatFeedProfiles] = useState<ChatFeedProfile[]>(() =>
    sanitizeChatFeedProfiles(settings.chatFeedProfiles)
  );
  const [editingProfileId, setEditingProfileId] = useState('');
  const [keywordsInput, setKeywordsInput] = useState(() =>
    sanitizeChatFeedPopup(settings.chatFeedPopup).keywords.join('\n')
  );
  const [appearanceStatus, setAppearanceStatus] = useState('');
  const [appearanceError, setAppearanceError] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const defaultFeedDraftRef = useRef<ChatFeedPopupSettings>(
    sanitizeChatFeedPopup(settings.chatFeedPopup)
  );
  const [recordingTarget, setRecordingTarget] = useState<
    | 'toggle'
    | 'lock'
    | 'find'
    | 'feed'
    | 'feed-lock'
    | 'feed-opacity'
    | 'feed-ghost'
    | null
  >(null);
  const [saving, setSaving] = useState(false);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setAutoDetectEnabled(settings.autoDetectEnabled);
      setPollIntervalSeconds(settings.pollIntervalSeconds);
      setAutoSelectOnLive(settings.autoSelectOnLive);
      setAutoDeselectOnOffline(settings.autoDeselectOnOffline);
      setMaxBufferMessages(settings.maxBufferMessages);
      setHubTheme(sanitizeHubTheme(settings.hubTheme));
      setHubUi(sanitizeHubUi(settings.hubUi));
      setPinnedChat(sanitizePinnedChat(settings.pinnedChat));
      const initialFeed = sanitizeChatFeedPopup(settings.chatFeedPopup);
      setChatFeedPopup(initialFeed);
      defaultFeedDraftRef.current = initialFeed;
      setChatFeedMode(sanitizeChatFeedMode(settings.chatFeedMode));
      setChatFeedProfiles(sanitizeChatFeedProfiles(settings.chatFeedProfiles));
      setEditingProfileId('');
      setKeywordsInput(initialFeed.keywords.join('\n'));
      setAppearanceStatus('');
      setAppearanceError('');
      setRecordingTarget(null);
    }
    wasOpenRef.current = open;
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !recordingTarget) {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, recordingTarget]);

  useEffect(() => {
    if (!open || !recordingTarget) return;
    function captureShortcut(e: KeyboardEvent) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setRecordingTarget(null);
        return;
      }
      const next = shortcutFromKeyboardEvent(e);
      if (!next) return;
      if (recordingTarget === 'feed') {
        setChatFeedPopup((prev) => ({ ...prev, shortcut: next }));
      } else if (recordingTarget === 'feed-lock') {
        setChatFeedPopup((prev) => ({ ...prev, lockShortcut: next }));
      } else if (recordingTarget === 'feed-opacity') {
        setChatFeedPopup((prev) => ({ ...prev, opacityShortcut: next }));
      } else if (recordingTarget === 'feed-ghost') {
        setChatFeedPopup((prev) => ({ ...prev, ghostShortcut: next }));
      } else {
        setPinnedChat((prev) =>
          recordingTarget === 'lock'
            ? { ...prev, lockShortcut: next }
            : recordingTarget === 'find'
              ? { ...prev, findShortcut: next, findUsesFeedShortcut: false }
              : { ...prev, shortcut: next }
        );
      }
      setRecordingTarget(null);
    }
    window.addEventListener('keydown', captureShortcut, true);
    return () => window.removeEventListener('keydown', captureShortcut, true);
  }, [open, recordingTarget]);

  useEffect(() => {
    if (!open || tab !== 'pinned' || !onPreviewPinnedChat) return;
    const timer = window.setTimeout(() => {
      void onPreviewPinnedChat(
        sanitizePinnedChat({
          ...pinnedChat,
          shortcut: normalizeShortcut(pinnedChat.shortcut),
          lockShortcut: normalizeShortcut(
            pinnedChat.lockShortcut,
            DEFAULT_PIN_LOCK_SHORTCUT
          ),
          findShortcut: normalizeShortcut(
            pinnedChat.findShortcut,
            DEFAULT_PIN_FIND_SHORTCUT
          )
        })
      );
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, tab, pinnedChat, onPreviewPinnedChat]);

  useEffect(() => {
    if (!open || tab !== 'pinned' || !onPreviewPinnedChat) return;
    return () => {
      void onPreviewPinnedChat(null);
    };
  }, [open, tab, onPreviewPinnedChat]);

  useEffect(() => {
    if (!open || tab !== 'feed' || !onPreviewChatFeed) return;
    const profileId = editingProfileId || undefined;
    const timer = window.setTimeout(() => {
      void onPreviewChatFeed(normalizeFeedPopup(chatFeedPopup), profileId);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, tab, chatFeedPopup, editingProfileId, onPreviewChatFeed]);

  useEffect(() => {
    if (!open || tab !== 'feed' || !onPreviewChatFeed) return;
    const profileId = editingProfileId || undefined;
    return () => {
      void onPreviewChatFeed(null, profileId);
    };
  }, [open, tab, editingProfileId, onPreviewChatFeed]);

  useEffect(() => {
    if (editingProfileId === '') {
      defaultFeedDraftRef.current = chatFeedPopup;
    }
  }, [chatFeedPopup, editingProfileId]);

  if (!open) return null;

  function applyPreset(preset: Exclude<HubThemePreset, 'custom'>) {
    setHubTheme({ ...HUB_THEME_PRESETS[preset] });
  }

  function updateThemeColor(key: keyof HubThemeConfig, value: string) {
    setHubTheme((prev) => ({ ...prev, preset: 'custom', [key]: value }));
  }

  function updatePinned<K extends keyof PinnedChatSettings>(
    key: K,
    value: PinnedChatSettings[K]
  ) {
    setPinnedChat((prev) => ({ ...prev, [key]: value }));
  }

  function updateChatFeed<K extends keyof ChatFeedPopupSettings>(
    key: K,
    value: ChatFeedPopupSettings[K]
  ) {
    setChatFeedPopup((prev) => ({ ...prev, [key]: value }));
  }

  function updateKeywords(value: string) {
    setKeywordsInput(value);
    setChatFeedPopup((prev) => ({ ...prev, keywords: sanitizeKeywordList(value) }));
  }

  function profilesWithCurrentDraft(): ChatFeedProfile[] {
    if (!editingProfileId) return chatFeedProfiles;
    const draft = normalizeFeedPopup(chatFeedPopup);
    return chatFeedProfiles.map((profile) =>
      profile.id === editingProfileId ? { ...profile, settings: draft } : profile
    );
  }

  function selectEditingTarget(nextId: string) {
    if (nextId === editingProfileId) return;
    if (editingProfileId === '') {
      defaultFeedDraftRef.current = normalizeFeedPopup(chatFeedPopup);
    }
    const nextProfiles = profilesWithCurrentDraft();
    if (editingProfileId !== '') setChatFeedProfiles(nextProfiles);
    setEditingProfileId(nextId);
    const target = nextId ? nextProfiles.find((profile) => profile.id === nextId) : null;
    const nextFeed = target
      ? sanitizeChatFeedPopup(target.settings)
      : sanitizeChatFeedPopup(defaultFeedDraftRef.current);
    setChatFeedPopup(nextFeed);
    setKeywordsInput(nextFeed.keywords.join('\n'));
  }

  function createProfileFromDraft() {
    if (chatFeedProfiles.length >= MAX_CHAT_FEED_PROFILES) return;
    if (editingProfileId === '') {
      defaultFeedDraftRef.current = normalizeFeedPopup(chatFeedPopup);
    }
    const base = profilesWithCurrentDraft();
    const used = new Set(base.map((profile) => profile.id));
    let id = '';
    let attempt = 0;
    do {
      attempt += 1;
      id = `feed-${Date.now().toString(36)}${attempt > 1 ? `-${attempt}` : ''}`.slice(0, 48);
    } while (used.has(id));
    const profile = sanitizeChatFeedProfile(
      {
        id,
        name: `Feed ${base.length + 1}`,
        mode: chatFeedMode,
        channels: channels.filter((channel) => channel.selected).map((channel) => channel.id),
        settings: normalizeFeedPopup(chatFeedPopup)
      },
      base.length
    );
    if (!profile) return;
    const nextProfiles = sanitizeChatFeedProfiles([...base, profile]);
    setChatFeedProfiles(nextProfiles);
    setEditingProfileId(profile.id);
    const nextFeed = sanitizeChatFeedPopup(profile.settings);
    setChatFeedPopup(nextFeed);
    setKeywordsInput(nextFeed.keywords.join('\n'));
  }

  function updateProfile(
    profileId: string,
    patch: Partial<Pick<ChatFeedProfile, 'name' | 'mode' | 'channels'>>
  ) {
    setChatFeedProfiles((prev) =>
      prev.map((profile) => {
        if (profile.id !== profileId) return profile;
        return {
          ...profile,
          ...(typeof patch.name === 'string'
            ? { name: patch.name.slice(0, 48) }
            : {}),
          ...(patch.mode !== undefined ? { mode: patch.mode } : {}),
          ...(patch.channels !== undefined ? { channels: patch.channels } : {})
        };
      })
    );
  }

  function toggleProfileChannel(profileId: string, channelId: string) {
    setChatFeedProfiles((prev) =>
      prev.map((profile) => {
        if (profile.id !== profileId) return profile;
        const channelsNext = profile.channels.includes(channelId)
          ? profile.channels.filter((id) => id !== channelId)
          : [...profile.channels, channelId];
        return { ...profile, channels: channelsNext };
      })
    );
  }

  function deleteProfile(profileId: string) {
    const nextProfiles = chatFeedProfiles.filter((profile) => profile.id !== profileId);
    setChatFeedProfiles(nextProfiles);
    if (editingProfileId === profileId) {
      setEditingProfileId('');
      const nextFeed = sanitizeChatFeedPopup(defaultFeedDraftRef.current);
      setChatFeedPopup(nextFeed);
      setKeywordsInput(nextFeed.keywords.join('\n'));
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const normalizedDefault =
        editingProfileId === ''
          ? normalizeFeedPopup(chatFeedPopup)
          : normalizeFeedPopup(defaultFeedDraftRef.current);
      const normalizedProfiles = sanitizeChatFeedProfiles(
        profilesWithCurrentDraft().map((profile) => ({
          ...profile,
          settings: normalizeFeedPopup(profile.settings)
        }))
      );
      await onSave({
        autoDetectEnabled,
        pollIntervalSeconds,
        autoSelectOnLive,
        autoDeselectOnOffline,
        maxBufferMessages,
        hubTheme: sanitizeHubTheme(hubTheme),
        hubUi: sanitizeHubUi(hubUi),
        pinnedChat: sanitizePinnedChat({
          ...pinnedChat,
          shortcut: normalizeShortcut(pinnedChat.shortcut),
          lockShortcut: normalizeShortcut(
            pinnedChat.lockShortcut,
            DEFAULT_PIN_LOCK_SHORTCUT
          ),
          findShortcut: normalizeShortcut(
            pinnedChat.findShortcut,
            DEFAULT_PIN_FIND_SHORTCUT
          )
        }),
        chatFeedPopup: normalizedDefault,
        chatFeedMode: sanitizeChatFeedMode(chatFeedMode),
        chatFeedProfiles: normalizedProfiles
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleExportAppearance() {
    setAppearanceStatus('');
    setAppearanceError('');
    try {
      const response = await fetch('/api/appearance/export');
      if (!response.ok) throw new Error('Could not export appearance preset.');
      const text = await response.text();
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'chummy-appearance.json';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setAppearanceStatus('Exported chummy-appearance.json.');
    } catch (err) {
      setAppearanceError(err instanceof Error ? err.message : 'Could not export appearance preset.');
    }
  }

  async function handleImportAppearance(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    setAppearanceStatus('');
    setAppearanceError('');
    try {
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('Appearance file is not valid JSON.');
      }
      const response = await fetch('/api/appearance/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed)
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Could not import appearance preset.');
      }
      const nextSettings = data.settings as AppSettings;
      onApplyImportedSettings?.(nextSettings);
      setPinnedChat(sanitizePinnedChat(nextSettings.pinnedChat));
      const nextFeed = sanitizeChatFeedPopup(nextSettings.chatFeedPopup);
      defaultFeedDraftRef.current = nextFeed;
      if (editingProfileId === '') {
        setChatFeedPopup(nextFeed);
        setKeywordsInput(nextFeed.keywords.join('\n'));
      }
      setAppearanceStatus('Appearance preset imported into default feed and pinned chat.');
    } catch (err) {
      setAppearanceError(err instanceof Error ? err.message : 'Could not import appearance preset.');
    }
  }

  const shortcutDisplay = formatShortcut(pinnedChat.shortcut);
  const lockShortcutDisplay = formatShortcut(
    pinnedChat.lockShortcut,
    DEFAULT_PIN_LOCK_SHORTCUT
  );
  const feedShortcutDisplay = formatShortcut(
    chatFeedPopup.shortcut,
    DEFAULT_CHAT_FEED_SHORTCUT
  );
  const feedLockShortcutDisplay = formatShortcut(
    chatFeedPopup.lockShortcut,
    DEFAULT_CHAT_FEED_LOCK_SHORTCUT
  );
  const feedOpacityShortcutDisplay = formatShortcut(
    chatFeedPopup.opacityShortcut,
    DEFAULT_CHAT_FEED_OPACITY_SHORTCUT
  );
  const feedGhostShortcutDisplay = formatShortcut(
    chatFeedPopup.ghostShortcut,
    DEFAULT_CHAT_FEED_GHOST_SHORTCUT
  );
  const pinFindShortcutDisplay = formatShortcut(
    resolvePinFindShortcut(pinnedChat, chatFeedPopup.shortcut),
    DEFAULT_PIN_FIND_SHORTCUT
  );

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="modal-panel modal-panel-wide" onSubmit={handleSave}>
        <div className="modal-header">
          <h2 id="settings-modal-title">Chummy Settings</h2>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="settings-tabs" role="tablist" aria-label="Settings sections">
          {(
            [
              ['general', 'General'],
              ['appearance', 'Hub theme'],
              ['pinned', 'Pinned chat'],
              ['feed', 'Chat feed']
            ] as Array<[SettingsTab, string]>
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              className="settings-tab"
              onClick={() => setTab(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'general' && (
          <div className="settings-section">
            <label className="setting-row">
              <div>
                <div>Auto-detect live channels</div>
                <div className="setting-desc">
                  Periodically check enabled YouTube and Twitch channels for live broadcasts.
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoDetectEnabled}
                onChange={(e) => setAutoDetectEnabled(e.target.checked)}
              />
            </label>

            <label className="setting-row">
              <div>
                <div>Auto-select channel when it goes live</div>
                <div className="setting-desc">
                  Automatically include a channel in combined chat and OBS overlay on live start.
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoSelectOnLive}
                onChange={(e) => setAutoSelectOnLive(e.target.checked)}
              />
            </label>

            <label className="setting-row">
              <div>
                <div>Auto-deselect when stream goes offline</div>
                <div className="setting-desc">
                  Keep disabled to preserve manual selection of offline channels.
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoDeselectOnOffline}
                onChange={(e) => setAutoDeselectOnOffline(e.target.checked)}
              />
            </label>

            <label className="setting-row">
              <div>
                <div>Live check interval (seconds)</div>
                <div className="setting-desc">10 to 300 seconds between automatic scans.</div>
              </div>
              <input
                className="input"
                style={{ width: '90px' }}
                type="number"
                min={10}
                max={300}
                value={pollIntervalSeconds}
                onChange={(e) => setPollIntervalSeconds(Number(e.target.value) || 20)}
              />
            </label>

            <label className="setting-row" style={{ borderBottom: 0 }}>
              <div>
                <div>Chat message buffer</div>
                <div className="setting-desc">50 to 1000 recent messages kept in memory.</div>
              </div>
              <input
                className="input"
                style={{ width: '90px' }}
                type="number"
                min={50}
                max={1000}
                value={maxBufferMessages}
                onChange={(e) => setMaxBufferMessages(Number(e.target.value) || 300)}
              />
            </label>
          </div>
        )}

        {tab === 'appearance' && (
          <div className="settings-section">
            <div>
              <h3 className="settings-section-title">Interface style</h3>
              <p className="setting-desc">
                Choom is the polished streaming workspace with layered surfaces and calmer
                spacing. Chum keeps the original compact layout.
              </p>
            </div>
            <div className="hub-ui-choice" role="radiogroup" aria-label="Hub interface style">
              <button
                type="button"
                role="radio"
                aria-checked={hubUi === 'choom'}
                className={`hub-ui-option ${hubUi === 'choom' ? 'is-active' : ''}`}
                onClick={() => setHubUi('choom')}
              >
                <span className="hub-ui-preview hub-ui-preview-choom" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="hub-ui-copy">
                  <strong>Choom</strong>
                  <span>Polished workspace — recommended</span>
                </span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={hubUi === 'chum'}
                className={`hub-ui-option ${hubUi === 'chum' ? 'is-active' : ''}`}
                onClick={() => setHubUi('chum')}
              >
                <span className="hub-ui-preview hub-ui-preview-chum" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="hub-ui-copy">
                  <strong>Chum</strong>
                  <span>Legacy compact layout</span>
                </span>
              </button>
            </div>
          </div>
        )}

        {tab === 'appearance' && (
          <div className="settings-section">
            <div>
              <h3 className="settings-section-title">Preset</h3>
              <p className="setting-desc">
                Presets recolor every Chummy surface. Pick a preset, then fine-tune any color to
                create an endless custom theme.
              </p>
            </div>

            <div className="theme-preset-grid">
              {(Object.keys(THEME_PRESET_LABELS) as Array<Exclude<HubThemePreset, 'custom'>>).map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`theme-preset-card ${hubTheme.preset === preset ? 'is-active' : ''}`}
                    onClick={() => applyPreset(preset)}
                    aria-pressed={hubTheme.preset === preset}
                  >
                    <span
                      className="theme-preset-preview"
                      style={{
                        background: HUB_THEME_PRESETS[preset].canvas,
                        borderColor: HUB_THEME_PRESETS[preset].border
                      }}
                    >
                      <span
                        style={{ background: HUB_THEME_PRESETS[preset].surface }}
                      />
                      <span
                        style={{ background: HUB_THEME_PRESETS[preset].accent }}
                      />
                    </span>
                    <span>{THEME_PRESET_LABELS[preset]}</span>
                  </button>
                )
              )}
              <button
                type="button"
                className={`theme-preset-card ${hubTheme.preset === 'custom' ? 'is-active' : ''}`}
                onClick={() => setHubTheme((prev) => ({ ...prev, preset: 'custom' }))}
                aria-pressed={hubTheme.preset === 'custom'}
              >
                <span className="theme-preset-preview theme-preset-custom">
                  <span style={{ background: '#f472b6' }} />
                  <span style={{ background: '#38bdf8' }} />
                </span>
                <span>Custom</span>
              </button>
            </div>

            <div className="settings-color-grid">
              {THEME_COLOR_FIELDS.map(({ key, label }) => (
                <ColorField
                  key={key}
                  label={label}
                  value={String(hubTheme[key])}
                  onChange={(value) => updateThemeColor(key, value)}
                />
              ))}
            </div>

            <div className="settings-inline-actions">
              <button
                type="button"
                className="btn"
                onClick={() => setHubTheme({ ...DEFAULT_HUB_THEME })}
              >
                Reset to default dark
              </button>
            </div>
          </div>
        )}

        {tab === 'pinned' && (
          <div className="settings-section">
            <div>
              <h3 className="settings-section-title">Always-on-top chat</h3>
              <p className="setting-desc">
                The pinned chat floats above other apps using Document Picture-in-Picture when
                available. Toggle it from the chat toolbar or with your shortcut.
              </p>
            </div>

            <label className="setting-row">
              <div>
                <div>Compact seamless rows</div>
                <div className="setting-desc">
                  Removes the message card backgrounds and tightens spacing for an overlay-style
                  feed. The pinned window itself is always frameless now.
                </div>
              </div>
              <input
                type="checkbox"
                checked={pinnedChat.seamless}
                onChange={(e) => updatePinned('seamless', e.target.checked)}
              />
            </label>

            <label className="setting-row">
              <div>
                <div>Lock position and size</div>
                <div className="setting-desc">
                  Freezes the pinned window where it is. Dragging and corner resize handles are
                  disabled until you unlock it with the lock shortcut, the LOCKED button in the
                  hover bar, or this setting.
                </div>
              </div>
              <input
                type="checkbox"
                checked={pinnedChat.locked}
                onChange={(e) => updatePinned('locked', e.target.checked)}
              />
            </label>

            <div className="settings-shortcut-row">
              <div>
                <div>Toggle shortcut</div>
                <div className="setting-desc">
                  Click record, then press the keys you want. Works while Chummy or the pinned
                  chat window is focused; browsers cannot capture shortcuts from other apps.
                </div>
              </div>
              <div className="settings-shortcut-actions">
                <button
                  type="button"
                  className={`shortcut-recorder ${recordingTarget === 'toggle' ? 'is-recording' : ''}`}
                  onClick={() =>
                    setRecordingTarget((prev) => (prev === 'toggle' ? null : 'toggle'))
                  }
                  aria-pressed={recordingTarget === 'toggle'}
                >
                  {recordingTarget === 'toggle' ? 'Press keys...' : shortcutDisplay}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setPinnedChat((prev) => ({ ...prev, shortcut: DEFAULT_PIN_SHORTCUT }))
                  }
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="settings-shortcut-row">
              <div>
                <div>Lock / unlock shortcut</div>
                <div className="setting-desc">
                  Toggles the mouse lock for the pinned window. Default is{' '}
                  {formatShortcut(DEFAULT_PIN_LOCK_SHORTCUT)}. Tauri desktop captures it globally;
                  browser mode works while the dashboard or pinned chat is focused.
                </div>
              </div>
              <div className="settings-shortcut-actions">
                <button
                  type="button"
                  className={`shortcut-recorder ${recordingTarget === 'lock' ? 'is-recording' : ''}`}
                  onClick={() =>
                    setRecordingTarget((prev) => (prev === 'lock' ? null : 'lock'))
                  }
                  aria-pressed={recordingTarget === 'lock'}
                >
                  {recordingTarget === 'lock' ? 'Press keys...' : lockShortcutDisplay}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setPinnedChat((prev) => ({
                      ...prev,
                      lockShortcut: DEFAULT_PIN_LOCK_SHORTCUT
                    }))
                  }
                >
                  Reset
                </button>
              </div>
            </div>

            <label className="setting-row">
              <div>
                <div>Use Chat feed find shortcut</div>
                <div className="setting-desc">
                  Reuses the Chat feed tab&apos;s Find / summon shortcut so one key press
                  locates both the pinned chat and the chat feed monitor. Clear this to give
                  pinned chat its own shortcut.
                </div>
              </div>
              <input
                type="checkbox"
                checked={pinnedChat.findUsesFeedShortcut}
                onChange={(e) => {
                  updatePinned('findUsesFeedShortcut', e.target.checked);
                  if (e.target.checked) setRecordingTarget(null);
                }}
              />
            </label>

            <div className="settings-shortcut-row">
              <div>
                <div>Find / highlight pinned chat shortcut</div>
                <div className="setting-desc">
                  Brings the pinned chat forward and briefly highlights it, even when its
                  background and chat content opacity are 0%. Default is{' '}
                  {formatShortcut(DEFAULT_PIN_FIND_SHORTCUT)}. Tauri desktop captures it
                  globally; browser mode works while the dashboard or pinned chat is focused.
                </div>
              </div>
              <div className="settings-shortcut-actions">
                <button
                  type="button"
                  className={`shortcut-recorder ${
                    recordingTarget === 'find' ? 'is-recording' : ''
                  }`}
                  disabled={pinnedChat.findUsesFeedShortcut}
                  onClick={() =>
                    setRecordingTarget((prev) => (prev === 'find' ? null : 'find'))
                  }
                  aria-pressed={recordingTarget === 'find'}
                >
                  {pinnedChat.findUsesFeedShortcut
                    ? `Chat feed: ${pinFindShortcutDisplay}`
                    : recordingTarget === 'find'
                      ? 'Press keys...'
                      : pinFindShortcutDisplay}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={pinnedChat.findUsesFeedShortcut}
                  onClick={() =>
                    setPinnedChat((prev) => ({
                      ...prev,
                      findShortcut: DEFAULT_PIN_FIND_SHORTCUT
                    }))
                  }
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="settings-pair-grid">
              <label className="settings-field">
                <span className="setting-desc">Window width (px)</span>
                <input
                  className="input"
                  type="number"
                  min={240}
                  max={1600}
                  value={pinnedChat.width}
                  onChange={(e) => updatePinned('width', Number(e.target.value) || 420)}
                />
              </label>
              <label className="settings-field">
                <span className="setting-desc">Window height (px)</span>
                <input
                  className="input"
                  type="number"
                  min={240}
                  max={10000}
                  value={pinnedChat.height}
                  onChange={(e) => updatePinned('height', Number(e.target.value) || 520)}
                />
              </label>
              <label className="settings-field">
                <span className="setting-desc">Chat font size (px)</span>
                <input
                  className="input"
                  type="number"
                  min={10}
                  max={28}
                  value={pinnedChat.fontSize}
                  onChange={(e) => updatePinned('fontSize', Number(e.target.value) || 14)}
                />
              </label>
            </div>

            <div className="settings-color-grid">
              <ColorField
                label="Window background"
                value={pinnedChat.backgroundColor}
                onChange={(value) => updatePinned('backgroundColor', value)}
              />
              <ColorField
                label="Chat area"
                value={pinnedChat.chatColor}
                onChange={(value) => updatePinned('chatColor', value)}
              />
              <ColorField
                label="Text color"
                value={pinnedChat.textColor}
                onChange={(value) => updatePinned('textColor', value)}
              />
              <ColorField
                label="Accent color"
                value={pinnedChat.accentColor}
                onChange={(value) => updatePinned('accentColor', value)}
              />
              <ColorField
                label="Window border"
                value={pinnedChat.borderColor}
                onChange={(value) => updatePinned('borderColor', value)}
              />
            </div>

            <label className="range-row">
              <span>Window background opacity: {Math.round(pinnedChat.backgroundOpacity * 100)}%</span>
              <DesignRangeInput
                min={0}
                max={100}
                value={Math.round(pinnedChat.backgroundOpacity * 100)}
                aria-label="Window background opacity"
                onChange={(e) =>
                  updatePinned('backgroundOpacity', Number(e.target.value) / 100)
                }
              />
            </label>

            <label className="range-row">
              <span>Chat area opacity: {Math.round(pinnedChat.chatOpacity * 100)}%</span>
              <DesignRangeInput
                min={0}
                max={100}
                value={Math.round(pinnedChat.chatOpacity * 100)}
                aria-label="Chat area opacity"
                onChange={(e) => updatePinned('chatOpacity', Number(e.target.value) / 100)}
              />
            </label>

            <label className="range-row">
              <span>Chat content opacity: {Math.round(pinnedChat.chatContentOpacity * 100)}%</span>
              <DesignRangeInput
                min={0}
                max={100}
                value={Math.round(pinnedChat.chatContentOpacity * 100)}
                aria-label="Chat content opacity"
                onChange={(e) => updatePinned('chatContentOpacity', Number(e.target.value) / 100)}
              />
            </label>

            <label className="range-row">
              <span>Window border thickness: {pinnedChat.borderWidth}px</span>
              <DesignRangeInput
                min={0}
                max={12}
                step={1}
                value={pinnedChat.borderWidth}
                aria-label="Window border thickness"
                onChange={(e) => updatePinned('borderWidth', Number(e.target.value))}
              />
            </label>

            <label className="range-row">
              <span>Window border opacity: {Math.round(pinnedChat.borderOpacity * 100)}%</span>
              <DesignRangeInput
                min={0}
                max={100}
                value={Math.round(pinnedChat.borderOpacity * 100)}
                aria-label="Window border opacity"
                onChange={(e) =>
                  updatePinned('borderOpacity', Number(e.target.value) / 100)
                }
              />
            </label>

            <label className="range-row">
              <span>Window corner radius: {pinnedChat.cornerRadius}px</span>
              <DesignRangeInput
                min={0}
                max={32}
                step={1}
                value={pinnedChat.cornerRadius}
                aria-label="Window corner radius"
                onChange={(e) => updatePinned('cornerRadius', Number(e.target.value))}
              />
            </label>

            <p className="setting-desc">
              Window background opacity controls the outer layer behind the chat; chat area
              opacity tints the chat panel itself. Chat content opacity fades the whole chat
              (messages and panel) together, keeping the outer window layer separate. Border
              thickness and corner radius shape the outer frame without blocking chat
              interaction.
            </p>

            <div className="settings-inline-actions">
              <button
                type="button"
                className="btn"
                onClick={() => setPinnedChat({ ...DEFAULT_PINNED_CHAT })}
              >
                Reset pinned chat
              </button>
            </div>
          </div>
        )}

        {tab === 'feed' && (
          <div className="settings-section">
            <div>
              <h3 className="settings-section-title">Floating chat feed monitor</h3>
              <p className="setting-desc">
                A frameless, resizable popup that mirrors the combined chat feed for monitoring
                streams. Open it from the desktop controller, visit <code>/feed</code> in a
                browser, or press its shortcut to summon and locate it. It follows the same
                YouTube and Twitch channel selection as the main chat.
              </p>
            </div>

            <div>
              <h4 className="settings-subhead">Feed windows &amp; profiles</h4>
              <div className="settings-pair-grid">
                <label className="settings-field">
                  <span className="setting-desc">Default feed source</span>
                  <select
                    className="input"
                    value={chatFeedMode}
                    onChange={(e) =>
                      setChatFeedMode(sanitizeChatFeedMode(e.target.value))
                    }
                  >
                    <option value="selected">Selected channels</option>
                    <option value="all">All enabled channels</option>
                    <option value="live">Live channels only</option>
                  </select>
                </label>
                <label className="settings-field">
                  <span className="setting-desc">Style editor target</span>
                  <select
                    className="input"
                    value={editingProfileId}
                    onChange={(e) => selectEditingTarget(e.target.value)}
                  >
                    <option value="">Default chat feed</option>
                    {chatFeedProfiles.map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.name || profile.id}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="setting-desc">
                Every control below edits the selected target. Save named profiles to keep
                separate sizes, filters, styles and channel lists, then open them side by side.
                Each profile opens at <code>/feed?profile=&lt;id&gt;</code>. Profiles with no
                channels checked follow the feed source mode across all enabled channels.
              </p>
              <div className="settings-inline-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={createProfileFromDraft}
                  disabled={chatFeedProfiles.length >= MAX_CHAT_FEED_PROFILES}
                >
                  Save current as new profile
                </button>
                {onOpenFeedProfile && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onOpenFeedProfile(editingProfileId)}
                  >
                    Open {editingProfileId ? 'profile' : 'default'} feed
                  </button>
                )}
              </div>
              {chatFeedProfiles.length > 0 && (
                <div className="feed-profile-list">
                  {chatFeedProfiles.map((profile) => (
                    <div
                      key={profile.id}
                      className={`feed-profile-card${
                        editingProfileId === profile.id ? ' is-active' : ''
                      }`}
                    >
                      <div className="feed-profile-head">
                        <label className="settings-field">
                          <span className="setting-desc">Profile name</span>
                          <input
                            className="input"
                            value={profile.name}
                            maxLength={48}
                            onChange={(e) =>
                              updateProfile(profile.id, { name: e.target.value })
                            }
                          />
                        </label>
                        <label className="settings-field">
                          <span className="setting-desc">Feed source</span>
                          <select
                            className="input"
                            value={profile.mode}
                            onChange={(e) =>
                              updateProfile(profile.id, {
                                mode: sanitizeChatFeedMode(e.target.value)
                              })
                            }
                          >
                            <option value="selected">Selected channels</option>
                            <option value="all">All enabled channels</option>
                            <option value="live">Live channels only</option>
                          </select>
                        </label>
                      </div>
                      <div>
                        <span className="setting-desc">
                          Channels (leave all unchecked for all channels)
                        </span>
                        <div className="feed-profile-channels">
                          {channels.length === 0 ? (
                            <span className="setting-desc">No channels added yet.</span>
                          ) : (
                            channels.map((channel) => (
                              <label key={channel.id}>
                                <input
                                  type="checkbox"
                                  checked={profile.channels.includes(channel.id)}
                                  onChange={() =>
                                    toggleProfileChannel(profile.id, channel.id)
                                  }
                                />
                                <span>
                                  {channel.platform === 'youtube' ? 'YouTube' : 'Twitch'} ·{' '}
                                  {channel.displayName}
                                </span>
                              </label>
                            ))
                          )}
                        </div>
                      </div>
                      <div className="settings-inline-actions">
                        <button
                          type="button"
                          className="btn"
                          onClick={() => selectEditingTarget(profile.id)}
                          disabled={editingProfileId === profile.id}
                        >
                          {editingProfileId === profile.id ? 'Editing style' : 'Edit style'}
                        </button>
                        {onOpenFeedProfile && (
                          <button
                            type="button"
                            className="btn"
                            onClick={() => onOpenFeedProfile(profile.id)}
                          >
                            Open feed
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn"
                          onClick={() => deleteProfile(profile.id)}
                        >
                          Delete
                        </button>
                        <code className="feed-profile-id">{profile.id}</code>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="settings-subhead">Style presets</div>
              <div className="theme-preset-grid" role="group" aria-label="Chat feed style presets">
                {CHAT_FEED_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="theme-preset-card"
                    title={preset.description}
                    onClick={() =>
                      setChatFeedPopup((prev) => applyChatFeedPreset(prev, preset))
                    }
                  >
                    <span
                      className="theme-preset-preview"
                      aria-hidden="true"
                      style={{
                        background: `linear-gradient(135deg, ${
                          preset.settings.backgroundColor ?? '#0b0f14'
                        }, ${preset.settings.accentColor ?? '#f59e0b'})`
                      }}
                    />
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
              <p className="setting-desc">
                Presets change the look only; window size, shortcut and always-on-top stay as
                you set them below. Every control still updates open feed popups live before
                you save.
              </p>
            </div>

            <div>
              <h4 className="settings-subhead">Keywords, mentions &amp; filters</h4>
              <label className="settings-field">
                <span className="setting-desc">
                  Highlight keywords and usernames (one per line or comma-separated, max 40)
                </span>
                <textarea
                  className="input css-textarea feed-keyword-input"
                  rows={3}
                  value={keywordsInput}
                  placeholder={'@username\nkeyword or phrase'}
                  onChange={(e) => updateKeywords(e.target.value)}
                />
              </label>
              <label className="setting-row">
                <div>
                  <div>Only show messages matching keywords</div>
                  <div className="setting-desc">
                    Filters the feed to messages from listed authors, @mentions, or text that
                    contains a keyword. Leave off to highlight matches without hiding chat.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={chatFeedPopup.keywordFilterEnabled}
                  onChange={(e) => updateChatFeed('keywordFilterEnabled', e.target.checked)}
                />
              </label>
              <label className="setting-row">
                <div>
                  <div>Mentions only</div>
                  <div className="setting-desc">
                    Shows only messages that @mention one of your keywords or contain an
                    @mention when the keyword list is empty.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={chatFeedPopup.mentionsOnly}
                  onChange={(e) => updateChatFeed('mentionsOnly', e.target.checked)}
                />
              </label>
            </div>

            <div>
              <h4 className="settings-subhead">Layout &amp; ghost mode</h4>
              <div className="settings-pair-grid">
                <label className="settings-field">
                  <span className="setting-desc">Feed layout</span>
                  <select
                    className="input"
                    value={chatFeedPopup.layout}
                    onChange={(e) =>
                      updateChatFeed('layout', e.target.value as ChatFeedPopupSettings['layout'])
                    }
                  >
                    <option value="combined">Combined stream</option>
                    <option value="split">Split YouTube / Twitch columns</option>
                  </select>
                </label>
              </div>
              <label className="setting-row">
                <div>
                  <div>Ghost mode</div>
                  <div className="setting-desc">
                    Minimal click-friendly overlay: hides the window background, avatars,
                    badges and metadata, and fades the feed until hovered. Lock and reveal
                    behavior still apply.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={chatFeedPopup.ghostMode}
                  onChange={(e) => updateChatFeed('ghostMode', e.target.checked)}
                />
              </label>
            </div>

            <label className="setting-row">
              <div>
                <div>Always on top</div>
                <div className="setting-desc">
                  Keeps the popup above other windows in the desktop controller. You can also
                  toggle this from the TOP button in the popup chrome.
                </div>
              </div>
              <input
                type="checkbox"
                checked={chatFeedPopup.alwaysOnTop}
                onChange={(e) => updateChatFeed('alwaysOnTop', e.target.checked)}
              />
            </label>

            <label className="setting-row">
              <div>
                <div>Lock position and size</div>
                <div className="setting-desc">
                  Freezes the floating feed where it is. Dragging and resizing are disabled,
                  and in the Tauri desktop app a locked feed becomes click-through so mouse
                  clicks reach apps behind it. Unlock with the lock shortcut, the dashboard
                  setting, or by clearing this checkbox.
                </div>
              </div>
              <input
                type="checkbox"
                checked={chatFeedPopup.locked}
                onChange={(e) => updateChatFeed('locked', e.target.checked)}
              />
            </label>

            <label className="setting-row">
              <div>
                <div>Show timestamps</div>
                <div className="setting-desc">
                  Displays the local message time beside each author in the feed popup.
                </div>
              </div>
              <input
                type="checkbox"
                checked={chatFeedPopup.showTimestamps}
                onChange={(e) => updateChatFeed('showTimestamps', e.target.checked)}
              />
            </label>

            <div className="settings-shortcut-row">
              <div>
                <div>Find / summon shortcut</div>
                <div className="setting-desc">
                  Default is {formatShortcut(DEFAULT_CHAT_FEED_SHORTCUT)}. In the desktop
                  controller it creates, restores, and flashes the popup, even when its
                  background opacity is 0%.
                </div>
              </div>
              <div className="settings-shortcut-actions">
                <button
                  type="button"
                  className={`shortcut-recorder ${recordingTarget === 'feed' ? 'is-recording' : ''}`}
                  onClick={() =>
                    setRecordingTarget((prev) => (prev === 'feed' ? null : 'feed'))
                  }
                  aria-pressed={recordingTarget === 'feed'}
                >
                  {recordingTarget === 'feed' ? 'Press keys...' : feedShortcutDisplay}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setChatFeedPopup((prev) => ({
                      ...prev,
                      shortcut: DEFAULT_CHAT_FEED_SHORTCUT
                    }))
                  }
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="settings-shortcut-row">
              <div>
                <div>Lock / unlock shortcut</div>
                <div className="setting-desc">
                  Toggles the mouse lock for the floating feed window. Default is{' '}
                  {formatShortcut(DEFAULT_CHAT_FEED_LOCK_SHORTCUT)}. Tauri desktop captures it
                  globally; browser mode works while the dashboard or chat feed is focused.
                </div>
              </div>
              <div className="settings-shortcut-actions">
                <button
                  type="button"
                  className={`shortcut-recorder ${
                    recordingTarget === 'feed-lock' ? 'is-recording' : ''
                  }`}
                  onClick={() =>
                    setRecordingTarget((prev) => (prev === 'feed-lock' ? null : 'feed-lock'))
                  }
                  aria-pressed={recordingTarget === 'feed-lock'}
                >
                  {recordingTarget === 'feed-lock' ? 'Press keys...' : feedLockShortcutDisplay}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setChatFeedPopup((prev) => ({
                      ...prev,
                      lockShortcut: DEFAULT_CHAT_FEED_LOCK_SHORTCUT
                    }))
                  }
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="settings-shortcut-row">
              <div>
                <div>Cycle opacity shortcut</div>
                <div className="setting-desc">
                  Cycles background and content opacity through 100%, 75%, 50% and 25%.
                  Default is {formatShortcut(DEFAULT_CHAT_FEED_OPACITY_SHORTCUT)}. Tauri
                  desktop captures it globally; browser mode works while the dashboard or
                  chat feed is focused.
                </div>
              </div>
              <div className="settings-shortcut-actions">
                <button
                  type="button"
                  className={`shortcut-recorder ${
                    recordingTarget === 'feed-opacity' ? 'is-recording' : ''
                  }`}
                  onClick={() =>
                    setRecordingTarget((prev) =>
                      prev === 'feed-opacity' ? null : 'feed-opacity'
                    )
                  }
                  aria-pressed={recordingTarget === 'feed-opacity'}
                >
                  {recordingTarget === 'feed-opacity'
                    ? 'Press keys...'
                    : feedOpacityShortcutDisplay}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setChatFeedPopup((prev) => ({
                      ...prev,
                      opacityShortcut: DEFAULT_CHAT_FEED_OPACITY_SHORTCUT
                    }))
                  }
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="settings-shortcut-row">
              <div>
                <div>Toggle ghost mode shortcut</div>
                <div className="setting-desc">
                  Toggles the minimal transparent ghost style. Default is{' '}
                  {formatShortcut(DEFAULT_CHAT_FEED_GHOST_SHORTCUT)}. Tauri desktop captures
                  it globally; browser mode works while the dashboard or chat feed is
                  focused.
                </div>
              </div>
              <div className="settings-shortcut-actions">
                <button
                  type="button"
                  className={`shortcut-recorder ${
                    recordingTarget === 'feed-ghost' ? 'is-recording' : ''
                  }`}
                  onClick={() =>
                    setRecordingTarget((prev) =>
                      prev === 'feed-ghost' ? null : 'feed-ghost'
                    )
                  }
                  aria-pressed={recordingTarget === 'feed-ghost'}
                >
                  {recordingTarget === 'feed-ghost'
                    ? 'Press keys...'
                    : feedGhostShortcutDisplay}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setChatFeedPopup((prev) => ({
                      ...prev,
                      ghostShortcut: DEFAULT_CHAT_FEED_GHOST_SHORTCUT
                    }))
                  }
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="settings-pair-grid">
              <label className="settings-field">
                <span className="setting-desc">Popup width (px)</span>
                <input
                  className="input"
                  type="number"
                  min={240}
                  max={1600}
                  value={chatFeedPopup.width}
                  onChange={(e) => updateChatFeed('width', Number(e.target.value) || 360)}
                />
              </label>
              <label className="settings-field">
                <span className="setting-desc">Popup height (px)</span>
                <input
                  className="input"
                  type="number"
                  min={240}
                  max={10000}
                  value={chatFeedPopup.height}
                  onChange={(e) => updateChatFeed('height', Number(e.target.value) || 480)}
                />
              </label>
              <label className="settings-field">
                <span className="setting-desc">Feed font size (px)</span>
                <input
                  className="input"
                  type="number"
                  min={9}
                  max={28}
                  value={chatFeedPopup.fontSize}
                  onChange={(e) => updateChatFeed('fontSize', Number(e.target.value) || 13)}
                />
              </label>
              <label className="settings-field">
                <span className="setting-desc">Visible messages</span>
                <input
                  className="input"
                  type="number"
                  min={10}
                  max={300}
                  value={chatFeedPopup.maxMessages}
                  onChange={(e) =>
                    updateChatFeed('maxMessages', Number(e.target.value) || 80)
                  }
                />
              </label>
            </div>

            <div className="settings-color-grid">
              <ColorField
                label="Window background"
                value={chatFeedPopup.backgroundColor}
                onChange={(value) => updateChatFeed('backgroundColor', value)}
              />
              <ColorField
                label="Text color"
                value={chatFeedPopup.textColor}
                onChange={(value) => updateChatFeed('textColor', value)}
              />
              <ColorField
                label="Accent color"
                value={chatFeedPopup.accentColor}
                onChange={(value) => updateChatFeed('accentColor', value)}
              />
              <ColorField
                label="Window border"
                value={chatFeedPopup.borderColor}
                onChange={(value) => updateChatFeed('borderColor', value)}
              />
            </div>

            <label className="range-row">
              <span>
                Window background opacity: {Math.round(chatFeedPopup.backgroundOpacity * 100)}%
              </span>
              <DesignRangeInput
                min={0}
                max={100}
                value={Math.round(chatFeedPopup.backgroundOpacity * 100)}
                aria-label="Chat feed background opacity"
                onChange={(e) =>
                  updateChatFeed('backgroundOpacity', Number(e.target.value) / 100)
                }
              />
            </label>

            <label className="range-row">
              <span>
                Feed content opacity: {Math.round(chatFeedPopup.contentOpacity * 100)}%
              </span>
              <DesignRangeInput
                min={0}
                max={100}
                value={Math.round(chatFeedPopup.contentOpacity * 100)}
                aria-label="Chat feed content opacity"
                onChange={(e) =>
                  updateChatFeed('contentOpacity', Number(e.target.value) / 100)
                }
              />
            </label>

            <label className="range-row">
              <span>Border thickness: {chatFeedPopup.borderWidth}px</span>
              <DesignRangeInput
                min={0}
                max={12}
                step={1}
                value={chatFeedPopup.borderWidth}
                aria-label="Chat feed border thickness"
                onChange={(e) => updateChatFeed('borderWidth', Number(e.target.value))}
              />
            </label>

            <label className="range-row">
              <span>
                Border opacity: {Math.round(chatFeedPopup.borderOpacity * 100)}%
              </span>
              <DesignRangeInput
                min={0}
                max={100}
                value={Math.round(chatFeedPopup.borderOpacity * 100)}
                aria-label="Chat feed border opacity"
                onChange={(e) =>
                  updateChatFeed('borderOpacity', Number(e.target.value) / 100)
                }
              />
            </label>

            <label className="range-row">
              <span>Corner radius: {chatFeedPopup.cornerRadius}px</span>
              <DesignRangeInput
                min={0}
                max={32}
                step={1}
                value={chatFeedPopup.cornerRadius}
                aria-label="Chat feed corner radius"
                onChange={(e) => updateChatFeed('cornerRadius', Number(e.target.value))}
              />
            </label>

            <div>
              <h4 className="settings-subhead">Layout &amp; typography</h4>
              <div className="settings-pair-grid">
                <label className="settings-field">
                  <span className="setting-desc">Font family</span>
                  <select
                    className="input"
                    value={chatFeedPopup.fontPreset}
                    onChange={(e) =>
                      updateChatFeed(
                        'fontPreset',
                        e.target.value as ChatFeedPopupSettings['fontPreset']
                      )
                    }
                  >
                    <option value="sans">Sans</option>
                    <option value="rounded">Rounded</option>
                    <option value="mono">Mono</option>
                    <option value="serif">Serif</option>
                    <option value="pixel">Pixel</option>
                  </select>
                </label>
                <label className="settings-field">
                  <span className="setting-desc">Message style</span>
                  <select
                    className="input"
                    value={chatFeedPopup.messageStyle}
                    onChange={(e) =>
                      updateChatFeed(
                        'messageStyle',
                        e.target.value as ChatFeedPopupSettings['messageStyle']
                      )
                    }
                  >
                    <option value="cards">Cards</option>
                    <option value="bubbles">Bubbles</option>
                    <option value="plain">Plain rows</option>
                    <option value="glass">Glass</option>
                  </select>
                </label>
                <label className="settings-field">
                  <span className="setting-desc">Timestamp format</span>
                  <select
                    className="input"
                    value={chatFeedPopup.timeFormat}
                    onChange={(e) =>
                      updateChatFeed(
                        'timeFormat',
                        e.target.value as ChatFeedPopupSettings['timeFormat']
                      )
                    }
                  >
                    <option value="locale">Locale default</option>
                    <option value="12h">12-hour</option>
                    <option value="24h">24-hour</option>
                  </select>
                </label>
              </div>

              <label className="range-row">
                <span>Space between messages: {chatFeedPopup.messageGap}px</span>
                <DesignRangeInput
                  min={0}
                  max={24}
                  step={1}
                  value={chatFeedPopup.messageGap}
                  aria-label="Space between chat feed messages"
                  onChange={(e) => updateChatFeed('messageGap', Number(e.target.value))}
                />
              </label>
              <label className="range-row">
                <span>Message horizontal padding: {chatFeedPopup.messagePaddingX}px</span>
                <DesignRangeInput
                  min={2}
                  max={32}
                  step={1}
                  value={chatFeedPopup.messagePaddingX}
                  aria-label="Chat feed message horizontal padding"
                  onChange={(e) =>
                    updateChatFeed('messagePaddingX', Number(e.target.value))
                  }
                />
              </label>
              <label className="range-row">
                <span>Message vertical padding: {chatFeedPopup.messagePaddingY}px</span>
                <DesignRangeInput
                  min={0}
                  max={24}
                  step={1}
                  value={chatFeedPopup.messagePaddingY}
                  aria-label="Chat feed message vertical padding"
                  onChange={(e) =>
                    updateChatFeed('messagePaddingY', Number(e.target.value))
                  }
                />
              </label>
            </div>

            <div>
              <h4 className="settings-subhead">Message cards</h4>
              <div className="settings-color-grid">
                <ColorField
                  label="Message card color"
                  value={chatFeedPopup.messageColor}
                  onChange={(value) => updateChatFeed('messageColor', value)}
                />
                <ColorField
                  label="Message border color"
                  value={chatFeedPopup.messageBorderColor}
                  onChange={(value) => updateChatFeed('messageBorderColor', value)}
                />
              </div>
              <label className="range-row">
                <span>
                  Message card opacity: {Math.round(chatFeedPopup.messageOpacity * 100)}%
                </span>
                <DesignRangeInput
                  min={0}
                  max={100}
                  value={Math.round(chatFeedPopup.messageOpacity * 100)}
                  aria-label="Chat feed message card opacity"
                  onChange={(e) =>
                    updateChatFeed('messageOpacity', Number(e.target.value) / 100)
                  }
                />
              </label>
              <label className="range-row">
                <span>
                  Message border opacity:{' '}
                  {Math.round(chatFeedPopup.messageBorderOpacity * 100)}%
                </span>
                <DesignRangeInput
                  min={0}
                  max={100}
                  value={Math.round(chatFeedPopup.messageBorderOpacity * 100)}
                  aria-label="Chat feed message border opacity"
                  onChange={(e) =>
                    updateChatFeed('messageBorderOpacity', Number(e.target.value) / 100)
                  }
                />
              </label>
              <label className="range-row">
                <span>Message border thickness: {chatFeedPopup.messageBorderWidth}px</span>
                <DesignRangeInput
                  min={0}
                  max={8}
                  step={1}
                  value={chatFeedPopup.messageBorderWidth}
                  aria-label="Chat feed message border thickness"
                  onChange={(e) =>
                    updateChatFeed('messageBorderWidth', Number(e.target.value))
                  }
                />
              </label>
              <label className="range-row">
                <span>Message corner radius: {chatFeedPopup.messageCornerRadius}px</span>
                <DesignRangeInput
                  min={0}
                  max={32}
                  step={1}
                  value={chatFeedPopup.messageCornerRadius}
                  aria-label="Chat feed message corner radius"
                  onChange={(e) =>
                    updateChatFeed('messageCornerRadius', Number(e.target.value))
                  }
                />
              </label>
            </div>

            <div>
              <h4 className="settings-subhead">Content &amp; badges</h4>
              <label className="setting-row">
                <div>
                  <div>Show avatars</div>
                  <div className="setting-desc">
                    Displays author profile images with initials as a fallback. Turn off for a
                    tighter text-only monitor.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={chatFeedPopup.showAvatars}
                  onChange={(e) => updateChatFeed('showAvatars', e.target.checked)}
                />
              </label>

              <div className="settings-pair-grid">
                <label className="settings-field">
                  <span className="setting-desc">Avatar style</span>
                  <select
                    className="input"
                    value={chatFeedPopup.avatarDisplayMode}
                    disabled={!chatFeedPopup.showAvatars}
                    onChange={(e) =>
                      updateChatFeed(
                        'avatarDisplayMode',
                        e.target.value as ChatFeedPopupSettings['avatarDisplayMode']
                      )
                    }
                  >
                    <option value="image">Images with fallback</option>
                    <option value="initials">Initials only</option>
                  </select>
                </label>
              </div>

              <label className="range-row">
                <span>Avatar size: {chatFeedPopup.avatarSize}px</span>
                <DesignRangeInput
                  min={12}
                  max={64}
                  step={1}
                  value={chatFeedPopup.avatarSize}
                  aria-label="Chat feed avatar size"
                  onChange={(e) => updateChatFeed('avatarSize', Number(e.target.value))}
                />
              </label>
              <label className="range-row">
                <span>Avatar corner radius: {chatFeedPopup.avatarRadius}px</span>
                <DesignRangeInput
                  min={0}
                  max={32}
                  step={1}
                  value={chatFeedPopup.avatarRadius}
                  aria-label="Chat feed avatar corner radius"
                  onChange={(e) => updateChatFeed('avatarRadius', Number(e.target.value))}
                />
              </label>

              <label className="setting-row">
                <div>
                  <div>Highlight Super Chat, Cheer and membership rows</div>
                  <div className="setting-desc">
                    Adds an accent edge and tinted card to paid and membership events.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={chatFeedPopup.highlightEvents}
                  onChange={(e) => updateChatFeed('highlightEvents', e.target.checked)}
                />
              </label>
              <label className="setting-row">
                <div>
                  <div>Show platform badges</div>
                  <div className="setting-desc">Displays the compact YT / TW pill.</div>
                </div>
                <input
                  type="checkbox"
                  checked={chatFeedPopup.showPlatform}
                  onChange={(e) => updateChatFeed('showPlatform', e.target.checked)}
                />
              </label>
              <label className="setting-row">
                <div>
                  <div>Show channel labels</div>
                  <div className="setting-desc">Shows which channel each message came from.</div>
                </div>
                <input
                  type="checkbox"
                  checked={chatFeedPopup.showChannel}
                  onChange={(e) => updateChatFeed('showChannel', e.target.checked)}
                />
              </label>
              <label className="setting-row">
                <div>
                  <div>Show role tags</div>
                  <div className="setting-desc">Displays HOST, MOD, VIP and SUB chips.</div>
                </div>
                <input
                  type="checkbox"
                  checked={chatFeedPopup.showRoleTags}
                  onChange={(e) => updateChatFeed('showRoleTags', e.target.checked)}
                />
              </label>
              <label className="setting-row">
                <div>
                  <div>Show chat badge icons</div>
                  <div className="setting-desc">
                    Adds small platform badge icons supplied with chat messages.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={chatFeedPopup.showBadges}
                  onChange={(e) => updateChatFeed('showBadges', e.target.checked)}
                />
              </label>
            </div>

            <div>
              <h4 className="settings-subhead">Motion &amp; window effects</h4>
              <div className="settings-pair-grid">
                <label className="settings-field">
                  <span className="setting-desc">New message animation</span>
                  <select
                    className="input"
                    value={chatFeedPopup.enterAnimation}
                    onChange={(e) =>
                      updateChatFeed(
                        'enterAnimation',
                        e.target.value as ChatFeedPopupSettings['enterAnimation']
                      )
                    }
                  >
                    <option value="none">None</option>
                    <option value="fade">Fade</option>
                    <option value="slide-up">Slide up</option>
                    <option value="pop">Pop</option>
                  </select>
                </label>
              </div>
              <label className="range-row">
                <span>Animation duration: {chatFeedPopup.animationDurationMs}ms</span>
                <DesignRangeInput
                  min={60}
                  max={1500}
                  step={20}
                  value={chatFeedPopup.animationDurationMs}
                  aria-label="Chat feed message animation duration"
                  onChange={(e) =>
                    updateChatFeed('animationDurationMs', Number(e.target.value))
                  }
                />
              </label>
              <label className="range-row">
                <span>Window backdrop blur: {chatFeedPopup.backdropBlur}px</span>
                <DesignRangeInput
                  min={0}
                  max={40}
                  step={1}
                  value={chatFeedPopup.backdropBlur}
                  aria-label="Chat feed window backdrop blur"
                  onChange={(e) => updateChatFeed('backdropBlur', Number(e.target.value))}
                />
              </label>
              <label className="range-row">
                <span>Popup chrome opacity: {Math.round(chatFeedPopup.chromeOpacity * 100)}%</span>
                <DesignRangeInput
                  min={0}
                  max={100}
                  value={Math.round(chatFeedPopup.chromeOpacity * 100)}
                  aria-label="Chat feed popup chrome opacity"
                  onChange={(e) =>
                    updateChatFeed('chromeOpacity', Number(e.target.value) / 100)
                  }
                />
              </label>
            </div>

            <p className="setting-desc">
              Window background opacity fades the panel behind the feed, feed content opacity
              fades the messages themselves, and border opacity fades the frame. The popup
              controls are inset from the border so the close button stays clickable near the
              window edge. If the background is fully transparent, use the find shortcut or the
              Find Chat Feed button to restore and briefly highlight it. New-message animations
              run only for live arrivals and respect reduced-motion settings.
            </p>

            <div className="settings-inline-actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setChatFeedPopup({ ...DEFAULT_CHAT_FEED_POPUP });
                  setKeywordsInput(DEFAULT_CHAT_FEED_POPUP.keywords.join('\n'));
                }}
              >
                Reset chat feed popup
              </button>
            </div>

            <div>
              <h4 className="settings-subhead">Appearance presets (JSON)</h4>
              <p className="setting-desc">
                Share the default Chat Feed and Pinned Chat themes as a versioned JSON file.
                Exports include appearance only; shortcuts, lock state, always-on-top, ghost
                runtime state and keyword filters stay local. Imports apply immediately to the
                default feed and pinned chat.
              </p>
              <div className="settings-inline-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => void handleExportAppearance()}
                >
                  Export appearance JSON
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => importInputRef.current?.click()}
                >
                  Import appearance JSON
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,application/json"
                  style={{ display: 'none' }}
                  onChange={(e) => void handleImportAppearance(e)}
                />
              </div>
              {appearanceError && (
                <p className="setting-desc" role="alert">
                  {appearanceError}
                </p>
              )}
              {appearanceStatus && (
                <p className="setting-desc" role="status">
                  {appearanceStatus}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const SettingsModal = React.memo(SettingsModalInner);
