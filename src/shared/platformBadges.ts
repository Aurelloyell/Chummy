import { Platform, PlatformBadgeStyle } from './types.js';

export const PLATFORM_BADGE_TEXT: Record<Platform, string> = {
  youtube: 'YT',
  twitch: 'TW'
};

export const PLATFORM_BADGE_NAME: Record<Platform, string> = {
  youtube: 'YouTube',
  twitch: 'Twitch'
};

/** Single-path vectors used by both the React hub and the OBS overlay. */
export const PLATFORM_LOGO_PATHS: Record<Platform, string> = {
  youtube:
    'M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4L15.8 12l-6.2 3.6Z',
  twitch:
    'M4.3 2 2 6.5V20h5v3h3l3-3h4.5L22 15.5V2H4.3Zm15.7 12.5-3.5 3.5H12l-3 3v-3H5V4h15v10.5ZM10 8h2v6h-2V8Zm5 0h2v6h-2V8Z'
};

const MAX_LOGO_DATA_LENGTH = 400_000;
const DATA_IMAGE_PATTERN = /^data:image\/(?:png|jpe?g|webp|gif|svg\+xml);base64,[a-z0-9+/=\s]+$/i;

/**
 * Custom platform logos can be uploaded (stored as a bounded image data URI)
 * or referenced with an HTTPS URL. Anything else falls back to the built-in
 * Chummy badge so a bad value can never break the overlay.
 */
export function sanitizePlatformBadgeLogo(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const value = raw.trim();
  if (!value || value.length > MAX_LOGO_DATA_LENGTH) return '';
  if (DATA_IMAGE_PATTERN.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    return url.toString();
  } catch {
    return '';
  }
}

export function sanitizePlatformBadgeStyle(raw: unknown): PlatformBadgeStyle {
  return raw === 'logo' || raw === 'custom' ? raw : 'text';
}

export function customPlatformBadgeLogo(
  platform: Platform,
  style: PlatformBadgeStyle,
  youtubeLogo: string,
  twitchLogo: string
): string | null {
  if (style !== 'custom') return null;
  const raw = platform === 'youtube' ? youtubeLogo : twitchLogo;
  return sanitizePlatformBadgeLogo(raw) || null;
}
