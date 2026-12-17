import type { Platform } from './types.js';

export const SUPPORTED_PLATFORMS: readonly Platform[] = ['youtube', 'twitch'];

export function isSupportedPlatform(value: unknown): value is Platform {
  return value === 'youtube' || value === 'twitch';
}
