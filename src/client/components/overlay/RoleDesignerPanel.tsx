import React, { useState } from 'react';
import { DEFAULT_ROLE_STYLES } from '../../../shared/overlayPresets';
import { ChatterRoleKey, RoleStyleRule, RoleStylesConfig } from '../../../shared/types';

interface RoleDesignerPanelProps {
  roles: RoleStylesConfig;
  onUpdateRole: (role: ChatterRoleKey, patch: Partial<RoleStyleRule>) => void;
  onResetAllRoles: () => void;
}

const ROLE_ITEMS: Array<{ key: ChatterRoleKey; label: string; hint: string }> = [
  { key: 'broadcaster', label: 'Streamer / Host', hint: 'Channel owner messages' },
  { key: 'moderator', label: 'Moderator', hint: 'Channel mods on YouTube & Twitch' },
  { key: 'vip', label: 'VIP', hint: 'Twitch VIP chatters' },
  { key: 'subscriber', label: 'Subscriber / Member', hint: 'Twitch Subs & YouTube Members' },
  { key: 'viewer', label: 'Regular Viewer', hint: 'Standard non-badged chatters' }
];

export const RoleDesignerPanel: React.FC<RoleDesignerPanelProps> = ({
  roles,
  onUpdateRole,
  onResetAllRoles
}) => {
  const [activeRole, setActiveRole] = useState<ChatterRoleKey>('broadcaster');
  const rule = roles[activeRole] ?? DEFAULT_ROLE_STYLES[activeRole];
  const meta = ROLE_ITEMS.find((r) => r.key === activeRole)!;

  return (
    <div className="studio-section-stack">
      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <h3>Who&apos;s Chatting (Role Styling &amp; Visibility)</h3>
          <button type="button" className="btn" onClick={onResetAllRoles}>
            Reset Roles
          </button>
        </div>
        <p className="setting-desc" style={{ margin: 0 }}>
          Customize how Streamers, Moderators, VIPs, Subscribers/Members, and Regular Viewers appear in your overlay, or hide specific roles.
        </p>

        <div className="anim-chip-grid">
          {ROLE_ITEMS.map((item) => {
            const r = roles[item.key];
            const active = activeRole === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className={`switch-btn ${active ? 'is-selected-btn' : ''}`}
                aria-pressed={active}
                onClick={() => setActiveRole(item.key)}
              >
                {item.label}
                {!r.visible ? ' (Hidden)' : ''}
              </button>
            );
          })}
        </div>
      </div>

      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <div>
            <h3 style={{ margin: 0 }}>{meta.label}</h3>
            <span className="setting-desc">{meta.hint}</span>
          </div>
          <button
            type="button"
            className="btn"
            onClick={() => onUpdateRole(activeRole, DEFAULT_ROLE_STYLES[activeRole])}
          >
            Reset {meta.label}
          </button>
        </div>

        <div className="option-grid">
          <label className="inline-check">
            <input
              type="checkbox"
              checked={rule.visible}
              onChange={(e) => onUpdateRole(activeRole, { visible: e.target.checked })}
            />
            <span>Show messages from this role</span>
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={rule.showRoleTag}
              onChange={(e) => onUpdateRole(activeRole, { showRoleTag: e.target.checked })}
            />
            <span>Show custom role label chip</span>
          </label>
        </div>

        {rule.showRoleTag && (
          <label>
            <span className="setting-desc">Custom role tag text</span>
            <input
              type="text"
              className="input"
              style={{ marginTop: '4px' }}
              value={rule.roleTagLabel}
              placeholder={activeRole.toUpperCase()}
              onChange={(e) => onUpdateRole(activeRole, { roleTagLabel: e.target.value })}
            />
          </label>
        )}

        <div className="option-grid">
          <label>
            <span className="setting-desc">
              Badge display{' '}
              <span
                className="setting-help"
                title="Overrides the global user badge display for badges on this role only. Icon mode uses the platform image when one exists and falls back to text."
                aria-label="Overrides the global user badge display for badges on this role only. Icon mode uses the platform image when one exists and falls back to text."
                role="img"
              >
                ?
              </span>
            </span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={rule.badgeDisplayMode}
              onChange={(e) =>
                onUpdateRole(activeRole, {
                  badgeDisplayMode: e.target.value as RoleStyleRule['badgeDisplayMode']
                })
              }
            >
              <option value="inherit">Use overall badge display</option>
              <option value="auto">Auto: icon when available</option>
              <option value="icon">Icon only, text fallback</option>
              <option value="text">Text label only</option>
            </select>
          </label>
        </div>

        <div className="option-grid">
          <label className="range-row">
            <span>Message text scale: {rule.scale.toFixed(2)}x</span>
            <input
              type="range"
              min={85}
              max={135}
              step={5}
              value={Math.round(rule.scale * 100)}
              onChange={(e) => onUpdateRole(activeRole, { scale: Number(e.target.value) / 100 })}
            />
          </label>
        </div>

        <div className="option-grid">
          <label className="inline-check">
            <input
              type="checkbox"
              checked={rule.overrideNameColor}
              onChange={(e) => onUpdateRole(activeRole, { overrideNameColor: e.target.checked })}
            />
            <span>Custom username color</span>
          </label>
          {rule.overrideNameColor && (
            <label>
              <span className="setting-desc">Username color</span>
              <input
                type="color"
                className="color-input"
                value={rule.nameColor}
                onChange={(e) => onUpdateRole(activeRole, { nameColor: e.target.value })}
              />
            </label>
          )}
        </div>

        <div className="option-grid">
          <label className="inline-check">
            <input
              type="checkbox"
              checked={rule.overrideBubbleBg}
              onChange={(e) => onUpdateRole(activeRole, { overrideBubbleBg: e.target.checked })}
            />
            <span>Custom bubble fill</span>
          </label>
          {rule.overrideBubbleBg && (
            <>
              <label>
                <span className="setting-desc">Bubble fill color</span>
                <input
                  type="color"
                  className="color-input"
                  value={rule.bubbleBgColor}
                  onChange={(e) => onUpdateRole(activeRole, { bubbleBgColor: e.target.value })}
                />
              </label>
              <label className="range-row">
                <span>Fill opacity: {Math.round(rule.bubbleBgOpacity * 100)}%</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={Math.round(rule.bubbleBgOpacity * 100)}
                  onChange={(e) =>
                    onUpdateRole(activeRole, { bubbleBgOpacity: Number(e.target.value) / 100 })
                  }
                />
              </label>
            </>
          )}
        </div>

        <div className="option-grid">
          <label className="inline-check">
            <input
              type="checkbox"
              checked={rule.overrideBorder}
              onChange={(e) => onUpdateRole(activeRole, { overrideBorder: e.target.checked })}
            />
            <span>Custom border highlight</span>
          </label>
          {rule.overrideBorder && (
            <>
              <label>
                <span className="setting-desc">Border color</span>
                <input
                  type="color"
                  className="color-input"
                  value={rule.borderColor}
                  onChange={(e) => onUpdateRole(activeRole, { borderColor: e.target.value })}
                />
              </label>
              <label className="range-row">
                <span>Border width: {rule.borderWidth}px</span>
                <input
                  type="range"
                  min={1}
                  max={6}
                  value={rule.borderWidth}
                  onChange={(e) => onUpdateRole(activeRole, { borderWidth: Number(e.target.value) })}
                />
              </label>
            </>
          )}
        </div>

        <div className="option-grid">
          <label className="inline-check">
            <input
              type="checkbox"
              checked={rule.overrideTextColor}
              onChange={(e) => onUpdateRole(activeRole, { overrideTextColor: e.target.checked })}
            />
            <span>Custom message text color</span>
          </label>
          {rule.overrideTextColor && (
            <label>
              <span className="setting-desc">Message text color</span>
              <input
                type="color"
                className="color-input"
                value={rule.textColor}
                onChange={(e) => onUpdateRole(activeRole, { textColor: e.target.value })}
              />
            </label>
          )}
        </div>
      </div>
    </div>
  );
};
