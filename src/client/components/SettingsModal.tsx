import React, { useEffect, useState } from 'react';
import {
  DEFAULT_HUB_THEME,
  DEFAULT_PINNED_CHAT,
  HUB_THEME_PRESETS,
  sanitizeHubTheme,
  sanitizeHubUi,
  sanitizePinnedChat
} from '../../shared/appearancePresets';
import {
  DEFAULT_PIN_SHORTCUT,
  formatShortcut,
  normalizeShortcut,
  shortcutFromKeyboardEvent
} from '../../shared/shortcuts';
import {
  AppSettings,
  HubThemeConfig,
  HubThemePreset,
  HubUiMode,
  PinnedChatSettings
} from '../../shared/types';
import { DesignRangeInput } from './overlay/DesignRangeInput';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onSave: (patch: Partial<AppSettings>) => Promise<void>;
}

type SettingsTab = 'general' | 'appearance' | 'pinned';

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
  onClose,
  onSave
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
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAutoDetectEnabled(settings.autoDetectEnabled);
    setPollIntervalSeconds(settings.pollIntervalSeconds);
    setAutoSelectOnLive(settings.autoSelectOnLive);
    setAutoDeselectOnOffline(settings.autoDeselectOnOffline);
    setMaxBufferMessages(settings.maxBufferMessages);
    setHubTheme(sanitizeHubTheme(settings.hubTheme));
    setHubUi(sanitizeHubUi(settings.hubUi));
    setPinnedChat(sanitizePinnedChat(settings.pinnedChat));
    setRecording(false);
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !recording) {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, recording]);

  useEffect(() => {
    if (!open || !recording) return;
    function captureShortcut(e: KeyboardEvent) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setRecording(false);
        return;
      }
      const next = shortcutFromKeyboardEvent(e);
      if (!next) return;
      setPinnedChat((prev) => ({ ...prev, shortcut: next }));
      setRecording(false);
    }
    window.addEventListener('keydown', captureShortcut, true);
    return () => window.removeEventListener('keydown', captureShortcut, true);
  }, [open, recording]);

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

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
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
          shortcut: normalizeShortcut(pinnedChat.shortcut)
        })
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  const shortcutDisplay = formatShortcut(pinnedChat.shortcut);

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
              ['pinned', 'Pinned chat']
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
                  className={`shortcut-recorder ${recording ? 'is-recording' : ''}`}
                  onClick={() => setRecording((prev) => !prev)}
                  aria-pressed={recording}
                >
                  {recording ? 'Press keys...' : shortcutDisplay}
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

            <p className="setting-desc">
              Opacity blends the window and chat layers against a themed wash. Browser floating
              windows keep an opaque desktop surface, so the wash gives the transparency control a
              visible result inside the window.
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
