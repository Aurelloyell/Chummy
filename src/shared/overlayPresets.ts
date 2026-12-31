import {
  AnimationDesignConfig,
  CustomChatterRule,
  ElementEntranceConfig,
  HighlightDesignConfig,
  OverlayDesignConfig,
  OverlayThemeId,
  RoleStyleRule,
  RoleStylesConfig,
  VectorLayerConfig
} from './types.js';
import { createDefaultElementAnimations } from './animationPresets.js';

export interface VectorPreset {
  id: string;
  label: string;
  svg: string;
}

export const VECTOR_PRESETS: VectorPreset[] = [
  {
    id: 'corner-bracket',
    label: 'Broadcast Corner',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none"><path d="M8 24V10C8 8.9 8.9 8 10 8H24" stroke="currentColor" stroke-width="5" stroke-linecap="square"/><circle cx="34" cy="14" r="3" fill="currentColor"/></svg>'
  },
  {
    id: 'ribbon-tag',
    label: 'Corner Ribbon',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none"><path d="M10 6H38V42L24 33L10 42V6Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/></svg>'
  },
  {
    id: 'wing-crest',
    label: 'Stream Wing',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none"><path d="M6 34C10 20 22 10 42 10C35 16 32 20 38 22C29 24 26 27 32 30C22 30 15 33 6 34Z" fill="currentColor"/></svg>'
  },
  {
    id: 'cyber-slash',
    label: 'Diagonal Slash',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none"><polygon points="10,40 26,8 34,8 18,40" fill="currentColor"/><polygon points="26,40 36,20 42,20 32,40" fill="currentColor" fill-opacity="0.5"/></svg>'
  },
  {
    id: 'crown-badge',
    label: 'Crown Mark',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none"><path d="M6 35L10 15L19 24L24 11L29 24L38 15L42 35H6Z" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><rect x="8" y="38" width="32" height="4" rx="2" fill="currentColor"/></svg>'
  },
  {
    id: 'pixel-frame',
    label: 'Pixel Corner',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="currentColor"><rect x="6" y="6" width="18" height="6"/><rect x="6" y="12" width="6" height="12"/><rect x="28" y="6" width="6" height="6"/><rect x="6" y="28" width="6" height="6"/></svg>'
  },
  {
    id: 'paw-print',
    label: 'VTuber Paw',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="currentColor"><circle cx="13" cy="18" r="4"/><circle cx="24" cy="13" r="4"/><circle cx="35" cy="18" r="4"/><path d="M14 31C14 25.5 18.5 22 24 22C29.5 22 34 25.5 34 31C34 35.5 30 38 24 38C18 38 14 35.5 14 31Z"/></svg>'
  }
];

export const DEFAULT_ELEMENT_ANIM: ElementEntranceConfig = {
  enabled: false,
  animation: 'fade',
  durationMs: 220,
  delayMs: 60,
  distancePx: 10,
  easing: 'smooth',
  customBezier: '0.22, 1, 0.36, 1',
  transformOrigin: 'left center'
};

export const DEFAULT_ANIMATION_CONFIG: AnimationDesignConfig = {
  inAnimation: 'slide-up',
  inDurationMs: 220,
  inDelayMs: 0,
  inDistancePx: 14,
  inEasing: 'smooth',
  inCustomBezier: '0.22, 1, 0.36, 1',
  inFillMode: 'both',
  inDirection: 'normal',
  inIterationCount: '1',
  inTransformOrigin: 'bottom left',
  outAnimation: 'fade',
  outDurationMs: 320,
  outDelayMs: 0,
  outDistancePx: 14,
  outEasing: 'smooth',
  outCustomBezier: '0.4, 0, 1, 1',
  outTransformOrigin: 'center',
  staggerMs: 40,
  highlightEffect: 'shimmer-sweep',
  smoothExitCollapse: true,
  bubbleTextAnim: { ...DEFAULT_ELEMENT_ANIM, enabled: false, animation: 'slide-up', delayMs: 40 },
  bubbleTextInnerAnim: { ...DEFAULT_ELEMENT_ANIM, enabled: false, animation: 'fade', delayMs: 80 },
  bubbleUsernameAnim: { ...DEFAULT_ELEMENT_ANIM, enabled: false, animation: 'pop', delayMs: 20 },
  bubbleUsernameInnerAnim: { ...DEFAULT_ELEMENT_ANIM, enabled: false, animation: 'slide-left', delayMs: 70 },
  elements: createDefaultElementAnimations(),
  customPresets: []
};

export const DEFAULT_HIGHLIGHT_CONFIG: HighlightDesignConfig = {
  effect: 'shimmer-sweep',
  repeatCount: '1',
  durationMs: 1100,
  delayMs: 0,
  intensity: 0.75,
  tintBubble: true,
  tintOpacity: 0.16,
  badgeStyle: 'pill',
  badgeTextColor: '#ffffff',
  accentBorderWidth: 4,
  shimmerColor: '#ffffff',
  shimmerAngle: 110,
  glowColor: '',
  applyToSuperchat: true,
  applyToCheer: true,
  applyToMembership: true
};

export const DEFAULT_VECTOR_CONFIG: VectorLayerConfig = {
  id: 'ornament-1',
  enabled: false,
  presetId: 'corner-bracket',
  customSvg: '',
  target: 'message',
  anchor: 'top-right',
  condition: 'all',
  color: '#f59e0b',
  colorLoopEnabled: false,
  colorLoopSpeed: 6,
  size: 24,
  offsetX: -6,
  offsetY: -6,
  rotation: 0,
  opacity: 0.9,
  inAnimation: 'pop',
  inDurationMs: 280,
  inDelayMs: 60,
  loopAnimation: 'none',
  loopDurationMs: 2400,
  loopEasing: 'ease-in-out',
  loopAmplitude: 1
};

function makeDefaultRoleRule(overrides?: Partial<RoleStyleRule>): RoleStyleRule {
  return {
    visible: true,
    showRoleTag: false,
    roleTagLabel: '',
    badgeDisplayMode: 'inherit',
    overrideNameColor: false,
    nameColor: '#f59e0b',
    nameColorEnd: '#ec4899',
    nameGradientEnabled: false,
    nameGradientAngle: 90,
    nameRainbow: false,
    nameRainbowSpeed: 6,
    overrideBubbleBg: false,
    bubbleBgColor: '#1c222d',
    bubbleBgColorEnd: '#2b1c3d',
    bubbleFillMode: 'solid',
    bubbleGradientAngle: 135,
    bubbleBgOpacity: 0.9,
    overrideBorder: false,
    borderColor: '#f59e0b',
    borderColorEnd: '#38bdf8',
    borderMode: 'solid',
    borderAnimated: false,
    borderAnimationSpeed: 4,
    borderWidth: 2,
    overrideTextColor: false,
    textColor: '#f3f4f6',
    scale: 1,
    ...overrides
  };
}

export const DEFAULT_ROLE_STYLES: RoleStylesConfig = {
  broadcaster: makeDefaultRoleRule({
    roleTagLabel: 'STREAMER',
    nameColor: '#fbbf24',
    borderColor: '#f59e0b',
    bubbleBgColor: '#451a03'
  }),
  moderator: makeDefaultRoleRule({
    roleTagLabel: 'MOD',
    nameColor: '#38bdf8',
    borderColor: '#0ea5e9',
    bubbleBgColor: '#082f49'
  }),
  vip: makeDefaultRoleRule({
    roleTagLabel: 'VIP',
    nameColor: '#f472b6',
    borderColor: '#ec4899',
    bubbleBgColor: '#500724'
  }),
  subscriber: makeDefaultRoleRule({
    roleTagLabel: 'SUB',
    nameColor: '#a78bfa',
    borderColor: '#8b5cf6',
    bubbleBgColor: '#2e1065'
  }),
  viewer: makeDefaultRoleRule({
    roleTagLabel: 'VIEWER',
    nameColor: '#f3f4f6',
    borderColor: '#475569',
    bubbleBgColor: '#0e1116'
  })
};

export const MAX_CUSTOM_USER_RULES = 50;

export function createCustomChatterRule(
  overrides: Partial<CustomChatterRule> = {}
): CustomChatterRule {
  return {
    id: '',
    enabled: true,
    userName: '',
    platform: 'any',
    ...makeDefaultRoleRule({ roleTagLabel: '', nameColor: '#fbbf24' }),
    ...overrides
  };
}

export const DEFAULT_OVERLAY_DESIGN: OverlayDesignConfig = {
  themeId: 'broadcast-dark',
  animation: 'slide-up',
  animationMs: 220,
  anim: structuredClone(DEFAULT_ANIMATION_CONFIG),
  highlight: structuredClone(DEFAULT_HIGHLIGHT_CONFIG),
  roles: structuredClone(DEFAULT_ROLE_STYLES),
  userRules: [],
  bubble: {
    layoutMode: 'inline',
    align: 'left',
    widthMode: 'full',
    fillMode: 'solid',
    bgColor: '#0e1116',
    bgOpacity: 0.86,
    gradientColorMid: '#182234',
    gradientColorEnd: '#1c222d',
    gradientAngle: 135,
    fillAnimated: false,
    fillAnimationSpeed: 8,
    backdropBlur: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderMode: 'solid',
    borderColor: '#ffffff',
    borderColor2: '#f59e0b',
    borderColor3: '#38bdf8',
    borderOpacity: 0.14,
    borderAnimated: false,
    borderAnimationSpeed: 6,
    radiusTopLeft: 8,
    radiusTopRight: 8,
    radiusBottomRight: 8,
    radiusBottomLeft: 8,
    paddingY: 8,
    paddingX: 12,
    gap: 8,
    shadowEnabled: true,
    shadowBlur: 12,
    shadowOpacity: 0.35,
    shadowColor: '#000000',
    shadowOffsetX: 0,
    shadowOffsetY: 4,
    maxWidthPct: 100,
    accentStripeMode: 'none',
    accentStripeWidth: 3,
    accentStripeColor: '#f59e0b',
    accentStripeColor2: '#38bdf8',
    accentStripeAnimated: false,
    accentStripeAnimationSpeed: 4,
    tailPosition: 'none',
    tailSize: 10,
    headerBgColor: '#1c222d',
    headerBgOpacity: 0.92,
    headerRadius: 999,
    metaBubbleEnabled: false,
    metaBubbleBgColor: '#1c222d',
    metaBubbleBgOpacity: 0.92,
    metaBubbleBorderColor: '#ffffff',
    metaBubbleBorderOpacity: 0.14,
    metaBubbleBorderWidth: 0,
    metaBubbleRadius: 999,
    metaBubbleRadiusTopLeft: 999,
    metaBubbleRadiusTopRight: 999,
    metaBubbleRadiusBottomRight: 999,
    metaBubbleRadiusBottomLeft: 999,
    metaBubbleLayer: 'front',
    metaBubblePaddingX: 8,
    metaBubblePaddingY: 3,
    metaBubbleTextColor: '#f8fafc',
    metaBubbleShadowEnabled: false,
    metaBubbleShadowBlur: 8,
    metaBubbleShadowOpacity: 0.25,
    metaBubbleOffsetX: 0,
    metaBubbleOffsetY: 0,
    metaBubbleRotation: 0,
    metaBubbleRotationOrigin: 'center',
    metaShowColon: true,
    metaShowAtPrefix: true,
    metaGap: 6,
    customSvgEnabled: false,
    customSvg: '',
    customSvgTint: '#ffffff',
    customSvgOpacity: 0.25,
    customSvgMode: 'behind',
    customSvgFit: 'contain',
    customSvgScale: 100,
    customSvgRotation: 0,
    customSvgOffsetX: 0,
    customSvgOffsetY: 0,
    metaSvgEnabled: false,
    metaSvg: '',
    metaSvgTint: '#ffffff',
    metaSvgOpacity: 0.25,
    metaSvgMode: 'behind',
    metaSvgFit: 'contain',
    metaSvgScale: 100,
    metaSvgRotation: 0
  },
  typography: {
    fontPreset: 'sans',
    customFontName: '',
    fontSize: 15,
    fontWeight: 500,
    lineHeight: 1.4,
    letterSpacing: 0,
    textTransform: 'none',
    textAlign: 'left',
    textColor: '#f3f4f6',
    textOutline: false,
    textOutlineWidth: 1,
    textOutlineColor: '#000000',
    textShadow: false,
    textShadowColor: '#000000',
    textShadowBlur: 6,
    textShadowOffsetX: 0,
    textShadowOffsetY: 2,
    textShadowOpacity: 0.9,
    authorColorMode: 'user',
    authorCustomColor: '#f59e0b',
    authorBold: true,
    authorItalic: false,
    authorUnderline: false,
    authorScale: 1,
    emoteScale: 1.35
  },
  badges: {
    badgeScale: 1,
    badgeShape: 'rounded',
    badgeTextColor: '#f3f4f6',
    badgeBgColor: '#ffffff',
    badgeBgOpacity: 0.14,
    badgeGap: 3,
    platformBadgeScale: 1,
    platformBadgeTextColor: '#ffffff',
    channelTagColor: '#cbd5e1',
    channelTagBgColor: '#ffffff',
    channelTagBgOpacity: 0.12,
    timestampColor: '#94a3b8',
    timestampSize: 11
  },
  vector: structuredClone(DEFAULT_VECTOR_CONFIG),
  vectors: [],
  filters: {
    hideBots: false,
    botNames: 'nightbot,streamelements,streamlabs,fossabot,moobot',
    hideCommands: false,
    enableThirdPartyEmotes: true
  },
  superchatBgColor: '#b45309',
  cheerBgColor: '#6d28d9',
  membershipBgColor: '#047857'
};

export interface OverlayThemePreset {
  id: OverlayThemeId;
  label: string;
  description: string;
  patch: Partial<OverlayDesignConfig>;
}

export const OVERLAY_THEMES: OverlayThemePreset[] = [
  {
    id: 'broadcast-dark',
    label: 'Broadcast Dark',
    description: 'Charcoal slate cards tuned for OBS scenes',
    patch: structuredClone(DEFAULT_OVERLAY_DESIGN)
  },
  {
    id: 'classic',
    label: 'Classic Stream',
    description: 'Compact inline chat with subtle dark backing',
    patch: {
      themeId: 'classic',
      animation: 'fade',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'fade',
        inDurationMs: 180,
        outAnimation: 'fade'
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'inline',
        bgColor: '#090b0f',
        bgOpacity: 0.72,
        borderWidth: 0,
        radiusTopLeft: 4,
        radiusTopRight: 4,
        radiusBottomRight: 4,
        radiusBottomLeft: 4,
        paddingY: 5,
        paddingX: 9,
        gap: 4,
        shadowEnabled: false,
        accentStripeMode: 'none',
        tailPosition: 'none'
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'sans',
        fontSize: 14,
        textColor: '#f3f4f6',
        textOutline: false,
        textShadow: true
      }
    }
  },
  {
    id: 'bubbles',
    label: 'Speech Bubbles',
    description: 'Rounded speech bubbles with left tail and stacked author',
    patch: {
      themeId: 'bubbles',
      animation: 'pop',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'pop',
        inEasing: 'spring',
        inDurationMs: 260,
        outAnimation: 'pop-out'
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'stacked',
        widthMode: 'hug',
        fillMode: 'gradient',
        bgColor: '#161b26',
        bgOpacity: 0.92,
        gradientColorEnd: '#1f2937',
        gradientAngle: 145,
        borderWidth: 1,
        borderColor: '#94a3b8',
        borderOpacity: 0.25,
        radiusTopLeft: 4,
        radiusTopRight: 16,
        radiusBottomRight: 16,
        radiusBottomLeft: 16,
        paddingY: 10,
        paddingX: 14,
        gap: 10,
        tailPosition: 'left-top',
        tailSize: 10
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'rounded',
        fontSize: 15,
        textColor: '#f8fafc'
      }
    }
  },
  {
    id: 'outline',
    label: 'Outline (No Box)',
    description: 'Transparent background with crisp outlined text over gameplay',
    patch: {
      themeId: 'outline',
      animation: 'slide-up',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'slide-up',
        outAnimation: 'fade'
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'inline',
        bgColor: '#000000',
        bgOpacity: 0,
        borderWidth: 0,
        backdropBlur: 0,
        paddingY: 2,
        paddingX: 4,
        gap: 6,
        shadowEnabled: false,
        accentStripeMode: 'none',
        tailPosition: 'none'
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'sans',
        fontSize: 18,
        fontWeight: 700,
        textColor: '#ffffff',
        textOutline: true,
        textShadow: true
      }
    }
  },
  {
    id: 'neon',
    label: 'Neon Edge',
    description: 'Platform-colored left edge bars and sharp dark contrast',
    patch: {
      themeId: 'neon',
      animation: 'slide-left',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'slide-left',
        inDistancePx: 22,
        outAnimation: 'slide-right',
        highlightEffect: 'glow-flash'
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'inline',
        bgColor: '#090d16',
        bgOpacity: 0.9,
        borderWidth: 1,
        borderColor: '#38bdf8',
        borderOpacity: 0.35,
        radiusTopLeft: 4,
        radiusTopRight: 10,
        radiusBottomRight: 10,
        radiusBottomLeft: 4,
        accentStripeMode: 'platform',
        accentStripeWidth: 4,
        tailPosition: 'none'
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'sans',
        fontSize: 15,
        textColor: '#f8fafc'
      }
    }
  },
  {
    id: 'light-cards',
    label: 'Light Cards',
    description: 'Crisp light paper cards with dark ink text',
    patch: {
      themeId: 'light-cards',
      animation: 'slide-up',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'slide-up',
        outAnimation: 'slide-down'
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'stacked',
        bgColor: '#f8fafc',
        bgOpacity: 0.95,
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderOpacity: 0.9,
        radiusTopLeft: 10,
        radiusTopRight: 10,
        radiusBottomRight: 10,
        radiusBottomLeft: 10,
        shadowEnabled: true,
        shadowBlur: 14,
        shadowOpacity: 0.2,
        accentStripeMode: 'platform',
        accentStripeWidth: 4,
        tailPosition: 'none'
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'sans',
        fontSize: 15,
        fontWeight: 600,
        textColor: '#111827',
        authorColorMode: 'custom',
        authorCustomColor: '#1e293b',
        textOutline: false,
        textShadow: false
      }
    }
  },
  {
    id: 'pixel',
    label: 'Pixel Arcade',
    description: 'Retro pixel typeface inside hard-edged dark boxes',
    patch: {
      themeId: 'pixel',
      animation: 'none',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'none',
        outAnimation: 'none',
        highlightEffect: 'none'
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'stacked',
        bgColor: '#0b0b12',
        bgOpacity: 0.94,
        borderWidth: 2,
        borderColor: '#e2e8f0',
        borderOpacity: 0.85,
        radiusTopLeft: 0,
        radiusTopRight: 0,
        radiusBottomRight: 0,
        radiusBottomLeft: 0,
        paddingY: 8,
        paddingX: 10,
        shadowEnabled: false,
        tailPosition: 'none'
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'pixel',
        fontSize: 12,
        lineHeight: 1.6,
        textColor: '#f8fafc',
        textOutline: false,
        textShadow: false
      },
      vector: {
        ...DEFAULT_VECTOR_CONFIG,
        enabled: true,
        presetId: 'pixel-frame',
        target: 'message',
        anchor: 'top-left',
        color: '#f59e0b',
        size: 16,
        offsetX: -4,
        offsetY: -4
      }
    }
  },
  {
    id: 'vtuber-pastel',
    label: 'Split Author Pill',
    description: 'Floating author badge pill overlapping the top edge of a soft bubble',
    patch: {
      themeId: 'vtuber-pastel',
      animation: 'pop',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'bounce',
        inEasing: 'spring',
        inDurationMs: 340,
        outAnimation: 'shrink',
        highlightEffect: 'double-pop'
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'split-pill',
        widthMode: 'hug',
        fillMode: 'solid',
        bgColor: '#fff7ed',
        bgOpacity: 0.95,
        borderWidth: 2,
        borderColor: '#fb923c',
        borderOpacity: 0.85,
        radiusTopLeft: 14,
        radiusTopRight: 14,
        radiusBottomRight: 14,
        radiusBottomLeft: 4,
        paddingY: 12,
        paddingX: 14,
        gap: 14,
        headerBgColor: '#1e293b',
        headerBgOpacity: 0.96,
        headerRadius: 999,
        tailPosition: 'left-bottom',
        tailSize: 10
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'rounded',
        fontSize: 15,
        fontWeight: 600,
        textColor: '#1f2937',
        textOutline: false,
        textShadow: false
      },
      vector: {
        ...DEFAULT_VECTOR_CONFIG,
        enabled: true,
        presetId: 'paw-print',
        target: 'message',
        anchor: 'top-right',
        color: '#fb923c',
        size: 20,
        offsetX: -6,
        offsetY: -8,
        rotation: 12,
        opacity: 0.95,
        loopAnimation: 'idle-sway',
        loopDurationMs: 2600
      }
    }
  },
  {
    id: 'kawaii-cloud',
    label: 'Kawaii Cloud',
    description: 'Soft lavender speech bubble with gentle idle floating wing ornament',
    patch: {
      themeId: 'kawaii-cloud',
      animation: 'pop-elastic',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'pop-elastic',
        inEasing: 'spring',
        inDurationMs: 380,
        outAnimation: 'pop-out',
        bubbleTextInnerAnim: {
          ...DEFAULT_ELEMENT_ANIM,
          enabled: true,
          animation: 'fade',
          delayMs: 90
        }
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'split-pill',
        widthMode: 'hug',
        fillMode: 'gradient',
        bgColor: '#fdf2f8',
        bgOpacity: 0.96,
        gradientColorEnd: '#ede9fe',
        gradientAngle: 135,
        borderWidth: 2,
        borderColor: '#f472b6',
        borderOpacity: 0.8,
        radiusTopLeft: 20,
        radiusTopRight: 20,
        radiusBottomRight: 20,
        radiusBottomLeft: 6,
        paddingY: 12,
        paddingX: 16,
        gap: 14,
        headerBgColor: '#831843',
        headerBgOpacity: 0.92,
        headerRadius: 999,
        tailPosition: 'left-bottom',
        tailSize: 10
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'rounded',
        fontSize: 15,
        fontWeight: 600,
        textColor: '#3b0764'
      },
      vector: {
        ...DEFAULT_VECTOR_CONFIG,
        enabled: true,
        presetId: 'wing-crest',
        target: 'message',
        anchor: 'top-right',
        color: '#ec4899',
        size: 24,
        offsetX: -8,
        offsetY: -10,
        loopAnimation: 'idle-float',
        loopDurationMs: 2200
      }
    }
  },
  {
    id: 'cyber-terminal',
    label: 'Cyber HUD',
    description: 'Monospace tactical frame with bracket corner and crisp cyan edge',
    patch: {
      themeId: 'cyber-terminal',
      animation: 'skew-slide',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'skew-slide',
        inEasing: 'snappy',
        inDurationMs: 240,
        outAnimation: 'slide-left',
        bubbleUsernameInnerAnim: {
          ...DEFAULT_ELEMENT_ANIM,
          enabled: true,
          animation: 'slide-left',
          delayMs: 50
        }
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'inline',
        bgColor: '#05080f',
        bgOpacity: 0.9,
        borderWidth: 1,
        borderColor: '#22d3ee',
        borderOpacity: 0.55,
        radiusTopLeft: 0,
        radiusTopRight: 10,
        radiusBottomRight: 0,
        radiusBottomLeft: 10,
        paddingY: 8,
        paddingX: 12,
        accentStripeMode: 'channel',
        accentStripeWidth: 3
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'mono',
        fontSize: 13,
        textColor: '#e2e8f0'
      },
      vector: {
        ...DEFAULT_VECTOR_CONFIG,
        enabled: true,
        presetId: 'corner-bracket',
        target: 'message',
        anchor: 'top-left',
        color: '#22d3ee',
        size: 18,
        offsetX: -4,
        offsetY: -4,
        loopAnimation: 'idle-breathe',
        loopDurationMs: 2800
      }
    }
  },
  {
    id: 'frosted-glass',
    label: 'Frosted Glass',
    description: 'Translucent blur cards with subtle light edge and zoom-blur entrance',
    patch: {
      themeId: 'frosted-glass',
      animation: 'zoom-blur',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'zoom-blur',
        inDurationMs: 280,
        outAnimation: 'blur-out',
        outDurationMs: 360
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'stacked',
        bgColor: '#0f172a',
        bgOpacity: 0.52,
        backdropBlur: 12,
        borderWidth: 1,
        borderColor: '#ffffff',
        borderOpacity: 0.24,
        radiusTopLeft: 14,
        radiusTopRight: 14,
        radiusBottomRight: 14,
        radiusBottomLeft: 14,
        paddingY: 9,
        paddingX: 14
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'sans',
        fontSize: 15,
        textColor: '#f8fafc',
        textShadow: true
      }
    }
  },
  {
    id: 'comic-book',
    label: 'Comic Panel',
    description: 'High-contrast ink border, crisp speech tail, and punchy pop motion',
    patch: {
      themeId: 'comic-book',
      animation: 'pop-elastic',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'pop-elastic',
        inEasing: 'spring',
        inDurationMs: 320,
        outAnimation: 'flip-out'
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'stacked',
        widthMode: 'hug',
        bgColor: '#fef9c3',
        bgOpacity: 0.98,
        borderWidth: 3,
        borderColor: '#0f172a',
        borderOpacity: 1,
        radiusTopLeft: 6,
        radiusTopRight: 16,
        radiusBottomRight: 16,
        radiusBottomLeft: 6,
        paddingY: 9,
        paddingX: 14,
        shadowEnabled: true,
        shadowBlur: 0,
        shadowOpacity: 0.95,
        tailPosition: 'left-top',
        tailSize: 12
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'rounded',
        fontSize: 15,
        fontWeight: 700,
        textColor: '#0f172a',
        authorColorMode: 'custom',
        authorCustomColor: '#b91c1c'
      }
    }
  },
  {
    id: 'minimal-ticker',
    label: 'Minimal Ticker',
    description: 'Ultra-compact single-row strip with fast fade in and out',
    patch: {
      themeId: 'minimal-ticker',
      animation: 'fade',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'fade',
        inDurationMs: 140,
        outAnimation: 'fade',
        outDurationMs: 200
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'inline',
        widthMode: 'hug',
        bgColor: '#090b0f',
        bgOpacity: 0.65,
        borderWidth: 0,
        radiusTopLeft: 999,
        radiusTopRight: 999,
        radiusBottomRight: 999,
        radiusBottomLeft: 999,
        paddingY: 4,
        paddingX: 12,
        gap: 4,
        shadowEnabled: false
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'sans',
        fontSize: 13,
        textColor: '#f3f4f6'
      }
    }
  },
  {
    id: 'gold-broadcast',
    label: 'Gold Tournament',
    description: 'Dark slate broadcast card with gold trim and rotating crown crest',
    patch: {
      themeId: 'gold-broadcast',
      animation: 'flip-x',
      anim: {
        ...DEFAULT_ANIMATION_CONFIG,
        inAnimation: 'flip-x',
        inDurationMs: 320,
        outAnimation: 'blur-out'
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'stacked',
        fillMode: 'gradient',
        bgColor: '#111827',
        bgOpacity: 0.94,
        gradientColorEnd: '#1e1b2e',
        gradientAngle: 120,
        borderWidth: 1,
        borderColor: '#f59e0b',
        borderOpacity: 0.65,
        radiusTopLeft: 8,
        radiusTopRight: 8,
        radiusBottomRight: 8,
        radiusBottomLeft: 8,
        accentStripeMode: 'custom',
        accentStripeWidth: 4,
        accentStripeColor: '#f59e0b'
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontPreset: 'sans',
        fontSize: 15,
        textColor: '#f9fafb'
      },
      vector: {
        ...DEFAULT_VECTOR_CONFIG,
        enabled: true,
        presetId: 'crown-badge',
        target: 'message',
        anchor: 'top-right',
        color: '#f59e0b',
        size: 20,
        offsetX: -6,
        offsetY: -8,
        loopAnimation: 'loop-pulse',
        loopDurationMs: 2200
      }
    }
  }
];
