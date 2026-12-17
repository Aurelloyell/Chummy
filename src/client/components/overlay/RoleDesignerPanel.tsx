import React, { useEffect, useState } from 'react';
import { DesignRangeInput } from './DesignRangeInput';
import { DEFAULT_ROLE_STYLES, MAX_CUSTOM_USER_RULES } from '../../../shared/overlayPresets';
import {
  ChatterRoleKey,
  CustomChatterRule,
  CustomRulePlatform,
  RoleStyleRule,
  RoleStylesConfig
} from '../../../shared/types';

interface RoleDesignerPanelProps {
  roles: RoleStylesConfig;
  userRules: CustomChatterRule[];
  onUpdateRole: (role: ChatterRoleKey, patch: Partial<RoleStyleRule>) => void;
  onResetAllRoles: () => void;
  onUpdateUserRule: (id: string, patch: Partial<CustomChatterRule>) => void;
  onAddUserRule: () => string | null;
  onRemoveUserRule: (id: string) => void;
  onResetAllUserRules: () => void;
}

const ROLE_ITEMS: Array<{ key: ChatterRoleKey; label: string; hint: string }> = [
  { key: 'broadcaster', label: 'Streamer / Host', hint: 'Channel owner messages' },
  { key: 'moderator', label: 'Moderator', hint: 'Channel mods on YouTube & Twitch' },
  { key: 'vip', label: 'VIP', hint: 'Twitch VIP chatters' },
  { key: 'subscriber', label: 'Subscriber / Member', hint: 'Twitch Subs & YouTube Members' },
  { key: 'viewer', label: 'Regular Viewer', hint: 'Standard non-badged chatters' }
];

const PLATFORM_OPTIONS: Array<{ id: CustomRulePlatform; label: string }> = [
  { id: 'any', label: 'Any platform' },
  { id: 'youtube', label: 'YouTube only' },
  { id: 'twitch', label: 'Twitch only' }
];

function platformLabel(platform: CustomRulePlatform): string {
  return PLATFORM_OPTIONS.find((option) => option.id === platform)?.label ?? 'Any platform';
}

interface StyleRuleEditorProps {
  rule: RoleStyleRule;
  tagPlaceholder: string;
  subject: 'role' | 'user';
  onPatch: (patch: Partial<RoleStyleRule>) => void;
}

const StyleRuleEditor: React.FC<StyleRuleEditorProps> = ({
  rule,
  tagPlaceholder,
  subject,
  onPatch
}) => (
  <>
    <div className="option-grid">
      <label className="inline-check">
        <input
          type="checkbox"
          checked={rule.visible}
          onChange={(e) => onPatch({ visible: e.target.checked })}
        />
        <span>Show messages from this {subject}</span>
      </label>
      <label className="inline-check">
        <input
          type="checkbox"
          checked={rule.showRoleTag}
          onChange={(e) => onPatch({ showRoleTag: e.target.checked })}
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
          placeholder={tagPlaceholder}
          onChange={(e) => onPatch({ roleTagLabel: e.target.value })}
        />
      </label>
    )}

    <div className="option-grid">
      <label>
        <span className="setting-desc">
          Badge display{' '}
          <span
            className="setting-help"
            title={`Overrides the global user badge display for badges on this ${subject} only. Icon mode uses the platform image when one exists and falls back to text.`}
            aria-label={`Overrides the global user badge display for badges on this ${subject} only. Icon mode uses the platform image when one exists and falls back to text.`}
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
            onPatch({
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
        <DesignRangeInput
          min={85}
          max={135}
          step={5}
          value={Math.round(rule.scale * 100)}
          onChange={(e) => onPatch({ scale: Number(e.target.value) / 100 })}
        />
      </label>
    </div>

    <div className="option-grid">
      <label className="inline-check">
        <input
          type="checkbox"
          checked={rule.overrideNameColor}
          onChange={(e) => onPatch({ overrideNameColor: e.target.checked })}
        />
        <span>Custom username color</span>
      </label>
      {rule.overrideNameColor && (
        <>
          {!rule.nameRainbow && (
            <label>
              <span className="setting-desc">Username color</span>
              <input
                type="color"
                className="color-input"
                value={rule.nameColor}
                onChange={(e) => onPatch({ nameColor: e.target.value })}
              />
            </label>
          )}
          <label className="inline-check">
            <input
              type="checkbox"
              checked={rule.nameGradientEnabled}
              disabled={rule.nameRainbow}
              onChange={(e) => onPatch({ nameGradientEnabled: e.target.checked })}
            />
            <span>Gradient username</span>
          </label>
          {rule.nameGradientEnabled && !rule.nameRainbow && (
            <>
              <label>
                <span className="setting-desc">Gradient end color</span>
                <input
                  type="color"
                  className="color-input"
                  value={rule.nameColorEnd}
                  onChange={(e) => onPatch({ nameColorEnd: e.target.value })}
                />
              </label>
              <label className="range-row">
                <span>Gradient angle: {rule.nameGradientAngle}deg</span>
                <DesignRangeInput
                  min={0}
                  max={360}
                  value={rule.nameGradientAngle}
                  onChange={(e) => onPatch({ nameGradientAngle: Number(e.target.value) })}
                />
              </label>
            </>
          )}
          <label className="inline-check">
            <input
              type="checkbox"
              checked={rule.nameRainbow}
              onChange={(e) => onPatch({ nameRainbow: e.target.checked })}
            />
            <span>Animated rainbow username</span>
          </label>
          {(rule.nameRainbow || rule.nameGradientEnabled) && (
            <label className="range-row">
              <span>Name animation speed: {rule.nameRainbowSpeed}s</span>
              <DesignRangeInput
                min={1}
                max={20}
                step={0.5}
                value={rule.nameRainbowSpeed}
                onChange={(e) => onPatch({ nameRainbowSpeed: Number(e.target.value) })}
              />
            </label>
          )}
        </>
      )}
    </div>

    <div className="option-grid">
      <label className="inline-check">
        <input
          type="checkbox"
          checked={rule.overrideBubbleBg}
          onChange={(e) => onPatch({ overrideBubbleBg: e.target.checked })}
        />
        <span>Custom bubble fill</span>
      </label>
      {rule.overrideBubbleBg && (
        <>
          <label>
            <span className="setting-desc">Fill style</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={rule.bubbleFillMode}
              onChange={(e) =>
                onPatch({
                  bubbleFillMode: e.target.value as 'solid' | 'gradient'
                })
              }
            >
              <option value="solid">Solid</option>
              <option value="gradient">Gradient</option>
            </select>
          </label>
          <label>
            <span className="setting-desc">Bubble fill color</span>
            <input
              type="color"
              className="color-input"
              value={rule.bubbleBgColor}
              onChange={(e) => onPatch({ bubbleBgColor: e.target.value })}
            />
          </label>
          {rule.bubbleFillMode === 'gradient' && (
            <>
              <label>
                <span className="setting-desc">Gradient end color</span>
                <input
                  type="color"
                  className="color-input"
                  value={rule.bubbleBgColorEnd}
                  onChange={(e) => onPatch({ bubbleBgColorEnd: e.target.value })}
                />
              </label>
              <label className="range-row">
                <span>Gradient angle: {rule.bubbleGradientAngle}deg</span>
                <DesignRangeInput
                  min={0}
                  max={360}
                  value={rule.bubbleGradientAngle}
                  onChange={(e) => onPatch({ bubbleGradientAngle: Number(e.target.value) })}
                />
              </label>
            </>
          )}
          <label className="range-row">
            <span>Fill opacity: {Math.round(rule.bubbleBgOpacity * 100)}%</span>
            <DesignRangeInput
              min={10}
              max={100}
              value={Math.round(rule.bubbleBgOpacity * 100)}
              onChange={(e) => onPatch({ bubbleBgOpacity: Number(e.target.value) / 100 })}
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
          onChange={(e) => onPatch({ overrideBorder: e.target.checked })}
        />
        <span>Custom border highlight</span>
      </label>
      {rule.overrideBorder && (
        <>
          <label>
            <span className="setting-desc">Border style</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={rule.borderMode}
              onChange={(e) =>
                onPatch({
                  borderMode: e.target.value as RoleStyleRule['borderMode']
                })
              }
            >
              <option value="solid">Solid color</option>
              <option value="gradient">Gradient</option>
              <option value="rainbow">Animated rainbow</option>
            </select>
          </label>
          {rule.borderMode !== 'rainbow' && (
            <label>
              <span className="setting-desc">Border color</span>
              <input
                type="color"
                className="color-input"
                value={rule.borderColor}
                onChange={(e) => onPatch({ borderColor: e.target.value })}
              />
            </label>
          )}
          {rule.borderMode === 'gradient' && (
            <label>
              <span className="setting-desc">Border end color</span>
              <input
                type="color"
                className="color-input"
                value={rule.borderColorEnd}
                onChange={(e) => onPatch({ borderColorEnd: e.target.value })}
              />
            </label>
          )}
          <label className="range-row">
            <span>Border width: {rule.borderWidth}px</span>
            <DesignRangeInput
              min={1}
              max={12}
              value={rule.borderWidth}
              onChange={(e) => onPatch({ borderWidth: Number(e.target.value) })}
            />
          </label>
          {rule.borderMode !== 'solid' && (
            <>
              <label className="range-row">
                <span>Border loop speed: {rule.borderAnimationSpeed}s</span>
                <DesignRangeInput
                  min={1}
                  max={20}
                  step={0.5}
                  value={rule.borderAnimationSpeed}
                  onChange={(e) => onPatch({ borderAnimationSpeed: Number(e.target.value) })}
                />
              </label>
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={rule.borderAnimated}
                  onChange={(e) => onPatch({ borderAnimated: e.target.checked })}
                />
                <span>Loop border animation</span>
              </label>
            </>
          )}
        </>
      )}
    </div>

    <div className="option-grid">
      <label className="inline-check">
        <input
          type="checkbox"
          checked={rule.overrideTextColor}
          onChange={(e) => onPatch({ overrideTextColor: e.target.checked })}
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
            onChange={(e) => onPatch({ textColor: e.target.value })}
          />
        </label>
      )}
    </div>
  </>
);

export const RoleDesignerPanel: React.FC<RoleDesignerPanelProps> = ({
  roles,
  userRules,
  onUpdateRole,
  onResetAllRoles,
  onUpdateUserRule,
  onAddUserRule,
  onRemoveUserRule,
  onResetAllUserRules
}) => {
  const [activeRole, setActiveRole] = useState<ChatterRoleKey>('broadcaster');
  const [activeUserId, setActiveUserId] = useState<string>(userRules[0]?.id ?? '');
  const rule = roles[activeRole] ?? DEFAULT_ROLE_STYLES[activeRole];
  const meta = ROLE_ITEMS.find((r) => r.key === activeRole)!;

  useEffect(() => {
    if (userRules.length === 0) {
      if (activeUserId) setActiveUserId('');
      return;
    }
    if (!userRules.some((item) => item.id === activeUserId)) {
      setActiveUserId(userRules[0].id);
    }
  }, [userRules, activeUserId]);

  const activeUser = userRules.find((item) => item.id === activeUserId) ?? userRules[0] ?? null;
  const activeUserIndex = activeUser ? userRules.findIndex((item) => item.id === activeUser.id) : -1;

  function handleAddUserRule() {
    const id = onAddUserRule();
    if (id) setActiveUserId(id);
  }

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
          Customize how Streamers, Moderators, VIPs, Subscribers/Members, and Regular Viewers appear
          in your overlay, or hide specific roles. Use Custom Users below to style one specific
          username differently from their role.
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

        <StyleRuleEditor
          rule={rule}
          tagPlaceholder={activeRole.toUpperCase()}
          subject="role"
          onPatch={(patch) => onUpdateRole(activeRole, patch)}
        />
      </div>

      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <div>
            <h3>Custom Users</h3>
            <span className="setting-desc">
              Style specific usernames. {userRules.length} of {MAX_CUSTOM_USER_RULES} rules used.
            </span>
          </div>
          <div className="anim-action-row">
            {userRules.length > 0 && (
              <button type="button" className="btn" onClick={onResetAllUserRules}>
                Remove All
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleAddUserRule}
              disabled={userRules.length >= MAX_CUSTOM_USER_RULES}
            >
              + Add custom user
            </button>
          </div>
        </div>
        <p className="setting-desc" style={{ margin: 0 }}>
          A matching custom user rule overrides the role styling for that username. Add as many
          rules as you need; matching is case-insensitive and the @ prefix is optional.
        </p>

        {userRules.length === 0 ? (
          <p className="setting-desc" style={{ margin: 0 }}>
            No custom users yet. Press &ldquo;Add custom user&rdquo; to give a specific viewer,
            moderator, or bot their own look.
          </p>
        ) : (
          <div className="vector-list" role="list">
            {userRules.map((item, index) => {
              const selected = activeUser?.id === item.id;
              const label = item.userName.trim() || 'Unnamed user';
              return (
                <div
                  key={item.id}
                  role="listitem"
                  className={`vector-list-item ${selected ? 'is-active' : ''}`}
                >
                  <button
                    type="button"
                    className="vector-list-select"
                    aria-pressed={selected}
                    onClick={() => setActiveUserId(item.id)}
                  >
                    <span
                      className={`vector-list-dot ${item.enabled ? 'is-on' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="vector-list-name">
                      {index + 1}. {label}
                    </span>
                    <span className="vector-list-meta">
                      {item.enabled ? platformLabel(item.platform) : 'Disabled'}
                    </span>
                  </button>
                  <span className="vector-list-actions">
                    <button
                      type="button"
                      className="icon-action-btn"
                      aria-label={`Remove custom user ${label}`}
                      title={`Remove custom user ${label}`}
                      onClick={() => onRemoveUserRule(item.id)}
                    >
                      ×
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {activeUser && (
        <div className="studio-card">
          <div className="rail-title-row" style={{ marginBottom: 0 }}>
            <div>
              <h3 style={{ margin: 0 }}>
                {activeUser.userName.trim() || `Custom user ${activeUserIndex + 1}`}
              </h3>
              <span className="setting-desc">
                {platformLabel(activeUser.platform)}
                {activeUser.enabled ? '' : ' · rule disabled'}
              </span>
            </div>
            <button
              type="button"
              className="btn"
              onClick={() => onRemoveUserRule(activeUser.id)}
            >
              Remove custom user
            </button>
          </div>

          <div className="option-grid">
            <label>
              <span className="setting-desc">Username to customize</span>
              <input
                type="text"
                className="input"
                style={{ marginTop: '4px' }}
                maxLength={64}
                placeholder="e.g. Nightbot"
                value={activeUser.userName}
                onChange={(e) => onUpdateUserRule(activeUser.id, { userName: e.target.value })}
              />
            </label>
            <label>
              <span className="setting-desc">Match on</span>
              <select
                className="select"
                style={{ width: '100%', marginTop: '4px' }}
                value={activeUser.platform}
                onChange={(e) =>
                  onUpdateUserRule(activeUser.id, {
                    platform: e.target.value as CustomRulePlatform
                  })
                }
              >
                {PLATFORM_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="option-grid">
            <label className="inline-check">
              <input
                type="checkbox"
                checked={activeUser.enabled}
                onChange={(e) => onUpdateUserRule(activeUser.id, { enabled: e.target.checked })}
              />
              <span>Enable this custom user rule</span>
            </label>
          </div>

          <StyleRuleEditor
            rule={activeUser}
            tagPlaceholder={activeUser.userName.trim().toUpperCase() || 'CUSTOM'}
            subject="user"
            onPatch={(patch) => onUpdateUserRule(activeUser.id, patch)}
          />
        </div>
      )}
    </div>
  );
};
