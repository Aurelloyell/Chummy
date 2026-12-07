import React, { useEffect, useMemo, useState } from 'react';
import { AppSettings, ChannelConfig, ChatMessage, OverlaySettings, Platform } from '../../shared/types';
import { OBS_CSS_PRESETS } from '../utils/cssPresets';

interface ObsOverlayStudioProps {
  channels: ChannelConfig[];
  settings: AppSettings;
  onSaveOverlaySettings: (patch: Partial<OverlaySettings>) => Promise<void>;
  onSendTestMessage: (platform: Platform, eventType: ChatMessage['eventType']) => Promise<void>;
}

export const ObsOverlayStudio: React.FC<ObsOverlayStudioProps> = ({
  channels,
  settings,
  onSaveOverlaySettings,
  onSendTestMessage
}) => {
  const [urlMode, setUrlMode] = useState<'selected' | 'live' | 'all'>('selected');
  const [channelScope, setChannelScope] = useState<string>('all');
  const [cssDraft, setCssDraft] = useState(settings.overlay.customCss);
  const [previewBg, setPreviewBg] = useState<'checker' | 'dark' | 'chroma'>('checker');
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCssDraft(settings.overlay.customCss);
  }, [settings.overlay.customCss]);

  const overlayPath = useMemo(() => {
    const params = new URLSearchParams();
    if (urlMode !== 'selected') params.set('mode', urlMode);
    if (channelScope !== 'all') params.set('channels', channelScope);
    if (settings.overlay.direction !== 'bottom') params.set('direction', settings.overlay.direction);
    if (settings.overlay.maxMessages !== 50) params.set('max', String(settings.overlay.maxMessages));
    if (settings.overlay.fadeSeconds > 0) params.set('fade', String(settings.overlay.fadeSeconds));
    if (!settings.overlay.showPlatformBadge) params.set('hidePlatform', '1');
    if (!settings.overlay.showChannelTag) params.set('hideChannel', '1');
    if (!settings.overlay.showBadges) params.set('hideBadges', '1');
    if (settings.overlay.showTimestamps) params.set('showTime', '1');
    if (settings.overlay.showAvatars) params.set('showAvatars', '1');
    const qs = params.toString();
    return qs ? `/overlay?${qs}` : '/overlay';
  }, [urlMode, channelScope, settings.overlay]);

  const fullObsUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:4848';
    return `${origin}${overlayPath}`;
  }, [overlayPath]);

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice(`${label} copied`);
      setTimeout(() => setCopiedNotice(null), 2000);
    } catch {
      setCopiedNotice('Copy failed; select and copy manually.');
    }
  }

  async function handleSaveCss() {
    setSaving(true);
    try {
      await onSaveOverlaySettings({ customCss: cssDraft });
      setCopiedNotice('Overlay CSS saved');
      setTimeout(() => setCopiedNotice(null), 2000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="overlay-studio">
      <div className="overlay-config-pane">
        <div className="studio-card">
          <h3>OBS Browser Source URL</h3>
          <p className="setting-desc" style={{ margin: 0 }}>
            Add a Browser Source in OBS Studio with this URL. Background is transparent by default.
          </p>
          <div className="url-copy-row">
            <input
              aria-label="OBS Browser Source URL"
              className="input mono-input"
              readOnly
              value={fullObsUrl}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void copyText(fullObsUrl, 'OBS URL')}
            >
              Copy URL
            </button>
          </div>
          <div className="option-grid">
            <label>
              <span className="setting-desc">Source routing</span>
              <select
                className="select"
                style={{ width: '100%', marginTop: '4px' }}
                value={urlMode}
                onChange={(e) => setUrlMode(e.target.value as 'selected' | 'live' | 'all')}
              >
                <option value="selected">Selected channels (Live + Manual)</option>
                <option value="live">Auto-Live channels only</option>
                <option value="all">All enabled channels</option>
              </select>
            </label>
            <label>
              <span className="setting-desc">Channel filter</span>
              <select
                className="select"
                style={{ width: '100%', marginTop: '4px' }}
                value={channelScope}
                onChange={(e) => setChannelScope(e.target.value)}
              >
                <option value="all">Combined (all matching)</option>
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    Only {ch.displayName}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="studio-card">
          <h3>Overlay Display Options</h3>
          <div className="option-grid">
            <label className="inline-check">
              <input
                type="checkbox"
                checked={settings.overlay.showPlatformBadge}
                onChange={(e) =>
                  void onSaveOverlaySettings({ showPlatformBadge: e.target.checked })
                }
              />
              <span>Platform badge (YT/TW)</span>
            </label>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={settings.overlay.showChannelTag}
                onChange={(e) =>
                  void onSaveOverlaySettings({ showChannelTag: e.target.checked })
                }
              />
              <span>Channel label tag</span>
            </label>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={settings.overlay.showBadges}
                onChange={(e) =>
                  void onSaveOverlaySettings({ showBadges: e.target.checked })
                }
              />
              <span>User badges</span>
            </label>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={settings.overlay.showTimestamps}
                onChange={(e) =>
                  void onSaveOverlaySettings({ showTimestamps: e.target.checked })
                }
              />
              <span>Timestamps</span>
            </label>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={settings.overlay.showAvatars}
                onChange={(e) =>
                  void onSaveOverlaySettings({ showAvatars: e.target.checked })
                }
              />
              <span>Avatars</span>
            </label>
            <label>
              <span className="setting-desc">Stack direction</span>
              <select
                className="select"
                style={{ width: '100%', marginTop: '4px' }}
                value={settings.overlay.direction}
                onChange={(e) =>
                  void onSaveOverlaySettings({
                    direction: e.target.value as 'bottom' | 'top'
                  })
                }
              >
                <option value="bottom">Bottom-up</option>
                <option value="top">Top-down</option>
              </select>
            </label>
          </div>
        </div>

        <div className="studio-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h3>OBS Custom CSS</h3>
            {copiedNotice && (
              <span style={{ fontSize: '12px', color: 'var(--live-text)' }}>{copiedNotice}</span>
            )}
          </div>
          <div className="preset-row">
            {OBS_CSS_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => setCssDraft(preset.css)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <textarea
            aria-label="OBS Custom CSS Editor"
            className="css-textarea"
            value={cssDraft}
            onChange={(e) => setCssDraft(e.target.value)}
            spellCheck={false}
          />
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleSaveCss()}
              disabled={saving}
            >
              {saving ? 'Applying...' : 'Apply to /overlay'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void copyText(cssDraft, 'Custom CSS')}
            >
              Copy CSS for OBS
            </button>
          </div>
          <ul className="selector-cheatsheet">
            <li>.chummy-overlay, .chummy-message, .chummy-meta, .chummy-author, .chummy-text</li>
            <li>.chummy-message[data-platform=&quot;youtube&quot;] / [data-platform=&quot;twitch&quot;]</li>
            <li>.chummy-message[data-event-type=&quot;superchat&quot;] / [data-channel=&quot;...&quot;]</li>
            <li>.chummy-platform-badge, .chummy-channel-tag, .chummy-badges, .chummy-emote</li>
          </ul>
        </div>
      </div>

      <div className="overlay-preview-pane">
        <div className="preview-toolbar">
          <div className="toggle-group">
            <span className="setting-desc">Preview backdrop:</span>
            <button
              type="button"
              className="switch-btn"
              aria-pressed={previewBg === 'checker'}
              onClick={() => setPreviewBg('checker')}
            >
              Transparent
            </button>
            <button
              type="button"
              className="switch-btn"
              aria-pressed={previewBg === 'dark'}
              onClick={() => setPreviewBg('dark')}
            >
              Dark
            </button>
            <button
              type="button"
              className="switch-btn"
              aria-pressed={previewBg === 'chroma'}
              onClick={() => setPreviewBg('chroma')}
            >
              Green
            </button>
          </div>
          <div className="toggle-group">
            <button
              type="button"
              className="btn"
              onClick={() => void onSendTestMessage('youtube', 'superchat')}
            >
              Send YT Test
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void onSendTestMessage('twitch', 'chat')}
            >
              Send TW Test
            </button>
          </div>
        </div>
        <div className={`preview-stage bg-${previewBg}`}>
          <iframe
            title="Live OBS Overlay Preview"
            className="preview-iframe"
            src={overlayPath}
          />
        </div>
      </div>
    </div>
  );
};
