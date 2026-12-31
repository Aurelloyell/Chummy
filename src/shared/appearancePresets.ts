import {
  ChatFeedEnterAnimation,
  ChatFeedFontPreset,
  ChatFeedLayout,
  ChatFeedMessageStyle,
  ChatFeedMode,
  ChatFeedPopupSettings,
  ChatFeedProfile,
  ChatFeedTimeFormat,
  HubThemeConfig,
  HubThemePreset,
  HubUiMode,
  PinnedChatSettings
} from './types.js';
import {
  DEFAULT_CHAT_FEED_GHOST_SHORTCUT,
  DEFAULT_CHAT_FEED_LOCK_SHORTCUT,
  DEFAULT_CHAT_FEED_OPACITY_SHORTCUT,
  DEFAULT_CHAT_FEED_SHORTCUT
} from './shortcuts.js';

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
  chatContentOpacity: 1,
  textColor: '#f3f4f6',
  accentColor: '#f59e0b',
  borderWidth: 0,
  borderColor: '#f59e0b',
  borderOpacity: 1,
  cornerRadius: 0,
  fontSize: 14,
  width: 420,
  height: 520,
  shortcut: 'Ctrl+Alt+M',
  lockShortcut: 'Ctrl+Alt+L',
  findShortcut: 'Ctrl+Alt+P',
  findUsesFeedShortcut: false,
  locked: false,
  seamless: false
};

export const DEFAULT_CHAT_FEED_POPUP: ChatFeedPopupSettings = {
  width: 360,
  height: 480,
  fontSize: 13,
  backgroundColor: '#0b0f14',
  backgroundOpacity: 0.88,
  contentOpacity: 1,
  textColor: '#f3f4f6',
  accentColor: '#f59e0b',
  borderWidth: 1,
  borderColor: '#f59e0b',
  borderOpacity: 1,
  cornerRadius: 12,
  alwaysOnTop: true,
  showTimestamps: true,
  maxMessages: 80,
  shortcut: DEFAULT_CHAT_FEED_SHORTCUT,
  lockShortcut: DEFAULT_CHAT_FEED_LOCK_SHORTCUT,
  opacityShortcut: DEFAULT_CHAT_FEED_OPACITY_SHORTCUT,
  ghostShortcut: DEFAULT_CHAT_FEED_GHOST_SHORTCUT,
  locked: false,
  layout: 'combined',
  ghostMode: false,
  keywords: [],
  keywordFilterEnabled: false,
  mentionsOnly: false,
  fontPreset: 'sans',
  messageStyle: 'cards',
  messageColor: '#ffffff',
  messageOpacity: 0.05,
  messageBorderColor: '#ffffff',
  messageBorderOpacity: 0.07,
  messageBorderWidth: 1,
  messageCornerRadius: 8,
  messageGap: 6,
  messagePaddingX: 8,
  messagePaddingY: 6,
  highlightEvents: true,
  showAvatars: false,
  avatarDisplayMode: 'image',
  avatarSize: 22,
  avatarRadius: 14,
  showPlatform: true,
  showChannel: true,
  showRoleTags: true,
  showBadges: false,
  timeFormat: 'locale',
  enterAnimation: 'fade',
  animationDurationMs: 220,
  backdropBlur: 0,
  chromeOpacity: 0.78
};

export interface ChatFeedPreset {
  id: string;
  name: string;
  description: string;
  settings: Partial<ChatFeedPopupSettings>;
}

/**
 * One-click looks for the floating chat feed monitor. Presets only carry
 * appearance fields; the dashboard keeps the user's saved window size,
 * shortcut and always-on-top choice when applying one.
 */
export const CHAT_FEED_PRESETS: ChatFeedPreset[] = [
  {
    id: 'midnight',
    name: 'Midnight Cards',
    description: 'Balanced dark cards with avatars and soft metadata badges.',
    settings: {
      fontSize: 13,
      backgroundColor: '#0b0f14',
      backgroundOpacity: 0.88,
      textColor: '#f3f4f6',
      accentColor: '#f59e0b',
      borderWidth: 1,
      borderColor: '#f59e0b',
      borderOpacity: 0.6,
      cornerRadius: 12,
      fontPreset: 'sans',
      messageStyle: 'cards',
      messageColor: '#ffffff',
      messageOpacity: 0.05,
      messageBorderColor: '#ffffff',
      messageBorderOpacity: 0.07,
      messageBorderWidth: 1,
      messageCornerRadius: 8,
      messageGap: 6,
      messagePaddingX: 8,
      messagePaddingY: 6,
      highlightEvents: true,
      showAvatars: true,
      avatarDisplayMode: 'image',
      avatarSize: 22,
      avatarRadius: 14,
      showPlatform: true,
      showChannel: true,
      showRoleTags: true,
      showBadges: true,
      timeFormat: 'locale',
      enterAnimation: 'fade',
      animationDurationMs: 220,
      backdropBlur: 0,
      chromeOpacity: 0.78
    }
  },
  {
    id: 'neon-glass',
    name: 'Neon Glass',
    description: 'Cyan glass bubbles with blur, glow borders and pop-in rows.',
    settings: {
      fontSize: 13,
      backgroundColor: '#070b16',
      backgroundOpacity: 0.62,
      textColor: '#e6f7ff',
      accentColor: '#22d3ee',
      borderWidth: 2,
      borderColor: '#22d3ee',
      borderOpacity: 0.75,
      cornerRadius: 18,
      fontPreset: 'rounded',
      messageStyle: 'glass',
      messageColor: '#22d3ee',
      messageOpacity: 0.08,
      messageBorderColor: '#22d3ee',
      messageBorderOpacity: 0.28,
      messageBorderWidth: 1,
      messageCornerRadius: 14,
      messageGap: 8,
      messagePaddingX: 10,
      messagePaddingY: 8,
      highlightEvents: true,
      showAvatars: true,
      avatarDisplayMode: 'image',
      avatarSize: 24,
      avatarRadius: 14,
      showPlatform: true,
      showChannel: true,
      showRoleTags: true,
      showBadges: true,
      timeFormat: '24h',
      enterAnimation: 'pop',
      animationDurationMs: 260,
      backdropBlur: 12,
      chromeOpacity: 0.65
    }
  },
  {
    id: 'paper-light',
    name: 'Paper Light',
    description: 'Warm light theme with serif type, dark ink and subtle cards.',
    settings: {
      fontSize: 13,
      backgroundColor: '#f3eee4',
      backgroundOpacity: 0.96,
      textColor: '#2b241c',
      accentColor: '#9a3412',
      borderWidth: 1,
      borderColor: '#d8cbb6',
      borderOpacity: 1,
      cornerRadius: 12,
      fontPreset: 'serif',
      messageStyle: 'cards',
      messageColor: '#2b241c',
      messageOpacity: 0.055,
      messageBorderColor: '#2b241c',
      messageBorderOpacity: 0.14,
      messageBorderWidth: 1,
      messageCornerRadius: 8,
      messageGap: 6,
      messagePaddingX: 8,
      messagePaddingY: 6,
      highlightEvents: true,
      showAvatars: true,
      avatarDisplayMode: 'image',
      avatarSize: 22,
      avatarRadius: 14,
      showPlatform: true,
      showChannel: true,
      showRoleTags: true,
      showBadges: true,
      timeFormat: '12h',
      enterAnimation: 'fade',
      animationDurationMs: 220,
      backdropBlur: 0,
      chromeOpacity: 0.9
    }
  },
  {
    id: 'compact-obs',
    name: 'Compact OBS',
    description: 'Dense monospace rows with tiny chrome for corner monitoring.',
    settings: {
      fontSize: 12,
      backgroundColor: '#080b10',
      backgroundOpacity: 0.72,
      textColor: '#f1f5f9',
      accentColor: '#f59e0b',
      borderWidth: 0,
      borderColor: '#f59e0b',
      borderOpacity: 0.8,
      cornerRadius: 0,
      fontPreset: 'mono',
      messageStyle: 'plain',
      messageColor: '#ffffff',
      messageOpacity: 0,
      messageBorderColor: '#ffffff',
      messageBorderOpacity: 0.09,
      messageBorderWidth: 1,
      messageCornerRadius: 0,
      messageGap: 2,
      messagePaddingX: 6,
      messagePaddingY: 4,
      highlightEvents: true,
      showAvatars: false,
      avatarDisplayMode: 'image',
      avatarSize: 18,
      avatarRadius: 4,
      showPlatform: true,
      showChannel: true,
      showRoleTags: true,
      showBadges: false,
      timeFormat: '24h',
      enterAnimation: 'none',
      animationDurationMs: 120,
      backdropBlur: 0,
      chromeOpacity: 0.35
    }
  },
  {
    id: 'arcade',
    name: 'Pixel Arcade',
    description: 'Playful purple bubbles, pink borders and chunky pop-in rows.',
    settings: {
      fontSize: 13,
      backgroundColor: '#12081f',
      backgroundOpacity: 0.9,
      textColor: '#fef3c7',
      accentColor: '#f472b6',
      borderWidth: 2,
      borderColor: '#a855f7',
      borderOpacity: 1,
      cornerRadius: 16,
      fontPreset: 'pixel',
      messageStyle: 'bubbles',
      messageColor: '#a855f7',
      messageOpacity: 0.16,
      messageBorderColor: '#f472b6',
      messageBorderOpacity: 0.55,
      messageBorderWidth: 2,
      messageCornerRadius: 16,
      messageGap: 8,
      messagePaddingX: 10,
      messagePaddingY: 8,
      highlightEvents: true,
      showAvatars: true,
      avatarDisplayMode: 'image',
      avatarSize: 24,
      avatarRadius: 6,
      showPlatform: true,
      showChannel: true,
      showRoleTags: true,
      showBadges: true,
      timeFormat: '24h',
      enterAnimation: 'pop',
      animationDurationMs: 240,
      backdropBlur: 4,
      chromeOpacity: 0.85
    }
  }
];

export function applyChatFeedPreset(
  current: ChatFeedPopupSettings,
  preset: ChatFeedPreset
): ChatFeedPopupSettings {
  return sanitizeChatFeedPopup({
    ...current,
    ...preset.settings
  });
}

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
    chatContentOpacity: opacity(raw?.chatContentOpacity, fallback.chatContentOpacity),
    textColor: sanitizeHexColor(raw?.textColor, fallback.textColor),
    accentColor: sanitizeHexColor(raw?.accentColor, fallback.accentColor),
    borderWidth:
      typeof raw?.borderWidth === 'number' && Number.isFinite(raw.borderWidth)
        ? clamp(Math.round(raw.borderWidth), 0, 12)
        : fallback.borderWidth,
    borderColor: sanitizeHexColor(raw?.borderColor, fallback.borderColor),
    borderOpacity: opacity(raw?.borderOpacity, fallback.borderOpacity),
    cornerRadius:
      typeof raw?.cornerRadius === 'number' && Number.isFinite(raw.cornerRadius)
        ? clamp(Math.round(raw.cornerRadius), 0, 32)
        : fallback.cornerRadius,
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
    lockShortcut:
      typeof raw?.lockShortcut === 'string' && raw.lockShortcut.trim()
        ? raw.lockShortcut.trim().slice(0, 48)
        : fallback.lockShortcut,
    findShortcut:
      typeof raw?.findShortcut === 'string' && raw.findShortcut.trim()
        ? raw.findShortcut.trim().slice(0, 48)
        : fallback.findShortcut,
    findUsesFeedShortcut:
      typeof raw?.findUsesFeedShortcut === 'boolean'
        ? raw.findUsesFeedShortcut
        : fallback.findUsesFeedShortcut,
    locked: typeof raw?.locked === 'boolean' ? raw.locked : fallback.locked,
    seamless: typeof raw?.seamless === 'boolean' ? raw.seamless : fallback.seamless
  };
}

const CHAT_FEED_FONT_PRESETS: readonly ChatFeedFontPreset[] = [
  'sans',
  'rounded',
  'mono',
  'serif',
  'pixel'
];
const CHAT_FEED_MESSAGE_STYLES: readonly ChatFeedMessageStyle[] = [
  'cards',
  'bubbles',
  'plain',
  'glass'
];
const CHAT_FEED_ENTER_ANIMATIONS: readonly ChatFeedEnterAnimation[] = [
  'none',
  'fade',
  'slide-up',
  'pop'
];
const CHAT_FEED_TIME_FORMATS: readonly ChatFeedTimeFormat[] = ['locale', '12h', '24h'];
const CHAT_FEED_LAYOUTS: readonly ChatFeedLayout[] = ['combined', 'split'];
const CHAT_FEED_MODES: readonly ChatFeedMode[] = ['selected', 'all', 'live'];

export const CHAT_FEED_OPACITY_STEPS = [1, 0.75, 0.5, 0.25] as const;
export const MAX_CHAT_FEED_KEYWORDS = 40;
export const MAX_CHAT_FEED_PROFILES = 20;

export function sanitizeKeywordList(value: unknown): string[] {
  const raw =
    typeof value === 'string'
      ? value.split(/[\n,]+/)
      : Array.isArray(value)
        ? value
        : [];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const term = entry.trim().replace(/^@+/, '').replace(/\s+/g, ' ').slice(0, 48);
    if (!term) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(term);
    if (result.length >= MAX_CHAT_FEED_KEYWORDS) break;
  }
  return result;
}

export function sanitizeChatFeedMode(value: unknown): ChatFeedMode {
  return enumValue(value, CHAT_FEED_MODES, 'selected');
}

export function sanitizeChatFeedProfile(
  raw: unknown,
  index = 0
): ChatFeedProfile | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const source = raw as Partial<ChatFeedProfile>;
  const id =
    typeof source.id === 'string' && /^[a-zA-Z0-9_-]{1,48}$/.test(source.id.trim())
      ? source.id.trim()
      : `feed-${index + 1}`;
  const name =
    typeof source.name === 'string' && source.name.trim()
      ? source.name.trim().slice(0, 48)
      : `Feed ${index + 1}`;
  const channels = Array.isArray(source.channels)
    ? Array.from(
        new Set(
          source.channels
            .filter((entry): entry is string => typeof entry === 'string')
            .map((entry) => entry.trim().slice(0, 80))
            .filter(Boolean)
        )
      ).slice(0, 100)
    : [];
  return {
    id,
    name,
    mode: sanitizeChatFeedMode(source.mode),
    channels,
    settings: sanitizeChatFeedPopup(
      source.settings && typeof source.settings === 'object' ? source.settings : undefined
    )
  };
}

export function sanitizeChatFeedProfiles(value: unknown): ChatFeedProfile[] {
  const raw = Array.isArray(value) ? value : [];
  const result: ChatFeedProfile[] = [];
  const ids = new Set<string>();
  for (let index = 0; index < raw.length && result.length < MAX_CHAT_FEED_PROFILES; index++) {
    const profile = sanitizeChatFeedProfile(raw[index], index);
    if (!profile) continue;
    let id = profile.id;
    let suffix = 2;
    while (ids.has(id)) {
      id = `${profile.id.slice(0, 40)}-${suffix}`;
      suffix += 1;
    }
    ids.add(id);
    result.push({ ...profile, id });
  }
  return result;
}

/** Cycles a feed through 100%, 75%, 50% and 25% window + content opacity. */
export function cycleFeedOpacity(settings: ChatFeedPopupSettings): ChatFeedPopupSettings {
  const current =
    typeof settings.contentOpacity === 'number' && Number.isFinite(settings.contentOpacity)
      ? settings.contentOpacity
      : 1;
  const next =
    CHAT_FEED_OPACITY_STEPS.find((step) => step < current - 0.02) ??
    CHAT_FEED_OPACITY_STEPS[0];
  return sanitizeChatFeedPopup({
    ...settings,
    backgroundOpacity: next,
    contentOpacity: next
  });
}

function enumValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function sanitizeChatFeedPopup(
  raw?: Partial<ChatFeedPopupSettings>
): ChatFeedPopupSettings {
  const fallback = DEFAULT_CHAT_FEED_POPUP;
  const opacity = (value: unknown, base: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? clamp(value, 0, 1)
      : base;
  const dimension = (value: unknown, base: number, max: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? clamp(Math.round(value), 240, max)
      : base;
  const ranged = (value: unknown, base: number, min: number, max: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? clamp(Math.round(value), min, max)
      : base;
  const boolOr = (value: unknown, base: boolean) =>
    typeof value === 'boolean' ? value : base;
  return {
    width: dimension(raw?.width, fallback.width, 1600),
    height: dimension(raw?.height, fallback.height, 10000),
    fontSize:
      typeof raw?.fontSize === 'number' && Number.isFinite(raw.fontSize)
        ? clamp(Math.round(raw.fontSize), 9, 28)
        : fallback.fontSize,
    backgroundColor: sanitizeHexColor(raw?.backgroundColor, fallback.backgroundColor),
    backgroundOpacity: opacity(raw?.backgroundOpacity, fallback.backgroundOpacity),
    contentOpacity: opacity(raw?.contentOpacity, fallback.contentOpacity),
    textColor: sanitizeHexColor(raw?.textColor, fallback.textColor),
    accentColor: sanitizeHexColor(raw?.accentColor, fallback.accentColor),
    borderWidth:
      typeof raw?.borderWidth === 'number' && Number.isFinite(raw.borderWidth)
        ? clamp(Math.round(raw.borderWidth), 0, 12)
        : fallback.borderWidth,
    borderColor: sanitizeHexColor(raw?.borderColor, fallback.borderColor),
    borderOpacity: opacity(raw?.borderOpacity, fallback.borderOpacity),
    cornerRadius:
      typeof raw?.cornerRadius === 'number' && Number.isFinite(raw.cornerRadius)
        ? clamp(Math.round(raw.cornerRadius), 0, 32)
        : fallback.cornerRadius,
    alwaysOnTop: boolOr(raw?.alwaysOnTop, fallback.alwaysOnTop),
    showTimestamps: boolOr(raw?.showTimestamps, fallback.showTimestamps),
    maxMessages:
      typeof raw?.maxMessages === 'number' && Number.isFinite(raw.maxMessages)
        ? clamp(Math.round(raw.maxMessages), 10, 300)
        : fallback.maxMessages,
    shortcut:
      typeof raw?.shortcut === 'string' && raw.shortcut.trim()
        ? raw.shortcut.trim().slice(0, 48)
        : fallback.shortcut,
    lockShortcut:
      typeof raw?.lockShortcut === 'string' && raw.lockShortcut.trim()
        ? raw.lockShortcut.trim().slice(0, 48)
        : fallback.lockShortcut,
    opacityShortcut:
      typeof raw?.opacityShortcut === 'string' && raw.opacityShortcut.trim()
        ? raw.opacityShortcut.trim().slice(0, 48)
        : fallback.opacityShortcut,
    ghostShortcut:
      typeof raw?.ghostShortcut === 'string' && raw.ghostShortcut.trim()
        ? raw.ghostShortcut.trim().slice(0, 48)
        : fallback.ghostShortcut,
    locked: boolOr(raw?.locked, fallback.locked),
    layout: enumValue(raw?.layout, CHAT_FEED_LAYOUTS, fallback.layout),
    ghostMode: boolOr(raw?.ghostMode, fallback.ghostMode),
    keywords: sanitizeKeywordList(raw?.keywords),
    keywordFilterEnabled: boolOr(raw?.keywordFilterEnabled, fallback.keywordFilterEnabled),
    mentionsOnly: boolOr(raw?.mentionsOnly, fallback.mentionsOnly),
    fontPreset: enumValue(raw?.fontPreset, CHAT_FEED_FONT_PRESETS, fallback.fontPreset),
    messageStyle: enumValue(raw?.messageStyle, CHAT_FEED_MESSAGE_STYLES, fallback.messageStyle),
    messageColor: sanitizeHexColor(raw?.messageColor, fallback.messageColor),
    messageOpacity: opacity(raw?.messageOpacity, fallback.messageOpacity),
    messageBorderColor: sanitizeHexColor(
      raw?.messageBorderColor,
      fallback.messageBorderColor
    ),
    messageBorderOpacity: opacity(raw?.messageBorderOpacity, fallback.messageBorderOpacity),
    messageBorderWidth: ranged(
      raw?.messageBorderWidth,
      fallback.messageBorderWidth,
      0,
      8
    ),
    messageCornerRadius: ranged(
      raw?.messageCornerRadius,
      fallback.messageCornerRadius,
      0,
      32
    ),
    messageGap: ranged(raw?.messageGap, fallback.messageGap, 0, 24),
    messagePaddingX: ranged(raw?.messagePaddingX, fallback.messagePaddingX, 2, 32),
    messagePaddingY: ranged(raw?.messagePaddingY, fallback.messagePaddingY, 0, 24),
    highlightEvents: boolOr(raw?.highlightEvents, fallback.highlightEvents),
    showAvatars: boolOr(raw?.showAvatars, fallback.showAvatars),
    avatarDisplayMode: raw?.avatarDisplayMode === 'initials' ? 'initials' : 'image',
    avatarSize: ranged(raw?.avatarSize, fallback.avatarSize, 12, 64),
    avatarRadius: ranged(raw?.avatarRadius, fallback.avatarRadius, 0, 32),
    showPlatform: boolOr(raw?.showPlatform, fallback.showPlatform),
    showChannel: boolOr(raw?.showChannel, fallback.showChannel),
    showRoleTags: boolOr(raw?.showRoleTags, fallback.showRoleTags),
    showBadges: boolOr(raw?.showBadges, fallback.showBadges),
    timeFormat: enumValue(raw?.timeFormat, CHAT_FEED_TIME_FORMATS, fallback.timeFormat),
    enterAnimation: enumValue(
      raw?.enterAnimation,
      CHAT_FEED_ENTER_ANIMATIONS,
      fallback.enterAnimation
    ),
    animationDurationMs: ranged(
      raw?.animationDurationMs,
      fallback.animationDurationMs,
      60,
      1500
    ),
    backdropBlur: ranged(raw?.backdropBlur, fallback.backdropBlur, 0, 40),
    chromeOpacity: opacity(raw?.chromeOpacity, fallback.chromeOpacity)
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
