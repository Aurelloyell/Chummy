import {
  sanitizeChatFeedPopup,
  sanitizePinnedChat
} from './appearancePresets.js';
import { ChatFeedPopupSettings, PinnedChatSettings } from './types.js';

export const APPEARANCE_EXPORT_FORMAT = 'chummy-appearance';
export const APPEARANCE_EXPORT_VERSION = 1;

export interface AppearanceExportFile {
  format: typeof APPEARANCE_EXPORT_FORMAT;
  version: typeof APPEARANCE_EXPORT_VERSION;
  exportedAt: string;
  pinnedChat: Partial<PinnedChatSettings>;
  chatFeedPopup: Partial<ChatFeedPopupSettings>;
}

export interface ImportedAppearance {
  pinnedChat?: Partial<PinnedChatSettings>;
  chatFeedPopup?: Partial<ChatFeedPopupSettings>;
}

export type PinnedAppearanceKey = Exclude<
  keyof PinnedChatSettings,
  'shortcut' | 'lockShortcut' | 'findShortcut' | 'findUsesFeedShortcut' | 'locked'
>;

export type ChatFeedAppearanceKey = Exclude<
  keyof ChatFeedPopupSettings,
  | 'shortcut'
  | 'lockShortcut'
  | 'opacityShortcut'
  | 'ghostShortcut'
  | 'locked'
  | 'alwaysOnTop'
  | 'ghostMode'
  | 'keywords'
  | 'keywordFilterEnabled'
  | 'mentionsOnly'
>;

export const PINNED_APPEARANCE_KEYS: readonly PinnedAppearanceKey[] = [
  'backgroundColor',
  'backgroundOpacity',
  'chatColor',
  'chatOpacity',
  'chatContentOpacity',
  'textColor',
  'accentColor',
  'borderWidth',
  'borderColor',
  'borderOpacity',
  'cornerRadius',
  'fontSize',
  'width',
  'height',
  'seamless'
];

export const CHAT_FEED_APPEARANCE_KEYS: readonly ChatFeedAppearanceKey[] = [
  'width',
  'height',
  'fontSize',
  'backgroundColor',
  'backgroundOpacity',
  'contentOpacity',
  'textColor',
  'accentColor',
  'borderWidth',
  'borderColor',
  'borderOpacity',
  'cornerRadius',
  'maxMessages',
  'layout',
  'fontPreset',
  'messageStyle',
  'messageColor',
  'messageOpacity',
  'messageBorderColor',
  'messageBorderOpacity',
  'messageBorderWidth',
  'messageCornerRadius',
  'messageGap',
  'messagePaddingX',
  'messagePaddingY',
  'highlightEvents',
  'showAvatars',
  'avatarDisplayMode',
  'avatarSize',
  'avatarRadius',
  'showPlatform',
  'showChannel',
  'showRoleTags',
  'showBadges',
  'showTimestamps',
  'timeFormat',
  'enterAnimation',
  'animationDurationMs',
  'backdropBlur',
  'chromeOpacity'
];

function pickKeys<T extends object, K extends keyof T>(
  source: T,
  keys: readonly K[]
): Pick<T, K> {
  const result = {} as Pick<T, K>;
  for (const key of keys) {
    result[key] = source[key];
  }
  return result;
}

export function buildAppearanceExport(
  pinnedChat: PinnedChatSettings,
  chatFeedPopup: ChatFeedPopupSettings,
  exportedAt: string = new Date().toISOString()
): AppearanceExportFile {
  const pinned = sanitizePinnedChat(pinnedChat);
  const feed = sanitizeChatFeedPopup(chatFeedPopup);
  return {
    format: APPEARANCE_EXPORT_FORMAT,
    version: APPEARANCE_EXPORT_VERSION,
    exportedAt,
    pinnedChat: pickKeys(pinned, PINNED_APPEARANCE_KEYS),
    chatFeedPopup: pickKeys(feed, CHAT_FEED_APPEARANCE_KEYS)
  };
}

export function serializeAppearanceExport(
  pinnedChat: PinnedChatSettings,
  chatFeedPopup: ChatFeedPopupSettings,
  exportedAt?: string
): string {
  return `${JSON.stringify(buildAppearanceExport(pinnedChat, chatFeedPopup, exportedAt), null, 2)}\n`;
}

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function parseAppearanceExport(input: string | unknown): ImportedAppearance {
  let parsed: unknown = input;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) throw new Error('Appearance file is empty.');
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Appearance file is not valid JSON.');
    }
  }
  if (!isRecord(parsed)) {
    throw new Error('Appearance file must contain a JSON object.');
  }
  if (parsed.format !== undefined && parsed.format !== APPEARANCE_EXPORT_FORMAT) {
    throw new Error('Unsupported appearance file format.');
  }
  if (
    parsed.version !== undefined &&
    (typeof parsed.version !== 'number' || parsed.version !== APPEARANCE_EXPORT_VERSION)
  ) {
    throw new Error('Unsupported appearance preset version.');
  }
  const hasPinned = isRecord(parsed.pinnedChat);
  const hasFeed = isRecord(parsed.chatFeedPopup);
  if (!hasPinned && !hasFeed) {
    throw new Error('Appearance file has no pinned chat or chat feed theme.');
  }
  if (parsed.format === undefined && parsed.pinnedChat === undefined && parsed.chatFeedPopup === undefined) {
    throw new Error('Unsupported appearance file format.');
  }
  const result: ImportedAppearance = {};
  if (hasPinned) {
    const sanitized = sanitizePinnedChat(parsed.pinnedChat);
    result.pinnedChat = pickKeys(sanitized, PINNED_APPEARANCE_KEYS);
  }
  if (hasFeed) {
    const sanitized = sanitizeChatFeedPopup(parsed.chatFeedPopup);
    result.chatFeedPopup = pickKeys(sanitized, CHAT_FEED_APPEARANCE_KEYS);
  }
  return result;
}

export function applyImportedAppearance(
  currentPinned: PinnedChatSettings,
  currentFeed: ChatFeedPopupSettings,
  imported: ImportedAppearance
): { pinnedChat: PinnedChatSettings; chatFeedPopup: ChatFeedPopupSettings } {
  return {
    pinnedChat: sanitizePinnedChat({
      ...currentPinned,
      ...(imported.pinnedChat ?? {})
    }),
    chatFeedPopup: sanitizeChatFeedPopup({
      ...currentFeed,
      ...(imported.chatFeedPopup ?? {})
    })
  };
}
