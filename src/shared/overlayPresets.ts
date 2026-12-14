import {
  AnimationDesignConfig,
  HighlightDesignConfig,
  OverlayDesignConfig,
  OverlayThemeId,
  RoleStyleRule,
  RoleStylesConfig
} from './types.js';

export const DEFAULT_HIGHLIGHT_CONFIG: HighlightDesignConfig = {
  effect: 'shimmer-sweep',
  repeatCount: '1',
  durationMs: 1100,
  delayMs: 120,
  intensity: 0.75,
  tintBubble: true,
  tintOpacity: 0.16,
  badgeStyle: 'pill',
  badgeTextColor: '#ffffff',
  accentBorderWidth: 4,
  shimmerColor: '#ffffff',
  shimmerAngle: -20,
  glowColor: '#f59e0b',
  applyToSuperchat: true,
  applyToCheer: true,
  applyToMembership: true
};

function makeDefaultRoleRule(overrides?: Partial<RoleStyleRule>): RoleStyleRule {
  return {
    visible: true,
    showRoleTag: false,
    roleTagLabel: '',
    badgeDisplayMode: 'inherit',
    overrideNameColor: false,
    nameColor: '#f59e0b',
    overrideBubbleBg: false,
    bubbleBgColor: '#1c222d',
    bubbleBgOpacity: 0.9,
    overrideBorder: false,
    borderColor: '#f59e0b',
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

export const DEFAULT_ANIMATION_CONFIG: AnimationDesignConfig = {
  inAnimation: 'slide-up',
  inDurationMs: 220,
  inDistancePx: 14,
  inEasing: 'smooth',
  outAnimation: 'fade',
  outDurationMs: 320,
  outDistancePx: 14,
  outEasing: 'smooth',
  staggerMs: 40,
  highlightEffect: 'shimmer-sweep',
  smoothExitCollapse: true
};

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

export const DEFAULT_OVERLAY_DESIGN: OverlayDesignConfig = {
  themeId: 'broadcast-dark',
  animation: 'slide-up',
  animationMs: 220,
  anim: structuredClone(DEFAULT_ANIMATION_CONFIG),
  highlight: structuredClone(DEFAULT_HIGHLIGHT_CONFIG),
  roles: structuredClone(DEFAULT_ROLE_STYLES),
  bubble: {
    layoutMode: 'inline',
    align: 'left',
    widthMode: 'full',
    fillMode: 'solid',
    bgColor: '#0e1116',
    bgOpacity: 0.86,
    gradientColorEnd: '#1c222d',
    gradientAngle: 135,
    backdropBlur: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: '#ffffff',
    borderOpacity: 0.14,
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
    shadowOffsetY: 2,
    maxWidthPct: 100,
    accentStripeMode: 'none',
    accentStripeWidth: 3,
    accentStripeColor: '#f59e0b',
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
    metaBubbleBorderWidth: 1,
    metaBubbleRadius: 999,
    metaBubblePaddingX: 10,
    metaBubblePaddingY: 2,
    metaBubbleTextColor: '#f3f4f6',
    metaBubbleShadowEnabled: false,
    metaBubbleShadowBlur: 8,
    metaBubbleShadowOpacity: 0.3,
    metaBubbleOffsetX: 0,
    metaBubbleOffsetY: 0,
    metaBubbleRotation: 0,
    metaBubbleRotationOrigin: 'center',
    metaShowColon: true,
    metaShowAtPrefix: true,
    metaGap: 5,
    customSvgEnabled: false,
    customSvg: '',
    customSvgTint: '#f59e0b',
    customSvgOpacity: 0.9,
    customSvgMode: 'behind',
    customSvgFit: 'contain',
    customSvgScale: 100,
    customSvgRotation: 0,
    customSvgOffsetX: 0,
    customSvgOffsetY: 0,
    metaSvgEnabled: false,
    metaSvg: '',
    metaSvgTint: '#f59e0b',
    metaSvgOpacity: 0.9,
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
    textColor: '#f3f4f6',
    textOutline: false,
    textShadow: false,
    authorColorMode: 'user',
    authorCustomColor: '#f59e0b',
    authorBold: true,
    emoteScale: 1.35
  },
  vector: {
    enabled: false,
    presetId: 'corner-bracket',
    customSvg: '',
    target: 'message',
    anchor: 'top-right',
    condition: 'all',
    color: '#f59e0b',
    size: 24,
    offsetX: -6,
    offsetY: -6,
    rotation: 0,
    opacity: 0.9
  },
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
        outAnimation: 'shrink'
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
        ...DEFAULT_OVERLAY_DESIGN.vector,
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
        ...DEFAULT_OVERLAY_DESIGN.vector,
        enabled: true,
        presetId: 'paw-print',
        target: 'message',
        anchor: 'top-right',
        color: '#fb923c',
        size: 20,
        offsetX: -6,
        offsetY: -8,
        rotation: 12,
        opacity: 0.95
      }
    }
  }
];
