import {
  AnimationDesignConfig,
  CustomChatterRule,
  OverlaySettings,
  RoleStylesConfig,
  VectorLayerConfig
} from './types.js';

/**
 * The overlay page only needs the exit half of the animation matrix (to decide
 * how long a node stays in the DOM during an exit). Sending the full 5x5 track
 * matrix with every preview update kept ~35KB of animation data alive in every
 * overlay/iframe, so the preview wire payload is trimmed to the exit tracks.
 */
export interface OverlayWireExitTrack {
  enabled: boolean;
  animation: string;
  durationMs: number;
  delayMs: number;
  playbackRate: number;
  vector: { durationMs: number; delayMs: number; speed: number };
}

export interface OverlayWireAnim {
  outAnimation: AnimationDesignConfig['outAnimation'];
  outDurationMs: number;
  outDelayMs: number;
  elements?: Record<string, { exit: OverlayWireExitTrack }>;
}

export interface OverlayWireSettings {
  direction: OverlaySettings['direction'];
  maxMessages: number;
  fadeSeconds: number;
  showPlatformBadge: boolean;
  platformBadgeStyle: OverlaySettings['platformBadgeStyle'];
  platformBadgeCustomYouTube: string;
  platformBadgeCustomTwitch: string;
  showChannelTag: boolean;
  showBadges: boolean;
  badgeDisplayMode: OverlaySettings['badgeDisplayMode'];
  showTimestamps: boolean;
  showAvatars: boolean;
  avatarDisplayMode: OverlaySettings['avatarDisplayMode'];
  avatarSize: number;
  avatarRadius: number;
  design: {
    anim: OverlayWireAnim;
    roles: RoleStylesConfig;
    userRules: CustomChatterRule[];
    vectors: VectorLayerConfig[];
    bubble: { metaShowColon: boolean; metaShowAtPrefix: boolean };
    badges: OverlaySettings['design']['badges'];
    filters: OverlaySettings['design']['filters'];
  };
}

export function slimAnimForOverlay(
  anim?: Partial<AnimationDesignConfig> | null
): OverlayWireAnim {
  const out: OverlayWireAnim = {
    outAnimation: (anim?.outAnimation ?? 'fade') as OverlayWireAnim['outAnimation'],
    outDurationMs: Number(anim?.outDurationMs) || 320,
    outDelayMs: Number(anim?.outDelayMs) || 0
  };
  if (anim?.elements && typeof anim.elements === 'object') {
    const elements: Record<string, { exit: OverlayWireExitTrack }> = {};
    for (const [key, set] of Object.entries(anim.elements)) {
      const exit = set?.exit;
      if (!exit) continue;
      elements[key] = {
        exit: {
          enabled: exit.enabled !== false,
          animation: String(exit.animation || 'none'),
          durationMs: Number(exit.durationMs) || 0,
          delayMs: Number(exit.delayMs) || 0,
          playbackRate: Number(exit.playbackRate) || 1,
          vector: {
            durationMs: Number(exit.vector?.durationMs) || 0,
            delayMs: Number(exit.vector?.delayMs) || 0,
            speed: Number(exit.vector?.speed) || 1
          }
        }
      };
    }
    out.elements = elements;
  }
  return out;
}

export function toOverlayWireSettings(overlay: OverlaySettings): OverlayWireSettings {
  const design = overlay.design;
  return {
    direction: overlay.direction,
    maxMessages: overlay.maxMessages,
    fadeSeconds: overlay.fadeSeconds,
    showPlatformBadge: overlay.showPlatformBadge,
    platformBadgeStyle: overlay.platformBadgeStyle,
    platformBadgeCustomYouTube: overlay.platformBadgeCustomYouTube,
    platformBadgeCustomTwitch: overlay.platformBadgeCustomTwitch,
    showChannelTag: overlay.showChannelTag,
    showBadges: overlay.showBadges,
    badgeDisplayMode: overlay.badgeDisplayMode,
    showTimestamps: overlay.showTimestamps,
    showAvatars: overlay.showAvatars,
    avatarDisplayMode: overlay.avatarDisplayMode,
    avatarSize: overlay.avatarSize,
    avatarRadius: overlay.avatarRadius,
    design: {
      anim: slimAnimForOverlay(design.anim),
      roles: design.roles,
      userRules: design.userRules ?? [],
      vectors: design.vectors ?? [],
      bubble: {
        metaShowColon: design.bubble?.metaShowColon !== false,
        metaShowAtPrefix: design.bubble?.metaShowAtPrefix !== false
      },
      badges: design.badges,
      filters: design.filters
    }
  };
}
