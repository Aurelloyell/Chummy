import {
  DEFAULT_ANIMATION_CONFIG,
  DEFAULT_ELEMENT_ANIM,
  DEFAULT_HIGHLIGHT_CONFIG,
  DEFAULT_OVERLAY_DESIGN,
  DEFAULT_ROLE_STYLES,
  MAX_CUSTOM_USER_RULES,
  VECTOR_PRESETS
} from './overlayPresets.js';
import {
  ANIMATION_ELEMENT_KEYS,
  ANIMATION_TRACK_KEYS,
  DEFAULT_KEYFRAME_POINT,
  buildLegacyTrackSpec,
  createAnimationSpec,
  createDefaultElementAnimations
} from './animationPresets.js';
import {
  AnimationDesignConfig,
  AnimationDirectionMode,
  AnimationEasingId,
  AnimationFillMode,
  AnimationId,
  AnimationInterpolationMode,
  AnimationIterationCount,
  AnimationKeyframePoint,
  AnimationOriginPreset,
  AnimationPlayState,
  AnimationPresetCategory,
  AnimationTrackKey,
  BadgeDesignConfig,
  BubbleDesignConfig,
  BubblePaintMode,
  ChatterRoleKey,
  CustomChatterRule,
  CustomAnimationPreset,
  ElementAnimationSet,
  ElementAnimationsConfig,
  ElementEntranceConfig,
  ElementTrackConfig,
  HighlightDesignConfig,
  OutAnimationType,
  OverlayAnimationType,
  OverlayDesignConfig,
  OverlayThemeId,
  RoleStyleRule,
  RoleStylesConfig,
  TypographyDesignConfig,
  VectorAnchor,
  VectorCondition,
  VectorInAnimationType,
  VectorLayerConfig,
  VectorLoopAnimationType,
  VectorPlacementConfig,
  VectorTarget
} from './types.js';

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const MAX_VECTORS = 8;

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function sanitizeDesignColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX_COLOR.test(value.trim())
    ? value.trim().toLowerCase()
    : fallback;
}

function numberInRange(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
  round = false
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const clamped = Math.max(min, Math.min(max, value));
  return round ? Math.round(clamped) : clamped;
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function stringOr(value: unknown, fallback: string, max = 200): string {
  return typeof value === 'string' ? value.slice(0, max) : fallback;
}

function enumOr<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

const THEME_IDS: readonly OverlayThemeId[] = [
  'broadcast-dark',
  'classic',
  'bubbles',
  'outline',
  'neon',
  'light-cards',
  'pixel',
  'vtuber-pastel',
  'kawaii-cloud',
  'cyber-terminal',
  'frosted-glass',
  'comic-book',
  'minimal-ticker',
  'gold-broadcast'
];

const IN_ANIMATIONS: readonly OverlayAnimationType[] = [
  'none',
  'fade',
  'slide-up',
  'slide-down',
  'slide-left',
  'slide-right',
  'pop',
  'pop-elastic',
  'bounce',
  'flip-x',
  'flip-y',
  'rotate-in',
  'zoom-blur',
  'skew-slide'
];

const OUT_ANIMATIONS: readonly OutAnimationType[] = [
  'none',
  'fade',
  'pop-out',
  'slide-up',
  'slide-down',
  'slide-left',
  'slide-right',
  'shrink',
  'blur-out',
  'flip-out',
  'rotate-out'
];

const EASING_IDS: readonly AnimationEasingId[] = [
  'smooth',
  'spring',
  'snappy',
  'ease-in-out',
  'ease-in',
  'ease-out',
  'linear',
  'steps-4',
  'custom'
];

const FILL_MODES: readonly AnimationFillMode[] = ['both', 'forwards', 'backwards', 'none'];
const DIRECTION_MODES: readonly AnimationDirectionMode[] = [
  'normal',
  'reverse',
  'alternate',
  'alternate-reverse'
];
const ITERATION_COUNTS: readonly AnimationIterationCount[] = ['1', '2', '3', '4', 'infinite'];
const PLAY_STATES: readonly AnimationPlayState[] = ['running', 'paused'];
const INTERPOLATION_MODES: readonly AnimationInterpolationMode[] = [
  'linear',
  'smooth',
  'spring',
  'steps'
];
const PRESET_CATEGORIES: readonly AnimationPresetCategory[] = [
  'entrance',
  'exit',
  'idle',
  'loop',
  'rotate',
  'vector'
];
const ANIMATION_IDS: readonly AnimationId[] = [
  'none',
  'fade',
  'slide-up',
  'slide-down',
  'slide-left',
  'slide-right',
  'pop',
  'pop-elastic',
  'bounce',
  'flip-x',
  'flip-y',
  'rotate-in',
  'zoom-blur',
  'skew-slide',
  'pop-out',
  'shrink',
  'blur-out',
  'flip-out',
  'rotate-out',
  'vector-placement',
  'custom',
  'idle-float',
  'idle-breathe',
  'idle-sway',
  'idle-glow',
  'loop-pulse',
  'loop-bounce',
  'loop-wiggle',
  'loop-breathe-glow',
  'rotate-cw',
  'rotate-ccw',
  'rotate-pendulum',
  'rotate-tilt'
];
const MAX_CUSTOM_PRESETS = 40;
const MAX_KEYFRAMES = 24;
const ORIGIN_PRESETS: readonly AnimationOriginPreset[] = [
  'center',
  'top left',
  'top center',
  'top right',
  'left center',
  'right center',
  'bottom left',
  'bottom center',
  'bottom right'
];

const VECTOR_IN_ANIMATIONS: readonly VectorInAnimationType[] = [
  'none',
  'fade',
  'pop',
  'scale-bounce',
  'slide-drop',
  'spin-in'
];

const VECTOR_LOOP_ANIMATIONS: readonly VectorLoopAnimationType[] = [
  'none',
  'idle-float',
  'idle-breathe',
  'idle-sway',
  'loop-pulse',
  'loop-bounce',
  'loop-wiggle',
  'rotate-cw',
  'rotate-ccw',
  'rotate-pendulum'
];

const VECTOR_LOOP_EASINGS = ['linear', 'ease-in-out', 'smooth', 'spring'] as const;

function sanitizeBezier(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return /^-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+$/.test(trimmed)
    ? trimmed
    : fallback;
}

const PAINT_MODES: readonly BubblePaintMode[] = ['solid', 'gradient', 'rainbow'];
const VECTOR_TARGETS: readonly VectorTarget[] = ['message', 'overlay'];
const VECTOR_ANCHORS: readonly VectorAnchor[] = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
  'center-left',
  'center-right'
];
const VECTOR_CONDITIONS: readonly VectorCondition[] = [
  'all',
  'youtube',
  'twitch',
  'highlight'
];

export function sanitizeBubbleDesign(
  raw?: Partial<BubbleDesignConfig> | null
): BubbleDesignConfig {
  const fallback = DEFAULT_OVERLAY_DESIGN.bubble;
  const source = isRecord(raw) ? raw : {};
  const legacyRadius = numberInRange(
    source.metaBubbleRadius ?? source.headerRadius,
    fallback.metaBubbleRadius,
    0,
    999,
    true
  );

  return {
    layoutMode: enumOr(source.layoutMode, ['inline', 'stacked', 'split-pill'] as const, fallback.layoutMode),
    align: enumOr(source.align, ['left', 'right'] as const, fallback.align),
    widthMode: enumOr(source.widthMode, ['full', 'hug'] as const, fallback.widthMode),
    fillMode: enumOr(source.fillMode, PAINT_MODES, fallback.fillMode),
    bgColor: sanitizeDesignColor(source.bgColor, fallback.bgColor),
    bgOpacity: numberInRange(source.bgOpacity, fallback.bgOpacity, 0, 1),
    gradientColorMid: sanitizeDesignColor(source.gradientColorMid, fallback.gradientColorMid),
    gradientColorEnd: sanitizeDesignColor(source.gradientColorEnd, fallback.gradientColorEnd),
    gradientAngle: numberInRange(source.gradientAngle, fallback.gradientAngle, 0, 360, true),
    fillAnimated: booleanOr(source.fillAnimated, fallback.fillAnimated),
    fillAnimationSpeed: numberInRange(source.fillAnimationSpeed, fallback.fillAnimationSpeed, 1, 60),
    backdropBlur: numberInRange(source.backdropBlur, fallback.backdropBlur, 0, 30, true),
    borderWidth: numberInRange(source.borderWidth, fallback.borderWidth, 0, 12, true),
    borderStyle: enumOr(source.borderStyle, ['solid', 'dashed', 'double'] as const, fallback.borderStyle),
    borderMode: enumOr(source.borderMode, PAINT_MODES, fallback.borderMode),
    borderColor: sanitizeDesignColor(source.borderColor, fallback.borderColor),
    borderColor2: sanitizeDesignColor(source.borderColor2, fallback.borderColor2),
    borderColor3: sanitizeDesignColor(source.borderColor3, fallback.borderColor3),
    borderOpacity: numberInRange(source.borderOpacity, fallback.borderOpacity, 0, 1),
    borderAnimated: booleanOr(source.borderAnimated, fallback.borderAnimated),
    borderAnimationSpeed: numberInRange(
      source.borderAnimationSpeed,
      fallback.borderAnimationSpeed,
      1,
      60
    ),
    radiusTopLeft: numberInRange(source.radiusTopLeft, fallback.radiusTopLeft, 0, 64, true),
    radiusTopRight: numberInRange(source.radiusTopRight, fallback.radiusTopRight, 0, 64, true),
    radiusBottomRight: numberInRange(
      source.radiusBottomRight,
      fallback.radiusBottomRight,
      0,
      64,
      true
    ),
    radiusBottomLeft: numberInRange(
      source.radiusBottomLeft,
      fallback.radiusBottomLeft,
      0,
      64,
      true
    ),
    paddingY: numberInRange(source.paddingY, fallback.paddingY, 0, 40, true),
    paddingX: numberInRange(source.paddingX, fallback.paddingX, 0, 48, true),
    gap: numberInRange(source.gap, fallback.gap, 0, 40, true),
    shadowEnabled: booleanOr(source.shadowEnabled, fallback.shadowEnabled),
    shadowBlur: numberInRange(source.shadowBlur, fallback.shadowBlur, 0, 80, true),
    shadowOpacity: numberInRange(source.shadowOpacity, fallback.shadowOpacity, 0, 1),
    shadowColor: sanitizeDesignColor(source.shadowColor, fallback.shadowColor),
    shadowOffsetX: numberInRange(source.shadowOffsetX, fallback.shadowOffsetX, -60, 60, true),
    shadowOffsetY: numberInRange(source.shadowOffsetY, fallback.shadowOffsetY, -60, 60, true),
    maxWidthPct: numberInRange(source.maxWidthPct, fallback.maxWidthPct, 20, 100, true),
    accentStripeMode: enumOr(
      source.accentStripeMode,
      ['none', 'platform', 'channel', 'custom', 'gradient', 'rainbow'] as const,
      fallback.accentStripeMode
    ),
    accentStripeWidth: numberInRange(
      source.accentStripeWidth,
      fallback.accentStripeWidth,
      1,
      24,
      true
    ),
    accentStripeColor: sanitizeDesignColor(source.accentStripeColor, fallback.accentStripeColor),
    accentStripeColor2: sanitizeDesignColor(
      source.accentStripeColor2,
      fallback.accentStripeColor2
    ),
    accentStripeAnimated: booleanOr(source.accentStripeAnimated, fallback.accentStripeAnimated),
    accentStripeAnimationSpeed: numberInRange(
      source.accentStripeAnimationSpeed,
      fallback.accentStripeAnimationSpeed,
      1,
      60
    ),
    tailPosition: enumOr(
      source.tailPosition,
      ['none', 'left-top', 'left-bottom', 'right-bottom', 'top-left'] as const,
      fallback.tailPosition
    ),
    tailSize: numberInRange(source.tailSize, fallback.tailSize, 4, 32, true),
    headerBgColor: sanitizeDesignColor(source.headerBgColor, fallback.headerBgColor),
    headerBgOpacity: numberInRange(source.headerBgOpacity, fallback.headerBgOpacity, 0, 1),
    headerRadius: numberInRange(source.headerRadius, fallback.headerRadius, 0, 999, true),
    metaBubbleEnabled: booleanOr(source.metaBubbleEnabled, fallback.metaBubbleEnabled),
    metaBubbleBgColor: sanitizeDesignColor(
      source.metaBubbleBgColor ?? source.headerBgColor,
      fallback.metaBubbleBgColor
    ),
    metaBubbleBgOpacity: numberInRange(
      source.metaBubbleBgOpacity ?? source.headerBgOpacity,
      fallback.metaBubbleBgOpacity,
      0,
      1
    ),
    metaBubbleBorderColor: sanitizeDesignColor(
      source.metaBubbleBorderColor,
      fallback.metaBubbleBorderColor
    ),
    metaBubbleBorderOpacity: numberInRange(
      source.metaBubbleBorderOpacity,
      fallback.metaBubbleBorderOpacity,
      0,
      1
    ),
    metaBubbleBorderWidth: numberInRange(
      source.metaBubbleBorderWidth,
      fallback.metaBubbleBorderWidth,
      0,
      12,
      true
    ),
    metaBubbleRadius: legacyRadius,
    metaBubbleRadiusTopLeft: numberInRange(
      source.metaBubbleRadiusTopLeft,
      legacyRadius,
      0,
      999,
      true
    ),
    metaBubbleRadiusTopRight: numberInRange(
      source.metaBubbleRadiusTopRight,
      legacyRadius,
      0,
      999,
      true
    ),
    metaBubbleRadiusBottomRight: numberInRange(
      source.metaBubbleRadiusBottomRight,
      legacyRadius,
      0,
      999,
      true
    ),
    metaBubbleRadiusBottomLeft: numberInRange(
      source.metaBubbleRadiusBottomLeft,
      legacyRadius,
      0,
      999,
      true
    ),
    metaBubbleLayer: enumOr(source.metaBubbleLayer, ['behind', 'front'] as const, fallback.metaBubbleLayer),
    metaBubblePaddingX: numberInRange(
      source.metaBubblePaddingX,
      fallback.metaBubblePaddingX,
      0,
      48,
      true
    ),
    metaBubblePaddingY: numberInRange(
      source.metaBubblePaddingY,
      fallback.metaBubblePaddingY,
      0,
      32,
      true
    ),
    metaBubbleTextColor: sanitizeDesignColor(
      source.metaBubbleTextColor,
      fallback.metaBubbleTextColor
    ),
    metaBubbleShadowEnabled: booleanOr(
      source.metaBubbleShadowEnabled,
      fallback.metaBubbleShadowEnabled
    ),
    metaBubbleShadowBlur: numberInRange(
      source.metaBubbleShadowBlur,
      fallback.metaBubbleShadowBlur,
      0,
      60,
      true
    ),
    metaBubbleShadowOpacity: numberInRange(
      source.metaBubbleShadowOpacity,
      fallback.metaBubbleShadowOpacity,
      0,
      1
    ),
    metaBubbleOffsetX: numberInRange(
      source.metaBubbleOffsetX,
      fallback.metaBubbleOffsetX,
      -80,
      80,
      true
    ),
    metaBubbleOffsetY: numberInRange(
      source.metaBubbleOffsetY,
      fallback.metaBubbleOffsetY,
      -80,
      80,
      true
    ),
    metaBubbleRotation: numberInRange(
      source.metaBubbleRotation,
      fallback.metaBubbleRotation,
      -180,
      180,
      true
    ),
    metaBubbleRotationOrigin: enumOr(
      source.metaBubbleRotationOrigin,
      ['left', 'center', 'right'] as const,
      fallback.metaBubbleRotationOrigin
    ),
    metaShowColon: source.metaShowColon !== false,
    metaShowAtPrefix: source.metaShowAtPrefix !== false,
    metaGap: numberInRange(source.metaGap, fallback.metaGap, 0, 32, true),
    customSvgEnabled: booleanOr(source.customSvgEnabled, fallback.customSvgEnabled),
    customSvg: stringOr(source.customSvg, fallback.customSvg, 20000),
    customSvgTint: sanitizeDesignColor(source.customSvgTint, fallback.customSvgTint),
    customSvgOpacity: numberInRange(source.customSvgOpacity, fallback.customSvgOpacity, 0, 1),
    customSvgMode: enumOr(source.customSvgMode, ['behind', 'front'] as const, fallback.customSvgMode),
    customSvgFit: enumOr(
      source.customSvgFit,
      ['contain', 'cover', 'stretch'] as const,
      fallback.customSvgFit
    ),
    customSvgScale: numberInRange(source.customSvgScale, fallback.customSvgScale, 10, 300, true),
    customSvgRotation: numberInRange(
      source.customSvgRotation,
      fallback.customSvgRotation,
      -180,
      180,
      true
    ),
    customSvgOffsetX: numberInRange(
      source.customSvgOffsetX,
      fallback.customSvgOffsetX,
      -100,
      100,
      true
    ),
    customSvgOffsetY: numberInRange(
      source.customSvgOffsetY,
      fallback.customSvgOffsetY,
      -100,
      100,
      true
    ),
    metaSvgEnabled: booleanOr(source.metaSvgEnabled, fallback.metaSvgEnabled),
    metaSvg: stringOr(source.metaSvg, fallback.metaSvg, 20000),
    metaSvgTint: sanitizeDesignColor(source.metaSvgTint, fallback.metaSvgTint),
    metaSvgOpacity: numberInRange(source.metaSvgOpacity, fallback.metaSvgOpacity, 0, 1),
    metaSvgMode: enumOr(source.metaSvgMode, ['behind', 'front'] as const, fallback.metaSvgMode),
    metaSvgFit: enumOr(
      source.metaSvgFit,
      ['contain', 'cover', 'stretch'] as const,
      fallback.metaSvgFit
    ),
    metaSvgScale: numberInRange(source.metaSvgScale, fallback.metaSvgScale, 10, 300, true),
    metaSvgRotation: numberInRange(
      source.metaSvgRotation,
      fallback.metaSvgRotation,
      -180,
      180,
      true
    )
  };
}

export function sanitizeRoleRule(
  role: ChatterRoleKey,
  raw?: Partial<RoleStyleRule> | null
): RoleStyleRule {
  return sanitizeStyleRuleWithFallback(DEFAULT_ROLE_STYLES[role], raw);
}

function sanitizeStyleRuleWithFallback(
  fallback: RoleStyleRule,
  raw?: Partial<RoleStyleRule> | null
): RoleStyleRule {
  const source = isRecord(raw) ? raw : {};

  return {
    visible: booleanOr(source.visible, fallback.visible),
    showRoleTag: booleanOr(source.showRoleTag, fallback.showRoleTag),
    roleTagLabel: stringOr(source.roleTagLabel, fallback.roleTagLabel, 32),
    badgeDisplayMode: enumOr(
      source.badgeDisplayMode,
      ['inherit', 'auto', 'text', 'icon'] as const,
      fallback.badgeDisplayMode
    ),
    overrideNameColor: booleanOr(source.overrideNameColor, fallback.overrideNameColor),
    nameColor: sanitizeDesignColor(source.nameColor, fallback.nameColor),
    nameColorEnd: sanitizeDesignColor(source.nameColorEnd, fallback.nameColorEnd),
    nameGradientEnabled: booleanOr(source.nameGradientEnabled, fallback.nameGradientEnabled),
    nameGradientAngle: numberInRange(
      source.nameGradientAngle,
      fallback.nameGradientAngle,
      0,
      360,
      true
    ),
    nameRainbow: booleanOr(source.nameRainbow, fallback.nameRainbow),
    nameRainbowSpeed: numberInRange(source.nameRainbowSpeed, fallback.nameRainbowSpeed, 1, 60),
    overrideBubbleBg: booleanOr(source.overrideBubbleBg, fallback.overrideBubbleBg),
    bubbleBgColor: sanitizeDesignColor(source.bubbleBgColor, fallback.bubbleBgColor),
    bubbleBgColorEnd: sanitizeDesignColor(source.bubbleBgColorEnd, fallback.bubbleBgColorEnd),
    bubbleFillMode: enumOr(
      source.bubbleFillMode,
      ['solid', 'gradient'] as const,
      fallback.bubbleFillMode
    ),
    bubbleGradientAngle: numberInRange(
      source.bubbleGradientAngle,
      fallback.bubbleGradientAngle,
      0,
      360,
      true
    ),
    bubbleBgOpacity: numberInRange(source.bubbleBgOpacity, fallback.bubbleBgOpacity, 0, 1),
    overrideBorder: booleanOr(source.overrideBorder, fallback.overrideBorder),
    borderColor: sanitizeDesignColor(source.borderColor, fallback.borderColor),
    borderColorEnd: sanitizeDesignColor(source.borderColorEnd, fallback.borderColorEnd),
    borderMode: enumOr(source.borderMode, PAINT_MODES, fallback.borderMode),
    borderAnimated: booleanOr(source.borderAnimated, fallback.borderAnimated),
    borderAnimationSpeed: numberInRange(
      source.borderAnimationSpeed,
      fallback.borderAnimationSpeed,
      1,
      60
    ),
    borderWidth: numberInRange(source.borderWidth, fallback.borderWidth, 0, 12, true),
    overrideTextColor: booleanOr(source.overrideTextColor, fallback.overrideTextColor),
    textColor: sanitizeDesignColor(source.textColor, fallback.textColor),
    scale: numberInRange(source.scale, fallback.scale, 0.5, 2)
  };
}

export function sanitizeRoleStyles(raw?: Partial<RoleStylesConfig> | null): RoleStylesConfig {
  const source = isRecord(raw) ? raw : {};
  return {
    broadcaster: sanitizeRoleRule('broadcaster', source.broadcaster),
    moderator: sanitizeRoleRule('moderator', source.moderator),
    vip: sanitizeRoleRule('vip', source.vip),
    subscriber: sanitizeRoleRule('subscriber', source.subscriber),
    viewer: sanitizeRoleRule('viewer', source.viewer)
  };
}

const CUSTOM_RULE_PLATFORMS = ['any', 'youtube', 'twitch'] as const;

export function sanitizeCustomChatterRules(raw: unknown): CustomChatterRule[] {
  if (!Array.isArray(raw)) return [];
  const fallbackStyle = sanitizeRoleRule('viewer', null);
  // Custom rules default their role tag label to empty and their username
  // accent to amber rather than inheriting a role's built-in label.
  const customFallback: RoleStyleRule = {
    ...fallbackStyle,
    roleTagLabel: '',
    nameColor: '#fbbf24'
  };
  const usedIds = new Set<string>();
  const out: CustomChatterRule[] = [];

  raw.slice(0, MAX_CUSTOM_USER_RULES).forEach((item, index) => {
    if (!isRecord(item)) return;
    const source = item as Partial<CustomChatterRule>;
    const style = sanitizeStyleRuleWithFallback(customFallback, source);
    const rawId =
      typeof source.id === 'string'
        ? source.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48)
        : '';
    let id = rawId || `user-${index + 1}`;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${rawId || `user-${index + 1}`}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);
    const userName =
      typeof source.userName === 'string'
        ? source.userName.trim().replace(/^@+/, '').slice(0, 64)
        : '';
    out.push({
      ...style,
      id,
      enabled: booleanOr(source.enabled, true),
      userName,
      platform: enumOr(source.platform, CUSTOM_RULE_PLATFORMS, 'any')
    });
  });

  return out;
}

export function sanitizeVectorLayer(
  raw?: Partial<VectorLayerConfig> | null,
  fallback: VectorLayerConfig = DEFAULT_OVERLAY_DESIGN.vector,
  index = 0
): VectorLayerConfig {
  const source = isRecord(raw) ? raw : {};
  const presetIds = new Set(VECTOR_PRESETS.map((preset) => preset.id));
  const requestedPreset = stringOr(source.presetId, fallback.presetId, 48);
  const presetId =
    requestedPreset === 'custom' || presetIds.has(requestedPreset)
      ? requestedPreset
      : fallback.presetId;

  return {
    id: stringOr(source.id, fallback.id || `ornament-${index + 1}`, 48).replace(
      /[^a-zA-Z0-9_-]/g,
      ''
    ) || `ornament-${index + 1}`,
    enabled: booleanOr(source.enabled, fallback.enabled),
    presetId,
    customSvg: stringOr(source.customSvg, fallback.customSvg, 20000),
    target: enumOr(source.target, VECTOR_TARGETS, fallback.target),
    anchor: enumOr(source.anchor, VECTOR_ANCHORS, fallback.anchor),
    condition: enumOr(source.condition, VECTOR_CONDITIONS, fallback.condition),
    color: sanitizeDesignColor(source.color, fallback.color),
    colorLoopEnabled: booleanOr(source.colorLoopEnabled, fallback.colorLoopEnabled),
    colorLoopSpeed: numberInRange(source.colorLoopSpeed, fallback.colorLoopSpeed, 1, 60),
    size: numberInRange(source.size, fallback.size, 8, 200, true),
    offsetX: numberInRange(source.offsetX, fallback.offsetX, -200, 200, true),
    offsetY: numberInRange(source.offsetY, fallback.offsetY, -200, 200, true),
    rotation: numberInRange(source.rotation, fallback.rotation, -180, 180, true),
    opacity: numberInRange(source.opacity, fallback.opacity, 0, 1),
    inAnimation: enumOr(source.inAnimation, VECTOR_IN_ANIMATIONS, fallback.inAnimation),
    inDurationMs: numberInRange(source.inDurationMs, fallback.inDurationMs, 0, 3000, true),
    inDelayMs: numberInRange(source.inDelayMs, fallback.inDelayMs, 0, 3000, true),
    loopAnimation: enumOr(source.loopAnimation, VECTOR_LOOP_ANIMATIONS, fallback.loopAnimation),
    loopDurationMs: numberInRange(source.loopDurationMs, fallback.loopDurationMs, 300, 15000, true),
    loopEasing: enumOr(source.loopEasing, VECTOR_LOOP_EASINGS, fallback.loopEasing),
    loopAmplitude: numberInRange(source.loopAmplitude, fallback.loopAmplitude, 0.2, 3)
  };
}

export function sanitizeVectors(raw: unknown): VectorLayerConfig[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_VECTORS)
    .map((item, index) =>
      sanitizeVectorLayer(
        item,
        { ...DEFAULT_OVERLAY_DESIGN.vector, id: `ornament-${index + 1}` },
        index
      )
    );
}

function sanitizeClipPath(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (/^none$/i.test(trimmed)) return 'none';
  if (
    trimmed.length <= 140 &&
    /^(?:polygon|circle|ellipse|inset)\([^;{}<>]*\)$/i.test(trimmed)
  ) {
    return trimmed;
  }
  const urlMatch = trimmed.match(/^url\(#([A-Za-z0-9_-]+)\)$/);
  if (urlMatch) return `url(#${urlMatch[1]})`;
  return fallback;
}

export function sanitizeVectorPlacement(
  raw: unknown,
  fallback: VectorPlacementConfig = createAnimationSpec('entrance').vector
): VectorPlacementConfig {
  const source = isRecord(raw) ? raw : {};
  const acceleration = numberInRange(source.acceleration, fallback.acceleration, 0, 0.9);
  return {
    fromX: numberInRange(source.fromX, fallback.fromX, -800, 800, true),
    fromY: numberInRange(source.fromY, fallback.fromY, -800, 800, true),
    fromZ: numberInRange(source.fromZ, fallback.fromZ, -800, 800, true),
    toX: numberInRange(source.toX, fallback.toX, -800, 800, true),
    toY: numberInRange(source.toY, fallback.toY, -800, 800, true),
    toZ: numberInRange(source.toZ, fallback.toZ, -800, 800, true),
    distancePx: numberInRange(source.distancePx, fallback.distancePx, 0, 800, true),
    directionDeg: numberInRange(source.directionDeg, fallback.directionDeg, 0, 360, true),
    durationMs: numberInRange(source.durationMs, fallback.durationMs, 0, 15000, true),
    delayMs: numberInRange(source.delayMs, fallback.delayMs, 0, 10000, true),
    easing: enumOr(source.easing, EASING_IDS, fallback.easing),
    customBezier: sanitizeBezier(source.customBezier, fallback.customBezier),
    interpolation: enumOr(source.interpolation, INTERPOLATION_MODES, fallback.interpolation),
    rotateFrom: numberInRange(source.rotateFrom, fallback.rotateFrom, -1080, 1080, true),
    rotateTo: numberInRange(source.rotateTo, fallback.rotateTo, -1080, 1080, true),
    scaleFrom: numberInRange(source.scaleFrom, fallback.scaleFrom, 0.05, 4),
    scaleTo: numberInRange(source.scaleTo, fallback.scaleTo, 0.05, 4),
    loop: enumOr(source.loop, ['none', 'ping-pong', 'restart'] as const, fallback.loop),
    speed: numberInRange(source.speed, fallback.speed, 0.1, 4),
    acceleration,
    deceleration: Math.min(
      numberInRange(source.deceleration, fallback.deceleration, 0, 0.9),
      Math.max(0, 0.95 - acceleration)
    )
  };
}

export function sanitizeKeyframePoint(
  raw: unknown,
  fallback: AnimationKeyframePoint = DEFAULT_KEYFRAME_POINT
): AnimationKeyframePoint {
  const source = isRecord(raw) ? raw : {};
  const point: AnimationKeyframePoint = {
    offset: numberInRange(source.offset, fallback.offset, 0, 100)
  };
  const numericFields: Array<{
    key: keyof AnimationKeyframePoint;
    min: number;
    max: number;
    round?: boolean;
  }> = [
    { key: 'opacity', min: 0, max: 1 },
    { key: 'translateX', min: -800, max: 800, round: true },
    { key: 'translateY', min: -800, max: 800, round: true },
    { key: 'translateZ', min: -800, max: 800, round: true },
    { key: 'scaleX', min: 0.05, max: 4 },
    { key: 'scaleY', min: 0.05, max: 4 },
    { key: 'scaleZ', min: 0.05, max: 4 },
    { key: 'rotateX', min: -1080, max: 1080 },
    { key: 'rotateY', min: -1080, max: 1080 },
    { key: 'rotateZ', min: -1080, max: 1080 },
    { key: 'skewX', min: -80, max: 80 },
    { key: 'skewY', min: -80, max: 80 },
    { key: 'blur', min: 0, max: 40 },
    { key: 'brightness', min: 0, max: 300 },
    { key: 'contrast', min: 0, max: 300 },
    { key: 'saturation', min: 0, max: 300 },
    { key: 'dropShadow', min: 0, max: 60 }
  ];
  for (const field of numericFields) {
    const value = source[field.key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      (point as unknown as Record<string, unknown>)[field.key] = numberInRange(
        value,
        Number(fallback[field.key] ?? 0),
        field.min,
        field.max,
        field.round
      );
    }
  }
  if (typeof source.clipPath === 'string') {
    point.clipPath = sanitizeClipPath(source.clipPath, 'none');
  }
  return point;
}

export function sanitizeKeyframes(raw: unknown): AnimationKeyframePoint[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_KEYFRAMES)
    .map((point, index) => sanitizeKeyframePoint(point, { offset: (index / Math.max(1, raw.length - 1)) * 100 }))
    .sort((a, b) => a.offset - b.offset);
}

export function sanitizeElementTrack(
  raw: unknown,
  fallback: ElementTrackConfig
): ElementTrackConfig {
  const source = isRecord(raw) ? raw : {};
  const fb = fallback;
  const num = (key: keyof ElementTrackConfig, min: number, max: number, round = false) =>
    numberInRange(source[key], fb[key] as number, min, max, round);
  const vectorSource = isRecord(source.vector) ? source.vector : {};
  const vector = sanitizeVectorPlacement(
    { ...fb.vector, ...vectorSource },
    fb.vector
  );
  const acceleration = vector.acceleration;
  vector.deceleration = Math.min(vector.deceleration, 0.95 - acceleration);

  return {
    enabled: booleanOr(source.enabled, fb.enabled),
    presetId: stringOr(source.presetId, fb.presetId, 64),
    animation: enumOr(source.animation, ANIMATION_IDS, fb.animation),
    durationMs: num('durationMs', 0, 15000, true),
    delayMs: num('delayMs', 0, 10000, true),
    distancePx: num('distancePx', 0, 800, true),
    easing: enumOr(source.easing, EASING_IDS, fb.easing),
    customBezier: sanitizeBezier(source.customBezier, fb.customBezier),
    transformOrigin: enumOr(source.transformOrigin, ORIGIN_PRESETS, fb.transformOrigin),
    iterationCount: enumOr(source.iterationCount, ITERATION_COUNTS, fb.iterationCount),
    direction: enumOr(source.direction, DIRECTION_MODES, fb.direction),
    fillMode: enumOr(source.fillMode, FILL_MODES, fb.fillMode),
    playState: enumOr(source.playState, PLAY_STATES, fb.playState),
    playbackRate: num('playbackRate', 0.1, 4),
    perspective: num('perspective', 0, 4000, true),
    intensity: num('intensity', 0, 4),
    staggerMs: num('staggerMs', 0, 1000, true),
    chainAfterEntrance: booleanOr(source.chainAfterEntrance, fb.chainAfterEntrance),
    startOpacity: num('startOpacity', 0, 1),
    endOpacity: num('endOpacity', 0, 1),
    startTranslateX: num('startTranslateX', -800, 800, true),
    startTranslateY: num('startTranslateY', -800, 800, true),
    startTranslateZ: num('startTranslateZ', -800, 800, true),
    endTranslateX: num('endTranslateX', -800, 800, true),
    endTranslateY: num('endTranslateY', -800, 800, true),
    endTranslateZ: num('endTranslateZ', -800, 800, true),
    startScaleX: num('startScaleX', 0.05, 4),
    startScaleY: num('startScaleY', 0.05, 4),
    startScaleZ: num('startScaleZ', 0.05, 4),
    endScaleX: num('endScaleX', 0.05, 4),
    endScaleY: num('endScaleY', 0.05, 4),
    endScaleZ: num('endScaleZ', 0.05, 4),
    startRotateX: num('startRotateX', -1080, 1080),
    startRotateY: num('startRotateY', -1080, 1080),
    startRotateZ: num('startRotateZ', -1080, 1080),
    endRotateX: num('endRotateX', -1080, 1080),
    endRotateY: num('endRotateY', -1080, 1080),
    endRotateZ: num('endRotateZ', -1080, 1080),
    startSkewX: num('startSkewX', -80, 80),
    startSkewY: num('startSkewY', -80, 80),
    endSkewX: num('endSkewX', -80, 80),
    endSkewY: num('endSkewY', -80, 80),
    startBlur: num('startBlur', 0, 40),
    endBlur: num('endBlur', 0, 40),
    startBrightness: num('startBrightness', 0, 300),
    endBrightness: num('endBrightness', 0, 300),
    startContrast: num('startContrast', 0, 300),
    endContrast: num('endContrast', 0, 300),
    startSaturation: num('startSaturation', 0, 300),
    endSaturation: num('endSaturation', 0, 300),
    startDropShadow: num('startDropShadow', 0, 60),
    endDropShadow: num('endDropShadow', 0, 60),
    startClipPath: sanitizeClipPath(source.startClipPath, fb.startClipPath),
    endClipPath: sanitizeClipPath(source.endClipPath, fb.endClipPath),
    useCustomKeyframes: booleanOr(source.useCustomKeyframes, fb.useCustomKeyframes),
    customKeyframes: Array.isArray(source.customKeyframes)
      ? sanitizeKeyframes(source.customKeyframes)
      : fb.customKeyframes.map((point) => ({ ...point })),
    vector
  };
}

const LEGACY_ELEMENT_FIELDS: Array<{
  element: (typeof ANIMATION_ELEMENT_KEYS)[number];
  field:
    | 'bubbleTextAnim'
    | 'bubbleTextInnerAnim'
    | 'bubbleUsernameAnim'
    | 'bubbleUsernameInnerAnim';
}> = [
  { element: 'bubbleText', field: 'bubbleTextAnim' },
  { element: 'bubbleTextInner', field: 'bubbleTextInnerAnim' },
  { element: 'bubbleUsername', field: 'bubbleUsernameAnim' },
  { element: 'bubbleUsernameInner', field: 'bubbleUsernameInnerAnim' }
];

function legacyBubbleTrack(
  track: 'entrance' | 'exit',
  legacy: Partial<AnimationDesignConfig>
): ElementTrackConfig {
  const merged = { ...DEFAULT_ANIMATION_CONFIG, ...legacy };
  if (track === 'entrance') {
    return buildLegacyTrackSpec('entrance', {
      enabled: merged.inAnimation !== 'none',
      animation: merged.inAnimation,
      durationMs: merged.inDurationMs,
      delayMs: merged.inDelayMs,
      distancePx: merged.inDistancePx,
      easing: merged.inEasing,
      customBezier: merged.inCustomBezier,
      transformOrigin: merged.inTransformOrigin,
      fillMode: merged.inFillMode,
      direction: merged.inDirection,
      iterationCount: merged.inIterationCount,
      staggerMs: merged.staggerMs
    });
  }
  return buildLegacyTrackSpec('exit', {
    enabled: merged.outAnimation !== 'none',
    animation: merged.outAnimation,
    durationMs: merged.outDurationMs,
    delayMs: merged.outDelayMs,
    distancePx: merged.outDistancePx,
    easing: merged.outEasing,
    customBezier: merged.outCustomBezier,
    transformOrigin: merged.outTransformOrigin
  });
}

/**
 * Resolve the 5 x 5 element animation matrix from either the newer `elements`
 * payload or the legacy flat entrance fields, filling any missing tracks.
 */
export function sanitizeElementAnimations(
  raw: unknown,
  legacyAnim?: Partial<AnimationDesignConfig> | null
): ElementAnimationsConfig {
  const defaults = createDefaultElementAnimations();
  const source = isRecord(raw) ? raw : {};
  const legacy = isRecord(legacyAnim) ? legacyAnim : {};
  const rawIsDefaultMatrix = isRecord(raw) && JSON.stringify(raw) === JSON.stringify(defaults);
  const hasExplicit = isRecord(raw) && !rawIsDefaultMatrix;
  const result = {} as ElementAnimationsConfig;

  for (const elementKey of ANIMATION_ELEMENT_KEYS) {
    const sourceSet = hasExplicit && isRecord(source[elementKey]) ? source[elementKey] : {};
    const fallbackSet = defaults[elementKey];
    const set = {} as ElementAnimationSet;
    for (const track of ANIMATION_TRACK_KEYS) {
      const trackProvided = Object.prototype.hasOwnProperty.call(sourceSet, track);
      let fallback = fallbackSet[track];
      if (!trackProvided) {
        if (elementKey === 'bubble') {
          if (track === 'entrance' || track === 'exit') {
            fallback = legacyBubbleTrack(track, legacy);
          }
        } else if (track === 'entrance') {
          const legacyField = LEGACY_ELEMENT_FIELDS.find((entry) => entry.element === elementKey);
          const legacyConfig =
            legacyField && isRecord(legacy[legacyField.field])
              ? (legacy[legacyField.field] as Partial<ElementEntranceConfig>)
              : null;
          if (legacyConfig) {
            fallback = buildLegacyTrackSpec('entrance', legacyConfig);
          }
        }
      }
      const rawTrack = sourceSet[track];
      set[track] = sanitizeElementTrack(rawTrack, fallback);
    }
    result[elementKey] = set;
  }
  return result;
}

export function sanitizeCustomPresets(raw: unknown): CustomAnimationPreset[] {
  if (!Array.isArray(raw)) return [];
  const usedIds = new Set<string>();
  const out: CustomAnimationPreset[] = [];
  raw.slice(0, MAX_CUSTOM_PRESETS).forEach((item, index) => {
    if (!isRecord(item)) return;
    const category = enumOr(item.category, PRESET_CATEGORIES, 'loop');
    const fallbackTrack: AnimationTrackKey =
      category === 'exit' ? 'exit' : category === 'idle' ? 'idle' : category === 'loop' ? 'loop' : category === 'rotate' ? 'rotate' : 'entrance';
    const fallbackSpec = createAnimationSpec(category, { enabled: true });
    const spec = sanitizeElementTrack(item.spec, fallbackSpec);
    spec.enabled = true;
    if (spec.animation === 'none' && !spec.useCustomKeyframes) {
      spec.animation = 'custom';
    }
    if (
      spec.animation === 'vector-placement' ||
      category === 'vector'
    ) {
      spec.animation = 'vector-placement';
    }
    const rawId = typeof item.id === 'string' ? item.id.trim().toLowerCase() : '';
    let id = rawId.replace(/[^a-z0-9_-]/g, '').slice(0, 48) || `custom-${index + 1}`;
    if (usedIds.has(id)) {
      let suffix = 2;
      while (usedIds.has(`${id}-${suffix}`)) suffix += 1;
      id = `${id}-${suffix}`;
    }
    usedIds.add(id);
    const rawName = typeof item.name === 'string' ? item.name.trim() : '';
    const name = rawName.slice(0, 48) || `Custom Preset ${index + 1}`;
    const description =
      typeof item.description === 'string'
        ? item.description.trim().slice(0, 180)
        : fallbackTrack === 'loop'
          ? 'User-saved animation preset.'
          : 'User-saved animation preset.';
    out.push({
      id,
      name,
      category,
      description,
      spec: { ...spec, presetId: id }
    });
  });
  return out;
}

function sanitizeElementAnim(
  raw: unknown,
  fallback: ElementEntranceConfig
): ElementEntranceConfig {
  const source = isRecord(raw) ? raw : {};
  return {
    enabled: booleanOr(source.enabled, fallback.enabled),
    animation: enumOr(source.animation, ANIMATION_IDS, fallback.animation),
    durationMs: numberInRange(source.durationMs, fallback.durationMs, 0, 4000, true),
    delayMs: numberInRange(source.delayMs, fallback.delayMs, 0, 3000, true),
    distancePx: numberInRange(source.distancePx, fallback.distancePx, 0, 120, true),
    easing: enumOr(source.easing, EASING_IDS, fallback.easing),
    customBezier: sanitizeBezier(source.customBezier, fallback.customBezier),
    transformOrigin: enumOr(source.transformOrigin, ORIGIN_PRESETS, fallback.transformOrigin)
  };
}

const LEGACY_ANIMATION_KEYS: Array<keyof AnimationDesignConfig> = [
  'inAnimation',
  'inDurationMs',
  'inDelayMs',
  'inDistancePx',
  'inEasing',
  'inCustomBezier',
  'inFillMode',
  'inDirection',
  'inIterationCount',
  'inTransformOrigin',
  'outAnimation',
  'outDurationMs',
  'outDelayMs',
  'outDistancePx',
  'outEasing',
  'outCustomBezier',
  'outTransformOrigin',
  'staggerMs',
  'bubbleTextAnim',
  'bubbleTextInnerAnim',
  'bubbleUsernameAnim',
  'bubbleUsernameInnerAnim'
];

function legacyAnimationMatchesDefaults(anim: AnimationDesignConfig): boolean {
  return LEGACY_ANIMATION_KEYS.every(
    (key) => JSON.stringify(anim[key]) === JSON.stringify(DEFAULT_ANIMATION_CONFIG[key])
  );
}

export function sanitizeAnimation(
  raw?: Partial<AnimationDesignConfig> | null
): AnimationDesignConfig {
  const source = isRecord(raw) ? raw : {};
  const fb = { ...DEFAULT_ANIMATION_CONFIG, ...(raw ?? {}) };
  const getNum = (
    value: unknown,
    fallback: number | undefined,
    min: number,
    max: number,
    round = false
  ) => numberInRange(value, fallback ?? 0, min, max, round);
  const normalized = {
    ...fb,
    inAnimation: enumOr(source.inAnimation, IN_ANIMATIONS, DEFAULT_ANIMATION_CONFIG.inAnimation),
    inDurationMs: getNum(source.inDurationMs, fb.inDurationMs, 0, 4000, true),
    inDelayMs: getNum(source.inDelayMs, fb.inDelayMs, 0, 3000, true),
    inDistancePx: getNum(source.inDistancePx, fb.inDistancePx, 0, 120, true),
    inEasing: enumOr(source.inEasing, EASING_IDS, DEFAULT_ANIMATION_CONFIG.inEasing),
    inCustomBezier: sanitizeBezier(source.inCustomBezier, fb.inCustomBezier ?? '0.22, 1, 0.36, 1'),
    inFillMode: enumOr(source.inFillMode, FILL_MODES, DEFAULT_ANIMATION_CONFIG.inFillMode ?? 'both'),
    inDirection: enumOr(source.inDirection, DIRECTION_MODES, DEFAULT_ANIMATION_CONFIG.inDirection ?? 'normal'),
    inIterationCount: enumOr(
      source.inIterationCount,
      ['1', '2', '3', 'infinite'] as const,
      DEFAULT_ANIMATION_CONFIG.inIterationCount ?? '1'
    ),
    inTransformOrigin: enumOr(
      source.inTransformOrigin,
      ORIGIN_PRESETS,
      DEFAULT_ANIMATION_CONFIG.inTransformOrigin ?? 'center'
    ),
    outAnimation: enumOr(source.outAnimation, OUT_ANIMATIONS, DEFAULT_ANIMATION_CONFIG.outAnimation),
    outDurationMs: getNum(source.outDurationMs, fb.outDurationMs, 0, 4000, true),
    outDelayMs: getNum(source.outDelayMs, fb.outDelayMs, 0, 3000, true),
    outDistancePx: getNum(source.outDistancePx, fb.outDistancePx, 0, 120, true),
    outEasing: enumOr(source.outEasing, EASING_IDS, DEFAULT_ANIMATION_CONFIG.outEasing),
    outCustomBezier: sanitizeBezier(source.outCustomBezier, fb.outCustomBezier ?? '0.4, 0, 1, 1'),
    outTransformOrigin: enumOr(
      source.outTransformOrigin,
      ORIGIN_PRESETS,
      DEFAULT_ANIMATION_CONFIG.outTransformOrigin ?? 'center'
    ),
    staggerMs: getNum(source.staggerMs, fb.staggerMs, 0, 1000, true),
    highlightEffect: enumOr(
      source.highlightEffect,
      ['none', 'shimmer-sweep', 'double-pop', 'glow-flash', 'border-pulse', 'rainbow-edge'] as const,
      DEFAULT_ANIMATION_CONFIG.highlightEffect
    ),
    smoothExitCollapse: booleanOr(
      source.smoothExitCollapse,
      DEFAULT_ANIMATION_CONFIG.smoothExitCollapse
    ),
    bubbleTextAnim: sanitizeElementAnim(
      source.bubbleTextAnim,
      DEFAULT_ANIMATION_CONFIG.bubbleTextAnim || DEFAULT_ELEMENT_ANIM
    ),
    bubbleTextInnerAnim: sanitizeElementAnim(
      source.bubbleTextInnerAnim,
      DEFAULT_ANIMATION_CONFIG.bubbleTextInnerAnim || DEFAULT_ELEMENT_ANIM
    ),
    bubbleUsernameAnim: sanitizeElementAnim(
      source.bubbleUsernameAnim,
      DEFAULT_ANIMATION_CONFIG.bubbleUsernameAnim || DEFAULT_ELEMENT_ANIM
    ),
    bubbleUsernameInnerAnim: sanitizeElementAnim(
      source.bubbleUsernameInnerAnim,
      DEFAULT_ANIMATION_CONFIG.bubbleUsernameInnerAnim || DEFAULT_ELEMENT_ANIM
    )
  };
  const defaultElements = createDefaultElementAnimations();
  const rawElements = source.elements;
  const elementsMatchDefaultMatrix =
    isRecord(rawElements) && JSON.stringify(rawElements) === JSON.stringify(defaultElements);
  // Saving an untouched design must round-trip to the default matrix so the
  // compiler keeps using the legacy CSS path after config persistence.
  const keepDefaultMatrix =
    (!rawElements || elementsMatchDefaultMatrix) && legacyAnimationMatchesDefaults(normalized);
  return {
    ...normalized,
    elements: keepDefaultMatrix
      ? defaultElements
      : sanitizeElementAnimations(source.elements, normalized),
    customPresets: sanitizeCustomPresets(source.customPresets)
  };
}

function sanitizeHighlight(raw?: Partial<HighlightDesignConfig> | null): HighlightDesignConfig {
  const source = isRecord(raw) ? raw : {};
  return {
    effect: enumOr(
      source.effect,
      ['none', 'shimmer-sweep', 'double-pop', 'glow-flash', 'border-pulse', 'rainbow-edge'] as const,
      DEFAULT_HIGHLIGHT_CONFIG.effect
    ),
    repeatCount: enumOr(
      source.repeatCount,
      ['1', '2', '3', 'infinite'] as const,
      DEFAULT_HIGHLIGHT_CONFIG.repeatCount
    ),
    durationMs: numberInRange(
      source.durationMs,
      DEFAULT_HIGHLIGHT_CONFIG.durationMs,
      100,
      10000
    ),
    delayMs: numberInRange(source.delayMs, DEFAULT_HIGHLIGHT_CONFIG.delayMs, 0, 10000),
    intensity: numberInRange(source.intensity, DEFAULT_HIGHLIGHT_CONFIG.intensity, 0, 1),
    tintBubble: booleanOr(source.tintBubble, DEFAULT_HIGHLIGHT_CONFIG.tintBubble),
    tintOpacity: numberInRange(source.tintOpacity, DEFAULT_HIGHLIGHT_CONFIG.tintOpacity, 0, 1),
    badgeStyle: enumOr(
      source.badgeStyle,
      ['pill', 'outline', 'glow'] as const,
      DEFAULT_HIGHLIGHT_CONFIG.badgeStyle
    ),
    badgeTextColor: sanitizeDesignColor(
      source.badgeTextColor,
      DEFAULT_HIGHLIGHT_CONFIG.badgeTextColor
    ),
    accentBorderWidth: numberInRange(
      source.accentBorderWidth,
      DEFAULT_HIGHLIGHT_CONFIG.accentBorderWidth,
      0,
      16
    ),
    shimmerColor: sanitizeDesignColor(source.shimmerColor, DEFAULT_HIGHLIGHT_CONFIG.shimmerColor),
    shimmerAngle: numberInRange(
      source.shimmerAngle,
      DEFAULT_HIGHLIGHT_CONFIG.shimmerAngle,
      -60,
      60
    ),
    glowColor: sanitizeDesignColor(source.glowColor, DEFAULT_HIGHLIGHT_CONFIG.glowColor),
    applyToSuperchat: booleanOr(
      source.applyToSuperchat,
      DEFAULT_HIGHLIGHT_CONFIG.applyToSuperchat
    ),
    applyToCheer: booleanOr(source.applyToCheer, DEFAULT_HIGHLIGHT_CONFIG.applyToCheer),
    applyToMembership: booleanOr(
      source.applyToMembership,
      DEFAULT_HIGHLIGHT_CONFIG.applyToMembership
    )
  };
}

function sanitizeTypography(
  raw?: Partial<TypographyDesignConfig> | null
): TypographyDesignConfig {
  const fallback = DEFAULT_OVERLAY_DESIGN.typography;
  const source = isRecord(raw) ? raw : {};
  return {
    fontPreset: enumOr(
      source.fontPreset,
      ['sans', 'rounded', 'mono', 'serif', 'pixel', 'custom'] as const,
      fallback.fontPreset
    ),
    customFontName: stringOr(source.customFontName, fallback.customFontName, 80),
    fontSize: numberInRange(source.fontSize, fallback.fontSize, 8, 72, true),
    fontWeight: numberInRange(source.fontWeight, fallback.fontWeight, 100, 900, true),
    lineHeight: numberInRange(source.lineHeight, fallback.lineHeight, 0.8, 3),
    letterSpacing: numberInRange(source.letterSpacing, fallback.letterSpacing, -0.1, 0.5),
    textTransform: enumOr(
      source.textTransform,
      ['none', 'uppercase', 'lowercase', 'capitalize'] as const,
      fallback.textTransform
    ),
    textAlign: enumOr(
      source.textAlign,
      ['left', 'center', 'right'] as const,
      fallback.textAlign
    ),
    textColor: sanitizeDesignColor(source.textColor, fallback.textColor),
    textOutline: booleanOr(source.textOutline, fallback.textOutline),
    textOutlineWidth: numberInRange(source.textOutlineWidth, fallback.textOutlineWidth, 1, 8, true),
    textOutlineColor: sanitizeDesignColor(source.textOutlineColor, fallback.textOutlineColor),
    textShadow: booleanOr(source.textShadow, fallback.textShadow),
    textShadowColor: sanitizeDesignColor(source.textShadowColor, fallback.textShadowColor),
    textShadowBlur: numberInRange(source.textShadowBlur, fallback.textShadowBlur, 0, 40, true),
    textShadowOffsetX: numberInRange(
      source.textShadowOffsetX,
      fallback.textShadowOffsetX,
      -20,
      20,
      true
    ),
    textShadowOffsetY: numberInRange(
      source.textShadowOffsetY,
      fallback.textShadowOffsetY,
      -20,
      20,
      true
    ),
    textShadowOpacity: numberInRange(
      source.textShadowOpacity,
      fallback.textShadowOpacity,
      0,
      1
    ),
    authorColorMode: enumOr(
      source.authorColorMode,
      ['user', 'custom'] as const,
      fallback.authorColorMode
    ),
    authorCustomColor: sanitizeDesignColor(source.authorCustomColor, fallback.authorCustomColor),
    authorBold: booleanOr(source.authorBold, fallback.authorBold),
    authorItalic: booleanOr(source.authorItalic, fallback.authorItalic),
    authorUnderline: booleanOr(source.authorUnderline, fallback.authorUnderline),
    authorScale: numberInRange(source.authorScale, fallback.authorScale, 0.7, 1.6),
    emoteScale: numberInRange(source.emoteScale, fallback.emoteScale, 0.5, 4)
  };
}

function sanitizeBadgeDesign(raw?: Partial<BadgeDesignConfig> | null): BadgeDesignConfig {
  const fallback = DEFAULT_OVERLAY_DESIGN.badges;
  const source = isRecord(raw) ? raw : {};
  return {
    badgeScale: numberInRange(source.badgeScale, fallback.badgeScale, 0.5, 2.5),
    badgeShape: enumOr(
      source.badgeShape,
      ['square', 'rounded', 'pill', 'circle'] as const,
      fallback.badgeShape
    ),
    badgeTextColor: sanitizeDesignColor(source.badgeTextColor, fallback.badgeTextColor),
    badgeBgColor: sanitizeDesignColor(source.badgeBgColor, fallback.badgeBgColor),
    badgeBgOpacity: numberInRange(source.badgeBgOpacity, fallback.badgeBgOpacity, 0, 1),
    badgeGap: numberInRange(source.badgeGap, fallback.badgeGap, 0, 20, true),
    platformBadgeScale: numberInRange(
      source.platformBadgeScale,
      fallback.platformBadgeScale,
      0.5,
      2.5
    ),
    platformBadgeTextColor: sanitizeDesignColor(
      source.platformBadgeTextColor,
      fallback.platformBadgeTextColor
    ),
    channelTagColor: sanitizeDesignColor(source.channelTagColor, fallback.channelTagColor),
    channelTagBgColor: sanitizeDesignColor(source.channelTagBgColor, fallback.channelTagBgColor),
    channelTagBgOpacity: numberInRange(
      source.channelTagBgOpacity,
      fallback.channelTagBgOpacity,
      0,
      1
    ),
    timestampColor: sanitizeDesignColor(source.timestampColor, fallback.timestampColor),
    timestampSize: numberInRange(source.timestampSize, fallback.timestampSize, 8, 32, true)
  };
}

export function sanitizeOverlayDesign(
  raw?: Partial<OverlayDesignConfig> | null
): OverlayDesignConfig {
  const source = isRecord(raw) ? raw : {};
  const legacyAnimation = source.animation;
  const legacyAnimationMs = source.animationMs;
  const mergedAnim: Partial<AnimationDesignConfig> = {
    ...(isRecord(source.anim) ? source.anim : {}),
    ...(typeof legacyAnimation === 'string' ? { inAnimation: legacyAnimation } : {}),
    ...(typeof legacyAnimationMs === 'number' ? { inDurationMs: legacyAnimationMs } : {})
  };
  const sanitizedAnim = sanitizeAnimation(mergedAnim);
  const mergedHighlight = {
    ...DEFAULT_HIGHLIGHT_CONFIG,
    ...(typeof sanitizedAnim.highlightEffect === 'string'
      ? { effect: sanitizedAnim.highlightEffect }
      : {}),
    ...(isRecord(source.highlight) ? source.highlight : {})
  };

  return {
    themeId: enumOr(source.themeId, THEME_IDS, DEFAULT_OVERLAY_DESIGN.themeId),
    animation: sanitizedAnim.inAnimation,
    animationMs: sanitizedAnim.inDurationMs,
    anim: sanitizedAnim,
    highlight: sanitizeHighlight(mergedHighlight),
    roles: sanitizeRoleStyles(source.roles),
    userRules: sanitizeCustomChatterRules(source.userRules),
    bubble: sanitizeBubbleDesign(source.bubble),
    typography: sanitizeTypography(source.typography),
    badges: sanitizeBadgeDesign(source.badges),
    vector: sanitizeVectorLayer(source.vector, DEFAULT_OVERLAY_DESIGN.vector, 0),
    vectors: sanitizeVectors(source.vectors),
    filters: {
      hideBots: booleanOr(source.filters?.hideBots, DEFAULT_OVERLAY_DESIGN.filters.hideBots),
      botNames: stringOr(
        source.filters?.botNames,
        DEFAULT_OVERLAY_DESIGN.filters.botNames,
        500
      ),
      hideCommands: booleanOr(
        source.filters?.hideCommands,
        DEFAULT_OVERLAY_DESIGN.filters.hideCommands
      ),
      enableThirdPartyEmotes: booleanOr(
        source.filters?.enableThirdPartyEmotes,
        DEFAULT_OVERLAY_DESIGN.filters.enableThirdPartyEmotes
      )
    },
    superchatBgColor: sanitizeDesignColor(
      source.superchatBgColor,
      DEFAULT_OVERLAY_DESIGN.superchatBgColor
    ),
    cheerBgColor: sanitizeDesignColor(source.cheerBgColor, DEFAULT_OVERLAY_DESIGN.cheerBgColor),
    membershipBgColor: sanitizeDesignColor(
      source.membershipBgColor,
      DEFAULT_OVERLAY_DESIGN.membershipBgColor
    )
  };
}
