import { describe, expect, it } from 'vitest';
import { mergeAppSettings } from '../src/server/configStore.js';
import { renderOverlayHtml } from '../src/server/overlayHtml.js';
import {
  DEFAULT_HUB_THEME,
  DEFAULT_PINNED_CHAT,
  HUB_THEME_PRESETS,
  hexToRgba,
  hubThemeCssVariables,
  isLightHubTheme,
  pinnedChatBackdrop,
  sanitizeHubTheme,
  sanitizePinnedChat
} from '../src/shared/appearancePresets.js';
import {
  badgeIconForRole,
  BADGE_ICON_DATA_URIS,
  resolveBadgeIcon
} from '../src/shared/badgeIcons.js';
import {
  DEFAULT_PIN_SHORTCUT,
  eventMatchesShortcut,
  formatShortcut,
  normalizeShortcut,
  shortcutFromKeyboardEvent
} from '../src/shared/shortcuts.js';
import {
  customPlatformBadgeLogo,
  platformBadgeLogosFromSettings,
  PLATFORM_BADGE_NAME,
  PLATFORM_BADGE_TEXT,
  PLATFORM_LOGO_PATHS,
  sanitizePlatformBadgeLogo,
  sanitizePlatformBadgeStyle
} from '../src/shared/platformBadges.js';
import { displayAuthorName } from '../src/shared/authorFormat.js';

type RawSettings = Parameters<typeof mergeAppSettings>[0];

function rawSettings(value: unknown): RawSettings {
  return value as RawSettings;
}

describe('Hub theme presets', () => {
  it('resolves named presets and keeps their colors intact', () => {
    for (const preset of Object.keys(HUB_THEME_PRESETS) as Array<keyof typeof HUB_THEME_PRESETS>) {
      expect(sanitizeHubTheme({ preset })).toEqual(HUB_THEME_PRESETS[preset]);
    }
    expect(sanitizeHubTheme({ preset: 'dark' }).canvas).toBe(DEFAULT_HUB_THEME.canvas);
  });

  it('sanitizes custom colors and falls back for invalid values', () => {
    const theme = sanitizeHubTheme({
      preset: 'custom',
      canvas: '#ABCDEF',
      accent: 'not-a-color',
      text: '#111'
    });

    expect(theme.preset).toBe('custom');
    expect(theme.canvas).toBe('#abcdef');
    expect(theme.accent).toBe(DEFAULT_HUB_THEME.accent);
    expect(theme.text).toBe('#111');
  });

  it('exports every CSS variable the hub consumes', () => {
    const vars = hubThemeCssVariables(HUB_THEME_PRESETS.light);
    expect(vars['--bg-canvas']).toBe(HUB_THEME_PRESETS.light.canvas);
    expect(vars['--accent-amber']).toBe(HUB_THEME_PRESETS.light.accent);
    expect(vars['--ink-primary']).toBe(HUB_THEME_PRESETS.light.text);
    expect(isLightHubTheme(HUB_THEME_PRESETS.light)).toBe(true);
    expect(isLightHubTheme(HUB_THEME_PRESETS.dark)).toBe(false);
  });

  it('converts hex colors to rgba with clamped alpha', () => {
    expect(hexToRgba('#ff0000', 0.5)).toBe('rgba(255, 0, 0, 0.5)');
    expect(hexToRgba('#0f0', 4)).toBe('rgba(0, 255, 0, 1)');
  });
});

describe('Pinned chat settings', () => {
  it('clamps dimensions, opacity, font size, and keeps the shortcut', () => {
    const pinned = sanitizePinnedChat({
      width: 99999,
      height: 10,
      backgroundOpacity: -1,
      chatOpacity: 2,
      fontSize: 99,
      shortcut: 'Alt+P'
    });

    expect(pinned.width).toBe(1600);
    expect(pinned.height).toBe(240);
    expect(pinned.backgroundOpacity).toBe(0);
    expect(pinned.chatOpacity).toBe(1);
    expect(pinned.fontSize).toBe(28);
    expect(pinned.shortcut).toBe('Alt+P');
  });

  it('uses defaults when values are missing', () => {
    expect(sanitizePinnedChat({})).toEqual(DEFAULT_PINNED_CHAT);
    expect(DEFAULT_PINNED_CHAT.seamless).toBe(false);
  });

  it('keeps the seamless toggle and builds a themed window wash', () => {
    expect(sanitizePinnedChat({ seamless: true }).seamless).toBe(true);
    expect(sanitizePinnedChat({ seamless: 'yes' as unknown as boolean }).seamless).toBe(false);

    const wash = pinnedChatBackdrop({ ...DEFAULT_PINNED_CHAT, seamless: true });
    expect(wash).toContain('radial-gradient');
    expect(wash).toContain('rgba(245, 158, 11');
  });

  it('allows tall pinned windows without clipping the vertical size', () => {
    expect(sanitizePinnedChat({ height: 2160 }).height).toBe(2160);
    expect(sanitizePinnedChat({ height: 99999 }).height).toBe(10000);
  });
});

describe('Platform badge customization', () => {
  it('accepts HTTPS logos and bounded image data URIs only', () => {
    expect(sanitizePlatformBadgeLogo('https://cdn.example.com/logo.png')).toBe(
      'https://cdn.example.com/logo.png'
    );
    expect(
      sanitizePlatformBadgeLogo('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==')
    ).toContain('data:image/png;base64,');
    expect(sanitizePlatformBadgeLogo('http://cdn.example.com/logo.png')).toBe('');
    expect(sanitizePlatformBadgeLogo('javascript:alert(1)')).toBe('');
    expect(sanitizePlatformBadgeLogo('')).toBe('');
  });

  it('normalizes styles and falls back when a custom logo is absent', () => {
    expect(sanitizePlatformBadgeStyle('logo')).toBe('logo');
    expect(sanitizePlatformBadgeStyle('custom')).toBe('custom');
    expect(sanitizePlatformBadgeStyle('bogus')).toBe('text');
    expect(customPlatformBadgeLogo('twitch', 'custom', {})).toBeNull();
    expect(
      customPlatformBadgeLogo('twitch', 'custom', {
        twitch: 'https://cdn.example.com/twitch.png'
      })
    ).toBe('https://cdn.example.com/twitch.png');
    expect(
      customPlatformBadgeLogo('twitch', 'logo', { twitch: 'https://cdn.example.com/t.png' })
    ).toBeNull();
  });

  it('ships YouTube and Twitch badge metadata and custom logos', () => {
    expect(PLATFORM_BADGE_TEXT.youtube).toBe('YT');
    expect(PLATFORM_BADGE_TEXT.twitch).toBe('TW');
    expect(PLATFORM_BADGE_NAME.youtube).toBe('YouTube');
    expect(PLATFORM_BADGE_NAME.twitch).toBe('Twitch');
    expect(PLATFORM_LOGO_PATHS.youtube.length).toBeGreaterThan(20);
    expect(PLATFORM_LOGO_PATHS.twitch.length).toBeGreaterThan(20);

    const logos = platformBadgeLogosFromSettings({
      platformBadgeCustomTwitch: 'https://cdn.example.com/twitch.png',
      platformBadgeCustomYouTube: 'javascript:alert(1)'
    });
    expect(logos.twitch).toBe('https://cdn.example.com/twitch.png');
    expect(sanitizePlatformBadgeLogo(logos.youtube)).toBe('');
    expect(customPlatformBadgeLogo('twitch', 'custom', logos)).toBe(
      'https://cdn.example.com/twitch.png'
    );
    expect(customPlatformBadgeLogo('youtube', 'custom', logos)).toBeNull();
  });

  it('drops legacy Kick and TikTok overlay fields from settings', () => {
    const settings = mergeAppSettings(
      rawSettings({
        overlay: {
          platformBadgeStyle: 'custom',
          platformBadgeCustomKick: 'https://cdn.example.com/kick.png',
          platformBadgeCustomTiktok: 'https://cdn.example.com/tiktok.png',
          platformBadgeCustomTwitch: 'https://cdn.example.com/twitch.png'
        }
      })
    );

    expect('platformBadgeCustomKick' in settings.overlay).toBe(false);
    expect('platformBadgeCustomTiktok' in settings.overlay).toBe(false);
    expect(settings.overlay.platformBadgeCustomTwitch).toBe(
      'https://cdn.example.com/twitch.png'
    );
  });

  it('sanitizes custom platform logos and the YouTube @ prefix through settings', () => {
    const settings = mergeAppSettings(
      rawSettings({
        overlay: {
          platformBadgeStyle: 'custom',
          platformBadgeCustomYouTube: 'javascript:alert(1)',
          platformBadgeCustomTwitch: 'https://cdn.example.com/twitch.png',
          design: { bubble: { metaShowAtPrefix: true } }
        }
      })
    );

    expect(settings.overlay.platformBadgeStyle).toBe('custom');
    expect(settings.overlay.platformBadgeCustomYouTube).toBe('');
    expect(settings.overlay.platformBadgeCustomTwitch).toBe(
      'https://cdn.example.com/twitch.png'
    );
    expect(settings.overlay.design.bubble.metaShowAtPrefix).toBe(true);
    expect(mergeAppSettings(rawSettings({})).overlay.design.bubble.metaShowAtPrefix).toBe(true);
    expect(
      mergeAppSettings(rawSettings({ overlay: { design: { bubble: { metaShowAtPrefix: false } } } }))
        .overlay.design.bubble.metaShowAtPrefix
    ).toBe(false);
  });
});

describe('Author display formatting', () => {
  it('normalizes YouTube handles without duplicating the @ prefix', () => {
    expect(displayAuthorName('@luvsicx', 'youtube', true)).toBe('@luvsicx');
    expect(displayAuthorName('luvsicx', 'youtube', true)).toBe('@luvsicx');
    expect(displayAuthorName('@luvsicx', 'youtube', false)).toBe('luvsicx');
    expect(displayAuthorName('@@luvsicx', 'youtube', false)).toBe('luvsicx');
  });

  it('leaves Twitch logins untouched', () => {
    expect(displayAuthorName('modfan', 'twitch', true)).toBe('modfan');
    expect(displayAuthorName('modfan', 'twitch', false)).toBe('modfan');
  });
});

describe('Shortcut utilities', () => {
  it('normalizes modifier order and key casing', () => {
    expect(normalizeShortcut('alt+ctrl+m')).toBe(DEFAULT_PIN_SHORTCUT);
    expect(normalizeShortcut('shift + ctrl + k')).toBe('Ctrl+Shift+K');
    expect(formatShortcut('Ctrl+Alt+M')).toBe('Ctrl + Alt + M');
    expect(normalizeShortcut('')).toBe(DEFAULT_PIN_SHORTCUT);
  });

  it('records shortcuts from keyboard events and ignores modifier-only presses', () => {
    expect(
      shortcutFromKeyboardEvent({
        key: 'm',
        ctrlKey: true,
        altKey: true,
        shiftKey: false,
        metaKey: false
      })
    ).toBe('Ctrl+Alt+M');

    expect(
      shortcutFromKeyboardEvent({
        key: 'Control',
        ctrlKey: true,
        altKey: false,
        shiftKey: false,
        metaKey: false
      })
    ).toBeNull();

    expect(
      shortcutFromKeyboardEvent({
        key: 'Escape',
        ctrlKey: false,
        altKey: false,
        shiftKey: false,
        metaKey: false
      })
    ).toBeNull();
  });

  it('matches events against the stored shortcut', () => {
    const event = {
      key: 'M',
      ctrlKey: true,
      altKey: true,
      shiftKey: false,
      metaKey: false
    };
    expect(eventMatchesShortcut(event, 'Ctrl+Alt+M')).toBe(true);
    expect(eventMatchesShortcut(event, 'Ctrl+Alt+K')).toBe(false);
    expect(eventMatchesShortcut({ ...event, ctrlKey: false }, 'Ctrl+Alt+M')).toBe(false);
  });
});

describe('Badge icons', () => {
  it('provides artwork for every role and prefers platform images', () => {
    expect(badgeIconForRole('moderator')).toContain('data:image/svg+xml');
    expect(BADGE_ICON_DATA_URIS.broadcaster).toContain('data:image/svg+xml');
    expect(
      resolveBadgeIcon({
        label: 'Moderator',
        role: 'moderator',
        iconUrl: 'https://example.com/badge.png'
      })
    ).toBe('https://example.com/badge.png');
    expect(resolveBadgeIcon({ label: 'VIP', role: 'vip' })).toBe(BADGE_ICON_DATA_URIS.vip);
  });
});

describe('Settings migration', () => {
  it('adds hub theme, pinned chat, and colon defaults to older configs', () => {
    const settings = mergeAppSettings(
      rawSettings({
        pollIntervalSeconds: 45,
        overlay: {
          maxMessages: 20
        }
      })
    );

    expect(settings.pollIntervalSeconds).toBe(45);
    expect(settings.hubTheme.preset).toBe('dark');
    expect(settings.pinnedChat.shortcut).toBe(DEFAULT_PIN_SHORTCUT);
    expect(settings.overlay.design.bubble.metaShowColon).toBe(true);
  });

  it('preserves an explicitly disabled colon in the overlay render config', () => {
    const settings = mergeAppSettings(
      rawSettings({
        overlay: {
          design: {
            bubble: {
              metaShowColon: false
            }
          }
        }
      })
    );

    expect(settings.overlay.design.bubble.metaShowColon).toBe(false);
    const html = renderOverlayHtml(settings.overlay, { channelsFilter: null, mode: 'all' });
    expect(html).toContain('"showAuthorColon":false');
  });

  it('clamps persisted pill rotation and drops non-finite values', () => {
    const finite = mergeAppSettings(
      rawSettings({ overlay: { design: { bubble: { metaBubbleRotation: 400 } } } })
    );
    const broken = mergeAppSettings(
      rawSettings({
        overlay: { design: { bubble: { metaBubbleRotation: Number.NaN } } }
      })
    );

    expect(finite.overlay.design.bubble.metaBubbleRotation).toBe(180);
    expect(broken.overlay.design.bubble.metaBubbleRotation).toBe(0);
  });
});
