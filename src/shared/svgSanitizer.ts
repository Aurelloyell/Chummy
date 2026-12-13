const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'polygon',
  'polyline',
  'line',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop'
]);

const ALLOWED_SVG_ATTRS = new Set([
  'xmlns',
  'viewbox',
  'width',
  'height',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'opacity',
  'fill-opacity',
  'stroke-opacity',
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'points',
  'transform',
  'id',
  'offset',
  'stop-color',
  'stop-opacity',
  'gradientunits',
  'gradienttransform'
]);

/**
 * Strips scriptable tags, event handlers, foreignObject, and unsafe URIs from SVG markup
 * before embedding it as a CSS data URI or inline preview.
 */
export function sanitizeSvgMarkup(rawSvg: string, tintColor?: string): string {
  const trimmed = rawSvg.trim();
  if (!trimmed || !/<svg[\s>]/i.test(trimmed)) {
    return '';
  }

  // Remove dangerous elements completely (including contents)
  let cleaned = trimmed
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|foreignObject|iframe|object|embed|style|link|meta)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|foreignObject|iframe|object|embed|style|link|meta)[^>]*\/?>/gi, '');

  // Filter tags and attributes token by token
  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9:-]+)([^>]*)>/g, (full, rawTag: string, rawAttrs: string) => {
    const tagLower = rawTag.toLowerCase();
    if (!ALLOWED_SVG_TAGS.has(tagLower)) {
      return '';
    }
    if (full.startsWith('</')) {
      return `</${rawTag}>`;
    }

    const selfClosing = /\/\s*$/.test(rawAttrs);
    const attrsBody = selfClosing ? rawAttrs.replace(/\/\s*$/, '') : rawAttrs;
    const safeAttrs: string[] = [];
    const attrRegex = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let match: RegExpExecArray | null;
    let hasXmlns = false;

    while ((match = attrRegex.exec(attrsBody)) !== null) {
      const attrName = match[1];
      const attrLower = attrName.toLowerCase();
      const attrVal = match[2] ?? match[3] ?? '';

      if (attrLower.startsWith('on')) continue;
      if (!ALLOWED_SVG_ATTRS.has(attrLower)) continue;
      if (/javascript:|data:|expression\s*\(/i.test(attrVal)) continue;

      if (attrLower === 'xmlns') hasXmlns = true;
      safeAttrs.push(`${attrName}="${attrVal.replace(/"/g, '&quot;')}"`);
    }

    if (tagLower === 'svg' && !hasXmlns) {
      safeAttrs.unshift('xmlns="http://www.w3.org/2000/svg"');
    }

    const attrStr = safeAttrs.length > 0 ? ` ${safeAttrs.join(' ')}` : '';
    return `<${rawTag}${attrStr}${selfClosing ? ' /' : ''}>`;
  });

  if (!/<svg[\s>]/i.test(cleaned) || !/<\/svg>/i.test(cleaned)) {
    return '';
  }

  if (tintColor && /^#[0-9a-fA-F]{3,8}$/.test(tintColor.trim())) {
    cleaned = cleaned.replace(/currentColor/gi, tintColor.trim());
  }

  return cleaned.trim();
}

export function svgToCssDataUri(svgMarkup: string, tintColor?: string): string {
  const safe = sanitizeSvgMarkup(svgMarkup, tintColor);
  if (!safe) return '';
  const encoded = encodeURIComponent(safe)
    .replace(/'/g, '%27')
    .replace(/"/g, '%22');
  return `url("data:image/svg+xml,${encoded}")`;
}
