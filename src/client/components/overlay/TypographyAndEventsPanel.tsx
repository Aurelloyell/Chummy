import React from 'react';
import { sanitizePlatformBadgeLogo } from '../../../shared/platformBadges';
import {
  AvatarDisplayMode,
  BadgeDisplayMode,
  OverlayDesignConfig,
  OverlaySettings,
  TypographyDesignConfig
} from '../../../shared/types';

interface TypographyAndEventsPanelProps {
  overlay: OverlaySettings;
  onUpdateOverlay: (patch: Partial<OverlaySettings>) => void;
  onUpdateDesign: (patch: Partial<OverlayDesignConfig>) => void;
  onUpdateTypography: (patch: Partial<TypographyDesignConfig>) => void;
}

const Hint: React.FC<{ text: string }> = ({ text }) => (
  <span className="setting-help" title={text} aria-label={text} role="img">
    ?
  </span>
);

const MAX_LOGO_UPLOAD_BYTES = 300_000;

const CustomLogoField: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => {
  const isUpload = value.startsWith('data:');
  const preview = sanitizePlatformBadgeLogo(value);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || file.size > MAX_LOGO_UPLOAD_BYTES) return;
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
    const clean = sanitizePlatformBadgeLogo(dataUrl);
    if (clean) onChange(clean);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <span className="setting-desc">{label}</span>
      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          className="input"
          style={{ flex: '1 1 150px', minWidth: 0 }}
          value={isUpload ? '' : value}
          placeholder={isUpload ? 'Uploaded logo' : 'https://example.com/logo.png'}
          onChange={(e) => onChange(e.target.value)}
        />
        <label className="btn" style={{ cursor: 'pointer' }}>
          Upload
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            style={{ display: 'none' }}
            onChange={handleUpload}
          />
        </label>
        {value && (
          <button type="button" className="btn" onClick={() => onChange('')}>
            Clear
          </button>
        )}
      </div>
      {preview && (
        <img
          src={preview}
          alt={`${label} preview`}
          style={{ width: 18, height: 18, objectFit: 'contain' }}
        />
      )}
    </div>
  );
};

export const TypographyAndEventsPanel: React.FC<TypographyAndEventsPanelProps> = ({
  overlay,
  onUpdateOverlay,
  onUpdateTypography
}) => {
  const { design } = overlay;
  const { typography } = design;

  return (
    <div className="studio-section-stack">
      <div className="studio-card">
        <h3>Typography &amp; Text</h3>
        <div className="option-grid">
          <label>
            <span className="setting-desc">Font family</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={typography.fontPreset}
              onChange={(e) =>
                onUpdateTypography({
                  fontPreset: e.target.value as TypographyDesignConfig['fontPreset']
                })
              }
            >
              <option value="sans">Clean Sans (Plus Jakarta)</option>
              <option value="rounded">Rounded (Nunito)</option>
              <option value="mono">Monospace (IBM Plex Mono)</option>
              <option value="serif">Serif (Merriweather)</option>
              <option value="pixel">Pixel (Press Start 2P)</option>
              <option value="custom">Custom Google Font</option>
            </select>
          </label>

          {typography.fontPreset === 'custom' && (
            <label>
              <span className="setting-desc">Google Font name</span>
              <input
                type="text"
                className="input"
                style={{ marginTop: '4px' }}
                placeholder="e.g. Fredoka, Space Grotesk"
                value={typography.customFontName}
                onChange={(e) => onUpdateTypography({ customFontName: e.target.value })}
              />
            </label>
          )}

          <label className="range-row">
            <span>Font size: {typography.fontSize}px</span>
            <input
              type="range"
              min={11}
              max={34}
              value={typography.fontSize}
              onChange={(e) => onUpdateTypography({ fontSize: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Emote scale: {typography.emoteScale.toFixed(2)}em</span>
            <input
              type="range"
              min={10}
              max={26}
              value={Math.round(typography.emoteScale * 10)}
              onChange={(e) =>
                onUpdateTypography({ emoteScale: Number(e.target.value) / 10 })
              }
            />
          </label>
          <label>
            <span className="setting-desc">Message text color</span>
            <input
              type="color"
              className="color-input"
              value={typography.textColor}
              onChange={(e) => onUpdateTypography({ textColor: e.target.value })}
            />
          </label>
          <label>
            <span className="setting-desc">Author color mode</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={typography.authorColorMode}
              onChange={(e) =>
                onUpdateTypography({
                  authorColorMode: e.target.value as 'user' | 'custom'
                })
              }
            >
              <option value="user">Per-user / platform color</option>
              <option value="custom">Uniform custom color</option>
            </select>
          </label>
          {typography.authorColorMode === 'custom' && (
            <label>
              <span className="setting-desc">Author color</span>
              <input
                type="color"
                className="color-input"
                value={typography.authorCustomColor}
                onChange={(e) => onUpdateTypography({ authorCustomColor: e.target.value })}
              />
            </label>
          )}
        </div>

        <div className="option-grid" style={{ marginTop: '6px' }}>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={typography.textOutline}
              onChange={(e) => onUpdateTypography({ textOutline: e.target.checked })}
            />
            <span>1px text outline</span>
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={typography.textShadow}
              onChange={(e) => onUpdateTypography({ textShadow: e.target.checked })}
            />
            <span>Text drop shadow</span>
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={typography.authorBold}
              onChange={(e) => onUpdateTypography({ authorBold: e.target.checked })}
            />
            <span>Bold usernames</span>
          </label>
        </div>
      </div>

      <div className="studio-card">
        <h3>Visible Elements &amp; Avatars</h3>
        <p className="setting-desc studio-note">
          Turn each part of the message row on or off. Elements with both an image and a text
          form can use either one independently.
        </p>
        <div className="option-grid">
          <label className="inline-check">
            <input
              type="checkbox"
              checked={overlay.showPlatformBadge}
              onChange={(e) => onUpdateOverlay({ showPlatformBadge: e.target.checked })}
            />
            <span>
              Platform badge{' '}
              <Hint text="Shows which platform the message came from. Pick the platform logo icon or the YT / TW text badge." />
            </span>
          </label>
          {overlay.showPlatformBadge && (
            <label>
              <span className="setting-desc">Platform badge display</span>
              <select
                className="select"
                style={{ width: '100%', marginTop: '4px' }}
                value={overlay.platformBadgeStyle}
                onChange={(e) =>
                  onUpdateOverlay({
                    platformBadgeStyle: e.target.value as OverlaySettings['platformBadgeStyle']
                  })
                }
              >
                <option value="text">Chummy text (YT / TW)</option>
                <option value="logo">Chummy platform icon</option>
                <option value="custom">Custom logo</option>
              </select>
            </label>
          )}
          {overlay.showPlatformBadge && overlay.platformBadgeStyle === 'custom' && (
            <>
              <CustomLogoField
                label="YouTube custom logo"
                value={overlay.platformBadgeCustomYouTube}
                onChange={(value) => onUpdateOverlay({ platformBadgeCustomYouTube: value })}
              />
              <CustomLogoField
                label="Twitch custom logo"
                value={overlay.platformBadgeCustomTwitch}
                onChange={(value) => onUpdateOverlay({ platformBadgeCustomTwitch: value })}
              />
              <p className="setting-desc studio-note">
                Upload a PNG, JPG, WebP, GIF, or SVG up to 300 KB, or paste an HTTPS image URL.
                Missing or invalid logos fall back to the Chummy text badge.
              </p>
            </>
          )}
          <label className="inline-check">
            <input
              type="checkbox"
              checked={overlay.showChannelTag}
              onChange={(e) => onUpdateOverlay({ showChannelTag: e.target.checked })}
            />
            <span>Channel label tag</span>
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={overlay.showBadges}
              onChange={(e) => onUpdateOverlay({ showBadges: e.target.checked })}
            />
            <span>
              User badges{' '}
              <Hint text="Twitch and YouTube role or membership badges. Auto uses the platform image when available and falls back to a built-in role icon, so icon mode always has artwork. Text label always uses the readable label." />
            </span>
          </label>
          {overlay.showBadges && (
            <label>
              <span className="setting-desc">User badge display</span>
              <select
                className="select"
                style={{ width: '100%', marginTop: '4px' }}
                value={overlay.badgeDisplayMode}
                onChange={(e) =>
                  onUpdateOverlay({
                    badgeDisplayMode: e.target.value as BadgeDisplayMode
                  })
                }
              >
                <option value="auto">Auto: icon when available</option>
                <option value="icon">Icon only, text fallback</option>
                <option value="text">Text label only</option>
              </select>
            </label>
          )}
          <label className="inline-check">
            <input
              type="checkbox"
              checked={overlay.showTimestamps}
              onChange={(e) => onUpdateOverlay({ showTimestamps: e.target.checked })}
            />
            <span>Timestamps</span>
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={overlay.showAvatars}
              onChange={(e) => onUpdateOverlay({ showAvatars: e.target.checked })}
            />
            <span>
              User avatars{' '}
              <Hint text="Profile image fetches the chatter avatar. Initials text always uses the colored first-letter fallback, which is lighter on bandwidth and stays consistent across platforms." />
            </span>
          </label>
          {overlay.showAvatars && (
            <label>
              <span className="setting-desc">Avatar display</span>
              <select
                className="select"
                style={{ width: '100%', marginTop: '4px' }}
                value={overlay.avatarDisplayMode}
                onChange={(e) =>
                  onUpdateOverlay({
                    avatarDisplayMode: e.target.value as AvatarDisplayMode
                  })
                }
              >
                <option value="image">Profile image</option>
                <option value="initials">Initials text</option>
              </select>
            </label>
          )}
        </div>

        {overlay.showAvatars && (
          <div className="option-grid" style={{ marginTop: '6px' }}>
            <label className="range-row">
              <span>Avatar size: {overlay.avatarSize}px</span>
              <input
                type="range"
                min={14}
                max={42}
                value={overlay.avatarSize}
                onChange={(e) => onUpdateOverlay({ avatarSize: Number(e.target.value) })}
              />
            </label>
            <label className="range-row">
              <span>Avatar radius: {overlay.avatarRadius}px</span>
              <input
                type="range"
                min={0}
                max={999}
                value={Math.min(24, overlay.avatarRadius)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateOverlay({ avatarRadius: val >= 24 ? 999 : val });
                }}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
};
