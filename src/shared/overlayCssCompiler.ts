import {
  DEFAULT_ANIMATION_CONFIG,
  DEFAULT_HIGHLIGHT_CONFIG,
  DEFAULT_OVERLAY_DESIGN,
  DEFAULT_ROLE_STYLES,
  VECTOR_PRESETS
} from './overlayPresets.js';
import { svgToCssDataUri } from './svgSanitizer.js';
import {
  AnimationDesignConfig,
  AnimationEasingId,
  ChatterRoleKey,
  HighlightDesignConfig,
  OverlayAnimationType,
  OverlayDesignConfig,
  OutAnimationType,
  RoleStyleRule,
  RoleStylesConfig,
  VectorAnchor
} from './types.js';

function safeCssColor(value: string | undefined, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(trimmed) ? trimmed : fallback;
}

function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.trim().replace('#', '');
  let r = 14;
  let g = 17;
  let b = 22;
  if (clean.length === 3) {
    r = Number.parseInt(clean[0] + clean[0], 16);
    g = Number.parseInt(clean[1] + clean[1], 16);
    b = Number.parseInt(clean[2] + clean[2], 16);
  } else if (clean.length >= 6) {
    r = Number.parseInt(clean.slice(0, 2), 16);
    g = Number.parseInt(clean.slice(2, 4), 16);
    b = Number.parseInt(clean.slice(4, 6), 16);
  }
  const alpha = Math.max(0, Math.min(1, Number.isFinite(opacity) ? opacity : 1));
  return `rgba(${Number.isFinite(r) ? r : 14}, ${Number.isFinite(g) ? g : 17}, ${Number.isFinite(b) ? b : 22}, ${alpha.toFixed(2)})`;
}

export function resolveEasingCss(easing: AnimationEasingId): string {
  switch (easing) {
    case 'spring':
      return 'cubic-bezier(0.34, 1.56, 0.64, 1)';
    case 'snappy':
      return 'cubic-bezier(0.16, 1, 0.3, 1)';
    case 'ease-in-out':
      return 'ease-in-out';
    case 'linear':
      return 'linear';
    default:
      return 'cubic-bezier(0.22, 1, 0.36, 1)';
  }
}

export function resolveFontFamily(design: OverlayDesignConfig): { css: string; googleImport: string | null } {
  const t = design.typography;
  switch (t.fontPreset) {
    case 'rounded':
      return {
        css: "'Nunito', 'Quicksand', 'Segoe UI', system-ui, sans-serif",
        googleImport: "@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@500;700;800&display=swap');"
      };
    case 'mono':
      return {
        css: "'IBM Plex Mono', 'Consolas', monospace",
        googleImport: "@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600;700&display=swap');"
      };
    case 'serif':
      return {
        css: "'Merriweather', Georgia, serif",
        googleImport: "@import url('https://fonts.googleapis.com/css2?family=Merriweather:wght@400;700&display=swap');"
      };
    case 'pixel':
      return {
        css: "'Press Start 2P', 'VT323', 'Consolas', monospace",
        googleImport: "@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');"
      };
    case 'custom': {
      const safeName = t.customFontName.replace(/[^a-zA-Z0-9 _-]/g, '').trim();
      if (!safeName) {
        return { css: "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif", googleImport: null };
      }
      const encoded = encodeURIComponent(safeName).replace(/%20/g, '+');
      return {
        css: `'${safeName}', 'Segoe UI', system-ui, sans-serif`,
        googleImport: `@import url('https://fonts.googleapis.com/css2?family=${encoded}:wght@400;600;700&display=swap');`
      };
    }
    default:
      return {
        css: "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif",
        googleImport: "@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&display=swap');"
      };
  }
}

function getAnchorCss(anchor: VectorAnchor, offsetX: number, offsetY: number): string {
  switch (anchor) {
    case 'top-left':
      return `top: ${offsetY}px; left: ${offsetX}px;`;
    case 'top-right':
      return `top: ${offsetY}px; right: ${offsetX}px;`;
    case 'bottom-left':
      return `bottom: ${offsetY}px; left: ${offsetX}px;`;
    case 'bottom-right':
      return `bottom: ${offsetY}px; right: ${offsetX}px;`;
    case 'center-left':
      return `top: 50%; left: ${offsetX}px; transform: translateY(calc(-50% + ${offsetY}px))`;
    case 'center-right':
      return `top: 50%; right: ${offsetX}px; transform: translateY(calc(-50% + ${offsetY}px))`;
  }
}

function buildInKeyframeCss(type: OverlayAnimationType, distPx: number): string {
  const d = Math.max(4, Math.min(80, distPx));
  switch (type) {
    case 'fade':
      return '@keyframes chummy-in-fade { from { opacity: 0; } to { opacity: 1; } }';
    case 'slide-up':
      return `@keyframes chummy-in-slide-up { from { opacity: 0; transform: translateY(${d}px); } to { opacity: 1; transform: translateY(0); } }`;
    case 'slide-down':
      return `@keyframes chummy-in-slide-down { from { opacity: 0; transform: translateY(-${d}px); } to { opacity: 1; transform: translateY(0); } }`;
    case 'slide-left':
      return `@keyframes chummy-in-slide-left { from { opacity: 0; transform: translateX(-${d}px); } to { opacity: 1; transform: translateX(0); } }`;
    case 'slide-right':
      return `@keyframes chummy-in-slide-right { from { opacity: 0; transform: translateX(${d}px); } to { opacity: 1; transform: translateX(0); } }`;
    case 'pop':
      return '@keyframes chummy-in-pop { from { opacity: 0; transform: scale(0.86); } to { opacity: 1; transform: scale(1); } }';
    case 'bounce':
      return '@keyframes chummy-in-bounce { 0% { opacity: 0; transform: scale(0.75) translateY(8px); } 65% { opacity: 1; transform: scale(1.04) translateY(-2px); } 100% { opacity: 1; transform: scale(1) translateY(0); } }';
    case 'flip-x':
      return '@keyframes chummy-in-flip-x { from { opacity: 0; transform: perspective(600px) rotateX(-55deg); } to { opacity: 1; transform: perspective(600px) rotateX(0deg); } }';
    case 'zoom-blur':
      return '@keyframes chummy-in-zoom-blur { from { opacity: 0; filter: blur(6px); transform: scale(1.06); } to { opacity: 1; filter: blur(0px); transform: scale(1); } }';
    default:
      return '';
  }
}

function buildOutKeyframeCss(type: OutAnimationType, distPx: number, collapse: boolean): string {
  const d = Math.max(4, Math.min(80, distPx));
  const collapseTo = collapse ? ' max-height: 0; padding-top: 0; padding-bottom: 0; margin-top: 0; margin-bottom: 0; border-width: 0;' : '';
  const collapseFrom = collapse ? ' max-height: 360px;' : '';
  switch (type) {
    case 'fade':
      return `@keyframes chummy-out-fade { from { opacity: 1;${collapseFrom} } to { opacity: 0;${collapseTo} } }`;
    case 'slide-up':
      return `@keyframes chummy-out-slide-up { from { opacity: 1; transform: translateY(0);${collapseFrom} } to { opacity: 0; transform: translateY(-${d}px);${collapseTo} } }`;
    case 'slide-down':
      return `@keyframes chummy-out-slide-down { from { opacity: 1; transform: translateY(0);${collapseFrom} } to { opacity: 0; transform: translateY(${d}px);${collapseTo} } }`;
    case 'slide-left':
      return `@keyframes chummy-out-slide-left { from { opacity: 1; transform: translateX(0);${collapseFrom} } to { opacity: 0; transform: translateX(-${d}px);${collapseTo} } }`;
    case 'slide-right':
      return `@keyframes chummy-out-slide-right { from { opacity: 1; transform: translateX(0);${collapseFrom} } to { opacity: 0; transform: translateX(${d}px);${collapseTo} } }`;
    case 'shrink':
      return `@keyframes chummy-out-shrink { from { opacity: 1; transform: scale(1);${collapseFrom} } to { opacity: 0; transform: scale(0.8);${collapseTo} } }`;
    case 'blur-out':
      return `@keyframes chummy-out-blur-out { from { opacity: 1; filter: blur(0px);${collapseFrom} } to { opacity: 0; filter: blur(8px); transform: scale(0.96);${collapseTo} } }`;
    case 'flip-out':
      return `@keyframes chummy-out-flip-out { from { opacity: 1; transform: perspective(600px) rotateX(0deg);${collapseFrom} } to { opacity: 0; transform: perspective(600px) rotateX(60deg);${collapseTo} } }`;
    default:
      return '';
  }
}

function getRoleSelector(role: ChatterRoleKey): string {
  switch (role) {
    case 'broadcaster':
      return '.chummy-message[data-is-broadcaster="true"]';
    case 'moderator':
      return '.chummy-message[data-is-mod="true"]:not([data-is-broadcaster="true"])';
    case 'vip':
      return '.chummy-message[data-is-vip="true"]:not([data-is-broadcaster="true"]):not([data-is-mod="true"])';
    case 'subscriber':
      return '.chummy-message[data-is-sub="true"]:not([data-is-broadcaster="true"]):not([data-is-mod="true"]):not([data-is-vip="true"])';
    default:
      return '.chummy-message[data-role="viewer"]';
  }
}

function compileRoleRuleCss(role: ChatterRoleKey, rule: RoleStyleRule, baseFontSize: number): string[] {
  const selector = getRoleSelector(role);
  const out: string[] = [];

  if (!rule.visible) {
    out.push(`${selector} { display: none !important; }`);
    return out;
  }

  const msgProps: string[] = [];
  if (rule.overrideBubbleBg) {
    msgProps.push(`background: ${hexToRgba(rule.bubbleBgColor, rule.bubbleBgOpacity)};`);
  }
  if (rule.overrideBorder) {
    msgProps.push(`border: ${rule.borderWidth}px solid ${rule.borderColor};`);
  }
  if (rule.scale !== 1) {
    msgProps.push(`font-size: ${(baseFontSize * rule.scale).toFixed(1)}px;`);
  }
  if (msgProps.length > 0) {
    out.push(`${selector} {\n  ${msgProps.join('\n  ')}\n}`);
  }

  if (rule.overrideNameColor) {
    out.push(`${selector} .chummy-author {\n  color: ${rule.nameColor} !important;\n}`);
  }

  if (rule.overrideTextColor) {
    out.push(`${selector} .chummy-text {\n  color: ${rule.textColor};\n}`);
  }

  if (rule.showRoleTag) {
    out.push(`${selector} .chummy-role-tag {\n  background: ${hexToRgba(rule.borderColor, 0.25)};\n  border: 1px solid ${hexToRgba(rule.borderColor, 0.7)};\n  color: ${rule.overrideNameColor ? rule.nameColor : '#f3f4f6'};\n}`);
  }

  return out;
}

interface SvgArtConfig {
  enabled: boolean;
  svg: string;
  tint: string;
  opacity: number;
  mode: 'behind' | 'front';
  fit: 'contain' | 'cover' | 'stretch';
  scale: number;
  rotation: number;
  offsetX: number;
  offsetY: number;
}

function buildSvgArtCss(selector: string, config: SvgArtConfig): string {
  if (!config.enabled) return '';
  const dataUri = svgToCssDataUri(config.svg, config.tint);
  if (!dataUri) return '';
  const fitCss =
    config.fit === 'cover' ? 'cover' : config.fit === 'stretch' ? '100% 100%' : 'contain';
  const scale = Math.max(0.1, Math.min(3, config.scale / 100)).toFixed(2);
  const rotation = Math.max(-180, Math.min(180, Math.round(config.rotation)));
  const offsetX = Math.max(-80, Math.min(80, Math.round(config.offsetX)));
  const offsetY = Math.max(-80, Math.min(80, Math.round(config.offsetY)));
  const opacity = Math.max(0, Math.min(1, config.opacity)).toFixed(2);
  return `${selector} {
  z-index: ${config.mode === 'front' ? 2 : 0};
}
${selector}::before {
  content: "";
  position: absolute;
  inset: 0;
  background-image: ${dataUri};
  background-repeat: no-repeat;
  background-position: center;
  background-size: ${fitCss};
  opacity: ${opacity};
  transform: translate(${offsetX}px, ${offsetY}px) rotate(${rotation}deg) scale(${scale});
  transform-origin: center;
}`;
}

export function compileOverlayDesignCss(input?: Partial<OverlayDesignConfig>): string {
  const legacyIn = input?.animation ?? DEFAULT_ANIMATION_CONFIG.inAnimation;
  const legacyMs = input?.animationMs ?? DEFAULT_ANIMATION_CONFIG.inDurationMs;
  const anim: AnimationDesignConfig = {
    ...DEFAULT_ANIMATION_CONFIG,
    inAnimation: legacyIn,
    inDurationMs: legacyMs,
    ...(input?.anim ?? {})
  };

  const highlight: HighlightDesignConfig = {
    ...DEFAULT_HIGHLIGHT_CONFIG,
    effect: input?.highlight?.effect ?? input?.anim?.highlightEffect ?? DEFAULT_HIGHLIGHT_CONFIG.effect,
    ...(input?.highlight ?? {})
  };

  const roles: RoleStylesConfig = {
    broadcaster: { ...DEFAULT_ROLE_STYLES.broadcaster, ...(input?.roles?.broadcaster ?? {}) },
    moderator: { ...DEFAULT_ROLE_STYLES.moderator, ...(input?.roles?.moderator ?? {}) },
    vip: { ...DEFAULT_ROLE_STYLES.vip, ...(input?.roles?.vip ?? {}) },
    subscriber: { ...DEFAULT_ROLE_STYLES.subscriber, ...(input?.roles?.subscriber ?? {}) },
    viewer: { ...DEFAULT_ROLE_STYLES.viewer, ...(input?.roles?.viewer ?? {}) }
  };

  const design: OverlayDesignConfig = {
    ...DEFAULT_OVERLAY_DESIGN,
    ...input,
    anim,
    highlight,
    roles,
    bubble: { ...DEFAULT_OVERLAY_DESIGN.bubble, ...(input?.bubble ?? {}) },
    typography: { ...DEFAULT_OVERLAY_DESIGN.typography, ...(input?.typography ?? {}) },
    vector: { ...DEFAULT_OVERLAY_DESIGN.vector, ...(input?.vector ?? {}) },
    filters: { ...DEFAULT_OVERLAY_DESIGN.filters, ...(input?.filters ?? {}) }
  };

  const { bubble: b, typography: t, vector: v } = design;
  const font = resolveFontFamily(design);

  const bgSolid = hexToRgba(b.bgColor, b.bgOpacity);
  const bgEnd = hexToRgba(b.gradientColorEnd, b.bgOpacity);
  // Keep the bubble fill as a reusable layer so event tints can be stacked on
  // top of it instead of replacing it and washing out text contrast.
  const baseFillLayer =
    b.bgOpacity <= 0
      ? 'none'
      : b.fillMode === 'gradient'
        ? `linear-gradient(${b.gradientAngle}deg, ${bgSolid}, ${bgEnd})`
        : `linear-gradient(${bgSolid}, ${bgSolid})`;
  const backgroundCss = b.bgOpacity <= 0 ? 'transparent' : baseFillLayer;

  const borderColor = hexToRgba(b.borderColor, b.borderOpacity);
  const shadowX = Math.max(-40, Math.min(40, Math.round(b.shadowOffsetX)));
  const shadowY = Math.max(-40, Math.min(40, Math.round(b.shadowOffsetY)));
  const shadowColor = hexToRgba(b.shadowColor, b.shadowOpacity);
  const shadowCss = b.shadowEnabled
    ? `${shadowX}px ${shadowY}px ${b.shadowBlur}px ${shadowColor}`
    : 'none';

  const metaBg = hexToRgba(b.metaBubbleBgColor, b.metaBubbleBgOpacity);
  const metaBorder = hexToRgba(b.metaBubbleBorderColor, b.metaBubbleBorderOpacity);
  const metaShadowCss = b.metaBubbleShadowEnabled
    ? `0 2px ${b.metaBubbleShadowBlur}px rgba(0, 0, 0, ${Math.max(0, Math.min(1, b.metaBubbleShadowOpacity)).toFixed(2)})`
    : 'none';
  const metaTextColor = safeCssColor(b.metaBubbleTextColor, '#f3f4f6');
  const metaPillCss = `background: ${metaBg};
  border: ${Math.max(0, Math.min(8, Math.round(b.metaBubbleBorderWidth)))}px solid ${metaBorder};
  border-radius: ${Math.max(0, Math.min(999, Math.round(b.metaBubbleRadius)))}px;
  padding: ${Math.max(0, Math.min(24, Math.round(b.metaBubblePaddingY)))}px ${Math.max(0, Math.min(32, Math.round(b.metaBubblePaddingX)))}px;
  color: ${metaTextColor};
  box-shadow: ${metaShadowCss};`;
  const metaGap = Math.max(0, Math.min(24, Math.round(b.metaGap)));
  const maxWidthPct = Math.max(20, Math.min(100, Math.round(b.maxWidthPct)));

  const textShadowParts: string[] = [];
  if (t.textOutline) {
    textShadowParts.push(
      '-1px -1px 0 rgba(0,0,0,0.95)',
      '1px -1px 0 rgba(0,0,0,0.95)',
      '-1px 1px 0 rgba(0,0,0,0.95)',
      '1px 1px 0 rgba(0,0,0,0.95)'
    );
  }
  if (t.textShadow) {
    textShadowParts.push('0 2px 6px rgba(0,0,0,0.9)');
  }
  const textShadowCss = textShadowParts.length > 0 ? textShadowParts.join(', ') : 'none';

  const tailMarginLeft = b.tailPosition === 'left-top' || b.tailPosition === 'left-bottom' ? b.tailSize + 2 : 0;
  const tailMarginRight = b.tailPosition === 'right-bottom' ? b.tailSize + 2 : 0;
  const tailMarginTop = b.tailPosition === 'top-left' ? b.tailSize + 2 : 0;
  const splitPillMarginTop = b.layoutMode === 'split-pill' ? 14 : 0;

  const lines: string[] = [
    `/* Generated by Chummy Visual OBS Studio (Theme: ${design.themeId}) */`
  ];
  if (font.googleImport) {
    lines.push(font.googleImport);
  }

  lines.push(`:root {
  --chummy-font: ${font.css};
  --chummy-font-size: ${t.fontSize}px;
  --chummy-line-height: ${t.lineHeight};
  --chummy-msg-bg: ${backgroundCss};
  --chummy-msg-border: ${borderColor};
  --chummy-msg-padding: ${b.paddingY}px ${b.paddingX}px;
  --chummy-msg-gap: ${b.gap}px;
  --chummy-text-color: ${t.textColor};
  --chummy-shadow: ${shadowCss};
  --chummy-emote-scale: ${t.emoteScale}em;
}`);

  lines.push(`.chummy-overlay {
  align-items: ${b.align === 'right' ? 'flex-end' : 'flex-start'};
  gap: ${b.gap}px;
}`);

  const msgRules: string[] = [
    'position: relative;',
    `background: ${backgroundCss};`,
    `border: ${b.borderWidth}px ${b.borderStyle} ${borderColor};`,
    `border-radius: ${b.radiusTopLeft}px ${b.radiusTopRight}px ${b.radiusBottomRight}px ${b.radiusBottomLeft}px;`,
    `padding: ${b.paddingY}px ${b.paddingX}px;`,
    `box-shadow: ${shadowCss};`,
    `font-size: ${t.fontSize}px;`,
    `font-weight: ${t.fontWeight};`,
    `line-height: ${t.lineHeight};`,
    `color: ${t.textColor};`,
    `text-shadow: ${textShadowCss};`,
    `width: ${b.widthMode === 'full' ? '100%' : 'fit-content'};`,
    `max-width: ${
      tailMarginLeft || tailMarginRight
        ? `calc(${maxWidthPct}% - ${tailMarginLeft + tailMarginRight}px)`
        : `${maxWidthPct}%`
    };`
  ];

  if (b.backdropBlur > 0) {
    msgRules.push(`backdrop-filter: blur(${b.backdropBlur}px);`, `-webkit-backdrop-filter: blur(${b.backdropBlur}px);`);
  }
  if (tailMarginLeft > 0) msgRules.push(`margin-left: ${tailMarginLeft}px;`);
  if (tailMarginRight > 0) msgRules.push(`margin-right: ${tailMarginRight}px;`);
  if (tailMarginTop + splitPillMarginTop > 0) {
    msgRules.push(`margin-top: ${tailMarginTop + splitPillMarginTop}px;`);
  }

  if (b.layoutMode === 'stacked') {
    msgRules.push('display: flex;', 'flex-direction: column;', 'align-items: flex-start;', 'gap: 5px;');
  } else if (b.layoutMode === 'split-pill') {
    msgRules.push(
      'display: flex;',
      'flex-direction: column;',
      'align-items: flex-start;',
      `padding-top: ${Math.max(16, b.paddingY + 6)}px;`
    );
  } else {
    msgRules.push('display: block;');
  }

  const inEaseCss = resolveEasingCss(anim.inEasing);
  if (anim.inAnimation === 'none') {
    msgRules.push('animation: none;');
  } else {
    const animName = `chummy-in-${anim.inAnimation}`;
    msgRules.push(
      `animation: ${animName} ${anim.inDurationMs}ms ${inEaseCss} both;`
    );
    if (anim.staggerMs > 0) {
      msgRules.push(
        `animation-delay: calc(var(--chummy-stagger-index, 0) * ${anim.staggerMs}ms);`
      );
    }
  }

  lines.push(`.chummy-message {\n  ${msgRules.join('\n  ')}\n}`);

  const inKeyframes = buildInKeyframeCss(anim.inAnimation, anim.inDistancePx);
  if (inKeyframes) lines.push(inKeyframes);

  if (anim.outAnimation !== 'none') {
    const outEaseCss = resolveEasingCss(anim.outEasing);
    const outAnimName = `chummy-out-${anim.outAnimation}`;
    lines.push(`.chummy-message.is-exiting {
  overflow: hidden;
  pointer-events: none;
  animation: ${outAnimName} ${anim.outDurationMs}ms ${outEaseCss} forwards !important;
}`);
    const outKeyframes = buildOutKeyframeCss(
      anim.outAnimation,
      anim.outDistancePx,
      anim.smoothExitCollapse
    );
    if (outKeyframes) lines.push(outKeyframes);
  }

  // Left accent stripe modes. These come before the event rules so a
  // Super Chat / Cheer / Membership accent always wins over the generic stripe.
  if (b.accentStripeMode === 'custom') {
    lines.push(`.chummy-message { border-left: ${b.accentStripeWidth}px solid ${safeCssColor(b.accentStripeColor, '#f59e0b')}; }`);
  } else if (b.accentStripeMode === 'platform') {
    lines.push(
      `.chummy-message[data-platform="youtube"] { border-left: ${b.accentStripeWidth}px solid #dc2626; }`,
      `.chummy-message[data-platform="twitch"] { border-left: ${b.accentStripeWidth}px solid #7c3aed; }`
    );
  } else if (b.accentStripeMode === 'channel') {
    lines.push(`.chummy-message { border-left: ${b.accentStripeWidth}px solid var(--chummy-channel-color, #f59e0b); }`);
  }

  const highlightEvents = [
    { type: 'superchat', enabled: highlight.applyToSuperchat, color: design.superchatBgColor },
    { type: 'cheer', enabled: highlight.applyToCheer, color: design.cheerBgColor },
    { type: 'membership', enabled: highlight.applyToMembership, color: design.membershipBgColor }
  ] as const;
  const activeHighlightEvents = highlightEvents.filter((entry) => entry.enabled);
  const highlightSelector = activeHighlightEvents
    .map((entry) => `.chummy-message[data-event-type="${entry.type}"]`)
    .join(', ');
  // Each event needs its own full descendant selector; appending to the joined
  // list would only scope the last entry.
  const fxLayerSelector = activeHighlightEvents
    .map(
      (entry) =>
        `.chummy-message[data-event-type="${entry.type}"] .chummy-fx-layer::before`
    )
    .join(',\n');

  const tAlpha = Math.max(0.04, Math.min(0.8, highlight.tintOpacity));
  const accentWidth = Math.max(0, Math.min(12, Math.round(highlight.accentBorderWidth)));
  for (const entry of activeHighlightEvents) {
    const accentColor = safeCssColor(entry.color, '#f59e0b');
    const props: string[] = [];
    if (highlight.tintBubble) {
      const tintLayer = `linear-gradient(${hexToRgba(accentColor, tAlpha)}, ${hexToRgba(accentColor, tAlpha)})`;
      // Layer the tint over the original bubble fill instead of replacing it.
      props.push(
        `background-image: ${baseFillLayer === 'none' ? tintLayer : `${tintLayer}, ${baseFillLayer}`};`
      );
    }
    if (accentWidth > 0) {
      props.push(`border-left: ${accentWidth}px solid ${accentColor};`);
    }
    if (props.length > 0) {
      lines.push(`.chummy-message[data-event-type="${entry.type}"] {\n  ${props.join('\n  ')}\n}`);
    }
  }

  const badgeTextColor = safeCssColor(highlight.badgeTextColor, '#ffffff');
  if (highlight.badgeStyle === 'outline') {
    lines.push(`.chummy-highlight-amount {
  background: transparent;
  border: 1.5px solid var(--chummy-highlight-color, #d97706);
  color: ${badgeTextColor};
}`);
  } else if (highlight.badgeStyle === 'glow') {
    lines.push(`.chummy-highlight-amount {
  color: ${badgeTextColor};
  box-shadow: 0 0 12px var(--chummy-highlight-color, #d97706);
}`);
  } else {
    lines.push(`.chummy-highlight-amount {
  color: ${badgeTextColor};
}`);
  }

  // Highlight attention effects are isolated on the fx layer where possible
  // and use explicit longhand animations so one-shot effects stay one-shot.
  const hlDur = Math.max(300, Math.min(4000, Math.round(highlight.durationMs)));
  const hlDelay = Math.max(0, Math.min(5000, Math.round(highlight.delayMs)));
  const hlRepeat: '1' | '2' | '3' | 'infinite' =
    highlight.repeatCount === 'infinite' || highlight.repeatCount === '2' || highlight.repeatCount === '3'
      ? highlight.repeatCount
      : '1';
  const hlAlpha = Math.max(0.1, Math.min(0.95, highlight.intensity * 0.6));
  const shimmerColor = safeCssColor(highlight.shimmerColor, '#ffffff');
  const shimmerAngle = Math.max(-45, Math.min(45, Math.round(highlight.shimmerAngle)));
  const glowColor = safeCssColor(highlight.glowColor, '#f59e0b');
  const glowSpread = Math.round(14 + highlight.intensity * 18);

  lines.push(`.chummy-fx-layer {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}
.chummy-message > :not(.chummy-fx-layer):not(.chummy-bubble-art):not(.chummy-meta) {
  position: relative;
  z-index: 1;
}
.chummy-bubble-art {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}`);

  const staggerExpression =
    anim.inAnimation !== 'none' && anim.staggerMs > 0
      ? `var(--chummy-stagger-index, 0) * ${anim.staggerMs}ms`
      : '0ms';
  const enterDelay = staggerExpression === '0ms' ? '0ms' : `calc(${staggerExpression})`;
  const effectDelay = `calc(${staggerExpression} + ${anim.inAnimation !== 'none' ? anim.inDurationMs : 0}ms + ${hlDelay}ms)`;
  const entranceAnimation =
    anim.inAnimation !== 'none'
      ? `chummy-in-${anim.inAnimation} ${anim.inDurationMs}ms ${inEaseCss} both`
      : '';

  if (highlight.effect === 'shimmer-sweep' && highlightSelector) {
    lines.push(`${fxLayerSelector} {
  content: "";
  position: absolute;
  top: -20%;
  bottom: -20%;
  left: 0;
  width: 48%;
  background: linear-gradient(${90 + shimmerAngle}deg, transparent 0%, ${hexToRgba(shimmerColor, hlAlpha)} 50%, transparent 100%);
  transform: translateX(-140%) skewX(${shimmerAngle}deg);
  animation-name: chummy-fx-shimmer;
  animation-duration: ${hlDur}ms;
  animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
  animation-delay: ${effectDelay};
  animation-iteration-count: ${hlRepeat};
  animation-fill-mode: forwards;
  animation-direction: normal;
  will-change: transform, opacity;
}
@keyframes chummy-fx-shimmer {
  0% { transform: translateX(-140%) skewX(${shimmerAngle}deg); opacity: 0; }
  12% { opacity: 1; }
  88% { opacity: 1; }
  100% { transform: translateX(320%) skewX(${shimmerAngle}deg); opacity: 0; }
}`);
  } else if (highlight.effect === 'double-pop' && highlightSelector) {
    const popDuration = Math.min(1000, hlDur);
    const animations = entranceAnimation
      ? `${entranceAnimation}, chummy-highlight-double-pop ${popDuration}ms cubic-bezier(0.34, 1.56, 0.64, 1) ${hlRepeat} forwards`
      : `chummy-highlight-double-pop ${popDuration}ms cubic-bezier(0.34, 1.56, 0.64, 1) ${hlRepeat} forwards`;
    const delays = entranceAnimation ? `${enterDelay}, ${effectDelay}` : effectDelay;
    lines.push(`${highlightSelector} {
  animation: ${animations};
  animation-delay: ${delays};
}
@keyframes chummy-highlight-double-pop {
  0% { transform: scale(0.94); }
  42% { transform: scale(1.05); }
  70% { transform: scale(0.985); }
  100% { transform: scale(1); }
}`);
  } else if (highlight.effect === 'glow-flash' && highlightSelector) {
    const animations = entranceAnimation
      ? `${entranceAnimation}, chummy-highlight-glow ${hlDur}ms ease-out ${hlRepeat} forwards`
      : `chummy-highlight-glow ${hlDur}ms ease-out ${hlRepeat} forwards`;
    const delays = entranceAnimation ? `${enterDelay}, ${effectDelay}` : effectDelay;
    lines.push(`${highlightSelector} {
  animation: ${animations};
  animation-delay: ${delays};
}
@keyframes chummy-highlight-glow {
  0% { box-shadow: 0 0 0 0 ${hexToRgba(glowColor, 0)}; }
  45% { box-shadow: 0 0 ${glowSpread}px 4px ${hexToRgba(glowColor, 0.85)}; }
  100% { box-shadow: ${shadowCss}; }
}`);
  } else if (highlight.effect === 'border-pulse' && highlightSelector) {
    const animations = entranceAnimation
      ? `${entranceAnimation}, chummy-highlight-border-pulse ${hlDur}ms ease-in-out ${hlRepeat} forwards`
      : `chummy-highlight-border-pulse ${hlDur}ms ease-in-out ${hlRepeat} forwards`;
    const delays = entranceAnimation ? `${enterDelay}, ${effectDelay}` : effectDelay;
    lines.push(`${highlightSelector} {
  animation: ${animations};
  animation-delay: ${delays};
}
@keyframes chummy-highlight-border-pulse {
  0%, 100% { box-shadow: ${shadowCss}; }
  50% { box-shadow: inset 0 0 0 2px ${glowColor}, 0 0 14px ${hexToRgba(glowColor, hlAlpha)}; }
}`);
  } else if (highlight.effect === 'rainbow-edge' && highlightSelector) {
    lines.push(`${fxLayerSelector} {
  content: "";
  position: absolute;
  inset: 0;
  padding: 2px;
  border-radius: inherit;
  background: linear-gradient(90deg, ${glowColor}, #ef4444, #a855f7, #38bdf8, ${shimmerColor});
  background-size: 200% 100%;
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  opacity: ${Math.max(0.3, highlight.intensity).toFixed(2)};
  animation-name: chummy-fx-rainbow;
  animation-duration: ${hlDur}ms;
  animation-timing-function: linear;
  animation-delay: ${effectDelay};
  animation-iteration-count: ${hlRepeat};
  animation-fill-mode: forwards;
  will-change: background-position;
}
@keyframes chummy-fx-rainbow {
  0% { background-position: 0% 50%; }
  100% { background-position: 200% 50%; }
}`);
  }

  // Username / author pill styling. Split-pill always floats, while inline
  // and stacked layouts only show the pill when the designer enables it.
  const finite = (value: number, fallback = 0) =>
    Number.isFinite(value) ? value : fallback;
  const metaOffsetX = Math.max(-40, Math.min(40, Math.round(finite(b.metaBubbleOffsetX))));
  const metaOffsetY = Math.max(-40, Math.min(40, Math.round(finite(b.metaBubbleOffsetY))));
  const metaRotation = Math.max(-180, Math.min(180, Math.round(finite(b.metaBubbleRotation))));
  const metaRotationOrigin =
    b.metaBubbleRotationOrigin === 'left'
      ? 'left center'
      : b.metaBubbleRotationOrigin === 'right'
        ? 'right center'
        : 'center center';
  const metaRotationCss =
    metaRotation !== 0
      ? `transform: rotate(${metaRotation}deg);\n  transform-origin: ${metaRotationOrigin};`
      : '';
  lines.push(`.chummy-meta {
  position: relative;
  z-index: 1;
  gap: ${metaGap}px;
}`);
  if (b.layoutMode === 'split-pill') {
    lines.push(`.chummy-meta {
  position: absolute;
  top: ${-13 + metaOffsetY}px;
  left: ${12 + metaOffsetX}px;
  width: max-content;
  max-width: calc(100vw - 44px);
  flex-wrap: nowrap;
  white-space: nowrap;
  ${metaRotationCss}
  ${metaPillCss}
  margin-right: 0;
}
.chummy-meta .chummy-author {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}`);
  } else {
    lines.push(`.chummy-meta {
  display: inline-flex;
  margin-right: 0;
}`);
    if (b.metaBubbleEnabled) {
      lines.push(`.chummy-meta {
  ${metaRotationCss}
  ${metaPillCss}
}`);
    }
  }

  if (b.layoutMode === 'split-pill' || b.metaBubbleEnabled) {
    lines.push(`.chummy-meta .chummy-timestamp {
  color: ${metaTextColor};
  opacity: 0.8;
}
.chummy-meta .chummy-channel-tag {
  color: ${metaTextColor};
}`);
  }

  lines.push(`.chummy-meta-art {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}
.chummy-meta > :not(.chummy-meta-art) {
  position: relative;
  z-index: 1;
}`);

  const bubbleSvgCss = buildSvgArtCss('.chummy-bubble-art', {
    enabled: b.customSvgEnabled,
    svg: b.customSvg,
    tint: b.customSvgTint,
    opacity: b.customSvgOpacity,
    mode: b.customSvgMode,
    fit: b.customSvgFit,
    scale: b.customSvgScale,
    rotation: b.customSvgRotation,
    offsetX: b.customSvgOffsetX,
    offsetY: b.customSvgOffsetY
  });
  if (bubbleSvgCss) lines.push(bubbleSvgCss);

  const metaSvgCss = buildSvgArtCss('.chummy-meta-art', {
    enabled: b.metaSvgEnabled,
    svg: b.metaSvg,
    tint: b.metaSvgTint,
    opacity: b.metaSvgOpacity,
    mode: b.metaSvgMode,
    fit: b.metaSvgFit,
    scale: b.metaSvgScale,
    rotation: b.metaSvgRotation,
    offsetX: 0,
    offsetY: 0
  });
  if (metaSvgCss) lines.push(metaSvgCss);

  // Typography details
  lines.push(`.chummy-text {
  color: ${t.textColor};
}
.chummy-emote {
  height: ${t.emoteScale}em;
}
.chummy-author {
  font-weight: ${t.authorBold ? 700 : 500};${t.authorColorMode === 'custom' ? `\n  color: ${t.authorCustomColor} !important;` : ''}
}`);

  // Per-role customizations (Streamer, Mod, VIP, Sub, Viewer)
  const roleKeys: ChatterRoleKey[] = ['viewer', 'subscriber', 'vip', 'moderator', 'broadcaster'];
  for (const rKey of roleKeys) {
    const compiledRole = compileRoleRuleCss(rKey, roles[rKey], t.fontSize);
    lines.push(...compiledRole);
  }

  // Speech bubble tail (using ::before so ::after stays free for vector ornament)
  if (b.tailPosition !== 'none' && b.bgOpacity > 0) {
    const size = Math.max(6, Math.min(24, b.tailSize));
    const tailFill = b.fillMode === 'gradient' ? bgSolid : backgroundCss;
    let posCss = '';
    if (b.tailPosition === 'left-top') {
      posCss = `left: -${size}px; top: 12px; clip-path: polygon(100% 0, 0 50%, 100% 100%);`;
    } else if (b.tailPosition === 'left-bottom') {
      posCss = `left: -${size}px; bottom: 12px; clip-path: polygon(100% 0, 0 100%, 100% 100%);`;
    } else if (b.tailPosition === 'right-bottom') {
      posCss = `right: -${size}px; bottom: 12px; clip-path: polygon(0 0, 100% 100%, 0 100%);`;
    } else if (b.tailPosition === 'top-left') {
      posCss = `top: -${size}px; left: 18px; clip-path: polygon(0 100%, 50% 0, 100% 100%);`;
    }
    lines.push(`.chummy-message::before {
  content: "";
  position: absolute;
  width: ${size}px;
  height: ${size}px;
  background: ${tailFill};
  pointer-events: none;
  ${posCss}
}`);
  }

  // Custom Vector SVG placement (::after on message, or ::before on overlay container)
  if (v.enabled) {
    const presetSvg = VECTOR_PRESETS.find((p) => p.id === v.presetId)?.svg ?? '';
    const rawSvg = v.presetId === 'custom' ? v.customSvg : presetSvg;
    const dataUri = svgToCssDataUri(rawSvg, v.color);
    if (dataUri) {
      let targetSelector = '.chummy-message::after';
      if (v.target === 'overlay') {
        targetSelector = '.chummy-overlay::before';
      } else if (v.condition === 'youtube') {
        targetSelector = '.chummy-message[data-platform="youtube"]::after';
      } else if (v.condition === 'twitch') {
        targetSelector = '.chummy-message[data-platform="twitch"]::after';
      } else if (v.condition === 'highlight') {
        targetSelector =
          '.chummy-message[data-event-type="superchat"]::after, .chummy-message[data-event-type="cheer"]::after, .chummy-message[data-event-type="membership"]::after';
      }

      const anchorCss = getAnchorCss(v.anchor, v.offsetX, v.offsetY);
      const transformCss =
        v.anchor === 'center-left' || v.anchor === 'center-right'
          ? `${anchorCss} rotate(${v.rotation}deg);`
          : `${anchorCss}\n  transform: rotate(${v.rotation}deg);`;

      lines.push(`${targetSelector} {
  content: "";
  position: absolute;
  width: ${v.size}px;
  height: ${v.size}px;
  background-image: ${dataUri};
  background-repeat: no-repeat;
  background-size: contain;
  background-position: center;
  opacity: ${Math.max(0, Math.min(1, v.opacity)).toFixed(2)};
  pointer-events: none;
  z-index: 2;
  ${transformCss}
}`);
    }
  }

  return lines.join('\n\n');
}
