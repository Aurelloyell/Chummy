import {
  HubThemeConfig,
  HubThemePreset,
  HubUiMode,
  PinnedChatSettings
} from './types.js';

export const HUB_THEME_PRESETS: Record<Exclude<HubThemePreset, 'custom'>, HubThemeConfig> = {
  dark: {
    preset: 'dark',
    canvas: '#0e1116',
    surface: '#151a22',
    elevated: '#1c222d',
    hover: '#232b38',
    border: '#2a3240',
    borderStrong: '#3b4659',
    text: '#f3f4f6',
    muted: '#a8b2c1',
    accent: '#f59e0b',
    accentHover: '#fbbf24',
    accentInk: '#0e1116'
  },
  light: {
    preset: 'light',
    canvas: '#f4f6fa',
    surface: '#ffffff',
    elevated: '#eef2f7',
    hover: '#e3e9f1',
    border: '#d7dee8',
    borderStrong: '#b8c3d2',
    text: '#111827',
    muted: '#556070',
    accent: '#b45309',
    accentHover: '#92400e',
    accentInk: '#ffffff'
  },
  midnight: {
    preset: 'midnight',
    canvas: '#070b16',
    surface: '#0d1424',
    elevated: '#121c31',
    hover: '#1a2740',
    border: '#21304b',
    borderStrong: '#31476b',
    text: '#eef4ff',
    muted: '#96a7c4',
    accent: '#38bdf8',
    accentHover: '#7dd3fc',
    accentInk: '#04121f'
  },
  forest: {
    preset: 'forest',
    canvas: '#0b1210',
    surface: '#101b17',
    elevated: '#16241f',
    hover: '#1d3029',
    border: '#263c33',
    borderStrong: '#355548',
    text: '#effaf4',
    muted: '#a0b9ad',
    accent: '#34d399',
    accentHover: '#6ee7b7',
    accentInk: '#052e22'
  },
  paper: {
    preset: 'paper',
    canvas: '#f3eee4',
    surface: '#fffaf2',
    elevated: '#f0e8da',
    hover: '#e7dcc9',
    border: '#d8cbb6',
    borderStrong: '#c0ae92',
    text: '#2b241c',
    muted: '#6b5d4c',
    accent: '#9a3412',
    accentHover: '#7c2d12',
    accentInk: '#fff7ed'
  }
};

export const DEFAULT_HUB_THEME: HubThemeConfig = { ...HUB_THEME_PRESETS.dark };
export const DEFAULT_HUB_UI: HubUiMode = 'choom';

export function sanitizeHubUi(value: unknown): HubUiMode {
  return value === 'chum' ? 'chum' : DEFAULT_HUB_UI;
}

export const DEFAULT_PINNED_CHAT: PinnedChatSettings = {
  backgroundColor: '#0b0f14',
  backgroundOpacity: 0.78,
  chatColor: '#151b24',
  chatOpacity: 0.88,
  textColor: '#f3f4f6',
  accentColor: '#f59e0b',
  fontSize: 14,
  width: 420,
  height: 520,
  shortcut: 'Ctrl+Alt+M',
  seamless: false
};

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value.trim());
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  return isHexColor(value) ? value.trim().toLowerCase() : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function sanitizeHubTheme(raw?: Partial<HubThemeConfig>): HubThemeConfig {
  if (!raw || Object.keys(raw).length === 0) {
    return { ...DEFAULT_HUB_THEME };
  }

  const preset = raw.preset;
  if (
    preset === 'dark' ||
    preset === 'light' ||
    preset === 'midnight' ||
    preset === 'forest' ||
    preset === 'paper'
  ) {
    return { ...HUB_THEME_PRESETS[preset] };
  }

  const fallback = DEFAULT_HUB_THEME;
  return {
    preset: 'custom',
    canvas: sanitizeHexColor(raw?.canvas, fallback.canvas),
    surface: sanitizeHexColor(raw?.surface, fallback.surface),
    elevated: sanitizeHexColor(raw?.elevated, fallback.elevated),
    hover: sanitizeHexColor(raw?.hover, fallback.hover),
    border: sanitizeHexColor(raw?.border, fallback.border),
    borderStrong: sanitizeHexColor(raw?.borderStrong, fallback.borderStrong),
    text: sanitizeHexColor(raw?.text, fallback.text),
    muted: sanitizeHexColor(raw?.muted, fallback.muted),
    accent: sanitizeHexColor(raw?.accent, fallback.accent),
    accentHover: sanitizeHexColor(raw?.accentHover, fallback.accentHover),
    accentInk: sanitizeHexColor(raw?.accentInk, fallback.accentInk)
  };
}

export function sanitizePinnedChat(raw?: Partial<PinnedChatSettings>): PinnedChatSettings {
  const fallback = DEFAULT_PINNED_CHAT;
  const opacity = (value: unknown, base: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? clamp(value, 0, 1)
      : base;
  const dimension = (value: unknown, base: number, max: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? clamp(Math.round(value), 240, max)
      : base;

  return {
    backgroundColor: sanitizeHexColor(raw?.backgroundColor, fallback.backgroundColor),
    backgroundOpacity: opacity(raw?.backgroundOpacity, fallback.backgroundOpacity),
    chatColor: sanitizeHexColor(raw?.chatColor, fallback.chatColor),
    chatOpacity: opacity(raw?.chatOpacity, fallback.chatOpacity),
    textColor: sanitizeHexColor(raw?.textColor, fallback.textColor),
    accentColor: sanitizeHexColor(raw?.accentColor, fallback.accentColor),
    fontSize:
      typeof raw?.fontSize === 'number' && Number.isFinite(raw.fontSize)
        ? clamp(Math.round(raw.fontSize), 10, 28)
        : fallback.fontSize,
    width: dimension(raw?.width, fallback.width, 1600),
    height: dimension(raw?.height, fallback.height, 10000),
    shortcut:
      typeof raw?.shortcut === 'string' && raw.shortcut.trim()
        ? raw.shortcut.trim().slice(0, 48)
        : fallback.shortcut,
    seamless: typeof raw?.seamless === 'boolean' ? raw.seamless : fallback.seamless
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const normalized = sanitizeHexColor(hex, '#000000').replace('#', '');
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((c) => c + c)
          .join('')
      : normalized;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

/**
 * Base wash painted behind the pinned chat. The browser surface of a
 * Picture-in-Picture window is opaque, so the opacity sliders blend the chat
 * layers against this wash instead of the desktop.
 */
export function pinnedChatBackdrop(settings: PinnedChatSettings): string {
  // Keep the window backdrop near-neutral so the two opacity sliders have a
  // visible effect. The selected colors are painted by the chat layers above
  // this wash, not baked into the wash itself.
  const glow = hexToRgba(settings.accentColor, settings.seamless ? 0.12 : 0.18);
  return `radial-gradient(120% 82% at 50% -12%, ${glow}, transparent 62%), linear-gradient(165deg, #1a212b 0%, #0b0f15 100%)`;
}

export function hubThemeCssVariables(theme: HubThemeConfig): Record<string, string> {
  return {
    '--bg-canvas': theme.canvas,
    '--bg-surface': theme.surface,
    '--bg-elevated': theme.elevated,
    '--bg-hover': theme.hover,
    '--border-hairline': theme.border,
    '--border-strong': theme.borderStrong,
    '--ink-primary': theme.text,
    '--ink-secondary': theme.muted,
    '--accent-amber': theme.accent,
    '--accent-amber-hover': theme.accentHover,
    '--accent-ink': theme.accentInk
  };
}

export function isLightHubTheme(theme: HubThemeConfig): boolean {
  const hex = theme.canvas.replace('#', '');
  const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  if (![r, g, b].every(Number.isFinite)) return false;
  return (r * 299 + g * 587 + b * 114) / 1000 > 150;
}
