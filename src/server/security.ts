const ALLOWED_FETCH_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.twitch.tv',
  'twitch.tv',
  'gql.twitch.tv',
  'api.ivr.fi',
  '7tv.io',
  'api.betterttv.net',
  'api.frankerfacez.com'
]);

const ALLOWED_IMAGE_HOSTS = [
  '.ggpht.com',
  '.googleusercontent.com',
  '.ytimg.com',
  'yt3.ggpht.com',
  'yt4.ggpht.com',
  '.jtvnw.net',
  'static-cdn.jtvnw.net',
  '.ibytedtos.com',
  '.byteimg.com',
  'cdn.7tv.app',
  'cdn.betterttv.net',
  'cdn.frankerfacez.com'
];

export function isAllowedFetchUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_FETCH_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function sanitizeImageUrl(rawUrl: string | null | undefined): string | undefined {
  if (!rawUrl) return undefined;
  try {
    const normalized = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl;
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return undefined;
    const host = parsed.hostname.toLowerCase();
    const ok = ALLOWED_IMAGE_HOSTS.some((suffix) =>
      suffix.startsWith('.') ? host.endsWith(suffix) || host === suffix.slice(1) : host === suffix
    );
    return ok ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function sanitizeCustomCss(css: string): string {
  // Prevent </style> tag breakout inside inline <style> blocks.
  return css.replace(/<\/style/gi, '<\\/style');
}

export function sanitizeCssColor(color: string | undefined, fallback: string): string {
  if (!color) return fallback;
  const trimmed = color.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}
