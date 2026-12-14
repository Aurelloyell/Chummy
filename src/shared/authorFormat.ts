import { Platform } from './types.js';

/**
 * YouTube live chat sometimes returns handles with a leading "@" and sometimes
 * without. Twitch names never use it. This keeps the visible author consistent
 * with the user's "@ prefix" preference and never produces a double prefix.
 */
export function displayAuthorName(
  author: string,
  platform: Platform,
  showAtPrefix: boolean
): string {
  if (platform !== 'youtube') return author;
  const name = author.replace(/^@+/, '');
  return showAtPrefix ? `@${name}` : name;
}
