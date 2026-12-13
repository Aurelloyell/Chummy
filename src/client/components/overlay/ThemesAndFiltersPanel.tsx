import React from 'react';
import { OVERLAY_THEMES } from '../../../shared/overlayPresets';
import { OverlayDesignConfig, OverlaySettings, OverlayThemeId } from '../../../shared/types';

interface ThemesAndFiltersPanelProps {
  channels: Array<{ id: string; displayName: string }>;
  overlay: OverlaySettings;
  urlMode: 'selected' | 'live' | 'all';
  channelScope: string;
  fullObsUrl: string;
  onUrlModeChange: (mode: 'selected' | 'live' | 'all') => void;
  onChannelScopeChange: (scope: string) => void;
  onCopyUrl: () => void;
  onApplyTheme: (themeId: OverlayThemeId) => void;
  onUpdateOverlay: (patch: Partial<OverlaySettings>) => void;
  onUpdateDesign: (patch: Partial<OverlayDesignConfig>) => void;
}

export const ThemesAndFiltersPanel: React.FC<ThemesAndFiltersPanelProps> = ({
  channels,
  overlay,
  urlMode,
  channelScope,
  fullObsUrl,
  onUrlModeChange,
  onChannelScopeChange,
  onCopyUrl,
  onApplyTheme,
  onUpdateOverlay,
  onUpdateDesign
}) => {
  const { design } = overlay;
  const { filters } = design;

  return (
    <div className="studio-section-stack">
      <div className="studio-card">
        <h3>OBS Browser Source URL</h3>
        <p className="setting-desc" style={{ margin: 0 }}>
          Add this URL as a Browser Source in OBS Studio. Background stays transparent automatically.
        </p>
        <div className="url-copy-row">
          <input
            aria-label="OBS Browser Source URL"
            className="input mono-input"
            readOnly
            value={fullObsUrl}
          />
          <button type="button" className="btn btn-primary" onClick={onCopyUrl}>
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
              onChange={(e) => onUrlModeChange(e.target.value as 'selected' | 'live' | 'all')}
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
              onChange={(e) => onChannelScopeChange(e.target.value)}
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
        <h3>Visual Themes</h3>
        <div className="theme-grid">
          {OVERLAY_THEMES.map((theme) => {
            const active = design.themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                className={`theme-card-btn ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={() => onApplyTheme(theme.id)}
              >
                <span className="theme-card-title">{theme.label}</span>
                <span className="theme-card-desc">{theme.description}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="studio-card">
        <h3>Behavior &amp; Clutter Filters</h3>
        <div className="option-grid">
          <label>
            <span className="setting-desc">Stack direction</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={overlay.direction}
              onChange={(e) =>
                onUpdateOverlay({ direction: e.target.value as 'bottom' | 'top' })
              }
            >
              <option value="bottom">Bottom-up (newest at bottom)</option>
              <option value="top">Top-down (newest at top)</option>
            </select>
          </label>
          <label>
            <span className="setting-desc">Max visible messages</span>
            <input
              type="number"
              className="input"
              style={{ marginTop: '4px' }}
              min={5}
              max={150}
              value={overlay.maxMessages}
              onChange={(e) =>
                onUpdateOverlay({
                  maxMessages: Math.max(5, Math.min(150, Number(e.target.value) || 50))
                })
              }
            />
          </label>
          <label>
            <span className="setting-desc">Auto-fade (seconds, 0 = never)</span>
            <input
              type="number"
              className="input"
              style={{ marginTop: '4px' }}
              min={0}
              max={300}
              value={overlay.fadeSeconds}
              onChange={(e) =>
                onUpdateOverlay({
                  fadeSeconds: Math.max(0, Math.min(300, Number(e.target.value) || 0))
                })
              }
            />
          </label>
        </div>

        <div className="option-grid" style={{ marginTop: '6px' }}>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={filters.hideCommands}
              onChange={(e) =>
                onUpdateDesign({
                  filters: { ...filters, hideCommands: e.target.checked }
                })
              }
            />
            <span>Hide !commands</span>
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={filters.hideBots}
              onChange={(e) =>
                onUpdateDesign({
                  filters: { ...filters, hideBots: e.target.checked }
                })
              }
            />
            <span>Hide chat bots</span>
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={filters.enableThirdPartyEmotes}
              onChange={(e) =>
                onUpdateDesign({
                  filters: { ...filters, enableThirdPartyEmotes: e.target.checked }
                })
              }
            />
            <span>7TV / BTTV / FFZ emotes</span>
          </label>
        </div>

        {filters.hideBots && (
          <label style={{ marginTop: '6px' }}>
            <span className="setting-desc">Bot usernames to hide (comma separated)</span>
            <input
              type="text"
              className="input mono-input"
              style={{ marginTop: '4px' }}
              value={filters.botNames}
              onChange={(e) =>
                onUpdateDesign({
                  filters: { ...filters, botNames: e.target.value }
                })
              }
            />
          </label>
        )}
      </div>
    </div>
  );
};
