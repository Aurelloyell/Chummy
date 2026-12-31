export const DEFAULT_PIN_SHORTCUT = 'Ctrl+Alt+M';
export const DEFAULT_PIN_LOCK_SHORTCUT = 'Ctrl+Alt+L';
export const DEFAULT_PIN_FIND_SHORTCUT = 'Ctrl+Alt+P';
export const DEFAULT_CHAT_FEED_SHORTCUT = 'Ctrl+Alt+N';
export const DEFAULT_CHAT_FEED_LOCK_SHORTCUT = 'Ctrl+Alt+Shift+L';
export const DEFAULT_CHAT_FEED_OPACITY_SHORTCUT = 'Ctrl+Alt+O';
export const DEFAULT_CHAT_FEED_GHOST_SHORTCUT = 'Ctrl+Alt+G';

export interface PinFindShortcutSource {
  findShortcut?: string;
  findUsesFeedShortcut?: boolean;
}

/**
 * Resolves the shortcut that finds/highlights the pinned chat. When linked,
 * it mirrors the Chat Feed find shortcut so one key press locates both.
 */
export function resolvePinFindShortcut(
  pinned: PinFindShortcutSource | null | undefined,
  feedShortcut: string | null | undefined
): string {
  if (pinned?.findUsesFeedShortcut) {
    return normalizeShortcut(feedShortcut, DEFAULT_CHAT_FEED_SHORTCUT);
  }
  return normalizeShortcut(pinned?.findShortcut, DEFAULT_PIN_FIND_SHORTCUT);
}

export interface ShortcutEventLike {
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}

const MODIFIER_ORDER = ['Ctrl', 'Alt', 'Shift', 'Meta'] as const;
const MODIFIER_KEYS = new Set(['Control', 'Alt', 'Shift', 'Meta']);

function normalizeKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed === ' ') return 'Space';
  if (trimmed === 'Esc') return 'Escape';
  return trimmed.length === 1 ? trimmed.toUpperCase() : trimmed;
}

export function normalizeShortcut(
  value: string | null | undefined,
  fallback: string = DEFAULT_PIN_SHORTCUT
): string {
  if (!value) return fallback;
  const modifiers = new Set<string>();
  let key = '';

  for (const part of value.split('+')) {
    const normalized = part.trim();
    const lower = normalized.toLowerCase();
    if (lower === 'ctrl' || lower === 'control') modifiers.add('Ctrl');
    else if (lower === 'alt' || lower === 'option') modifiers.add('Alt');
    else if (lower === 'shift') modifiers.add('Shift');
    else if (lower === 'meta' || lower === 'cmd' || lower === 'command' || lower === 'win') {
      modifiers.add('Meta');
    } else if (normalized) {
      key = normalizeKey(normalized);
    }
  }

  if (!key) return fallback;
  const parts: string[] = MODIFIER_ORDER.filter((modifier) => modifiers.has(modifier));
  parts.push(key);
  return parts.join('+');
}

export function formatShortcut(
  value: string,
  fallback: string = DEFAULT_PIN_SHORTCUT
): string {
  return normalizeShortcut(value, fallback).split('+').join(' + ');
}

export function shortcutFromKeyboardEvent(event: ShortcutEventLike): string | null {
  if (MODIFIER_KEYS.has(event.key)) return null;
  if (event.key === 'Escape') return null;

  const modifiers: string[] = [];
  if (event.ctrlKey) modifiers.push('Ctrl');
  if (event.altKey) modifiers.push('Alt');
  if (event.shiftKey) modifiers.push('Shift');
  if (event.metaKey) modifiers.push('Meta');

  const key = normalizeKey(event.key);
  if (!key) return null;
  if (modifiers.length === 0 && key.length === 1) return null;
  return normalizeShortcut([...modifiers, key].join('+'));
}

export function eventMatchesShortcut(
  event: ShortcutEventLike,
  shortcut: string | null | undefined
): boolean {
  const parts = normalizeShortcut(shortcut).split('+');
  const key = parts[parts.length - 1].toLowerCase();
  const eventKey = normalizeKey(event.key).toLowerCase();

  return (
    eventKey === key &&
    event.ctrlKey === parts.includes('Ctrl') &&
    event.altKey === parts.includes('Alt') &&
    event.shiftKey === parts.includes('Shift') &&
    event.metaKey === parts.includes('Meta')
  );
}
