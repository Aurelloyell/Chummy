export type Platform = 'youtube' | 'twitch';

export type LiveStatus = 'unknown' | 'checking' | 'live' | 'upcoming' | 'offline' | 'error';

export interface StreamInfo {
  videoId: string;
  title: string;
  viewerCount: number | null;
  isLive: boolean;
  isUpcoming?: boolean;
}

export interface ChannelLiveState {
  status: LiveStatus;
  isLive: boolean;
  activeStreams: StreamInfo[];
  videoId: string | null;
  streamTitle: string | null;
  viewerCount: number | null;
  lastCheckedAt: string | null;
  lastError: string | null;
  chatConnected: boolean;
}

export interface ChannelConfig {
  id: string;
  platform: Platform;
  input: string;
  handleOrLogin: string;
  displayName: string;
  avatarUrl: string | null;
  accentColor: string;
  enabled: boolean;
  selected: boolean;
  connectWhenOffline: boolean;
  pinnedVideoId: string | null;
  liveState: ChannelLiveState;
}

export interface ChatBadge {
  label: string;
  iconUrl?: string;
  role: 'broadcaster' | 'moderator' | 'vip' | 'subscriber' | 'member' | 'staff' | 'other';
}

export type ChatSegment =
  | { type: 'text'; text: string }
  | { type: 'emote'; name: string; url: string };

export interface ChatMessage {
  id: string;
  channelId: string;
  channelLabel: string;
  channelColor: string;
  platform: Platform;
  videoId?: string | null;
  eventType: 'chat' | 'superchat' | 'membership' | 'cheer' | 'system';
  author: string;
  authorId?: string;
  authorColor: string;
  authorAvatar?: string | null;
  badges: ChatBadge[];
  segments: ChatSegment[];
  rawText: string;
  highlightAmount?: string;
  highlightColor?: string;
  timestamp: number;
  deleted?: boolean;
}

export type OverlayThemeId =
  | 'broadcast-dark'
  | 'classic'
  | 'bubbles'
  | 'outline'
  | 'neon'
  | 'light-cards'
  | 'pixel'
  | 'vtuber-pastel'
  | 'kawaii-cloud'
  | 'cyber-terminal'
  | 'frosted-glass'
  | 'comic-book'
  | 'minimal-ticker'
  | 'gold-broadcast';

export type BubbleLayoutMode = 'inline' | 'stacked' | 'split-pill';
export type BubbleTailPosition = 'none' | 'left-top' | 'left-bottom' | 'right-bottom' | 'top-left';

export type OverlayAnimationType =
  | 'none'
  | 'fade'
  | 'slide-up'
  | 'slide-down'
  | 'slide-left'
  | 'slide-right'
  | 'pop'
  | 'pop-elastic'
  | 'bounce'
  | 'flip-x'
  | 'flip-y'
  | 'rotate-in'
  | 'zoom-blur'
  | 'skew-slide';

export type OutAnimationType =
  | 'none'
  | 'fade'
  | 'pop-out'
  | 'slide-up'
  | 'slide-down'
  | 'slide-left'
  | 'slide-right'
  | 'shrink'
  | 'blur-out'
  | 'flip-out'
  | 'rotate-out';

export type AnimationEasingId =
  | 'smooth'
  | 'spring'
  | 'snappy'
  | 'ease-in-out'
  | 'ease-in'
  | 'ease-out'
  | 'linear'
  | 'steps-4'
  | 'custom';

export type AnimationFillMode = 'both' | 'forwards' | 'backwards' | 'none';
export type AnimationDirectionMode =
  | 'normal'
  | 'reverse'
  | 'alternate'
  | 'alternate-reverse';
export type AnimationIterationCount = '1' | '2' | '3' | '4' | 'infinite';
export type AnimationPlayState = 'running' | 'paused';
export type AnimationInterpolationMode = 'linear' | 'smooth' | 'spring' | 'steps';
export type AnimationOriginPreset =
  | 'center'
  | 'top left'
  | 'top center'
  | 'top right'
  | 'left center'
  | 'right center'
  | 'bottom left'
  | 'bottom center'
  | 'bottom right';

/** Named animation ids accepted by the extended editor. Legacy ids stay valid. */
export type AnimationId =
  | OverlayAnimationType
  | OutAnimationType
  | 'vector-placement'
  | 'custom'
  | 'idle-float'
  | 'idle-breathe'
  | 'idle-sway'
  | 'idle-glow'
  | 'loop-pulse'
  | 'loop-bounce'
  | 'loop-wiggle'
  | 'loop-breathe-glow'
  | 'rotate-cw'
  | 'rotate-ccw'
  | 'rotate-pendulum'
  | 'rotate-tilt';

export type AnimationPresetCategory =
  | 'entrance'
  | 'exit'
  | 'idle'
  | 'loop'
  | 'rotate'
  | 'vector';

export type AnimationElementKey =
  | 'bubble'
  | 'bubbleText'
  | 'bubbleTextInner'
  | 'bubbleUsername'
  | 'bubbleUsernameInner';

export type AnimationTrackKey = 'entrance' | 'exit' | 'idle' | 'loop' | 'rotate';

export interface AnimationKeyframePoint {
  offset: number;
  opacity?: number;
  translateX?: number;
  translateY?: number;
  translateZ?: number;
  scaleX?: number;
  scaleY?: number;
  scaleZ?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  skewX?: number;
  skewY?: number;
  blur?: number;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  dropShadow?: number;
  clipPath?: string;
}

export interface VectorPlacementConfig {
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  distancePx: number;
  directionDeg: number;
  durationMs: number;
  delayMs: number;
  easing: AnimationEasingId;
  customBezier: string;
  interpolation: AnimationInterpolationMode;
  rotateFrom: number;
  rotateTo: number;
  scaleFrom: number;
  scaleTo: number;
  loop: 'none' | 'ping-pong' | 'restart';
  speed: number;
  acceleration: number;
  deceleration: number;
}

export interface AnimationSpec {
  presetId: string;
  animation: AnimationId;
  durationMs: number;
  delayMs: number;
  distancePx: number;
  easing: AnimationEasingId;
  customBezier: string;
  transformOrigin: AnimationOriginPreset;
  iterationCount: AnimationIterationCount;
  direction: AnimationDirectionMode;
  fillMode: AnimationFillMode;
  playState: AnimationPlayState;
  playbackRate: number;
  perspective: number;
  intensity: number;
  staggerMs: number;
  chainAfterEntrance: boolean;
  startOpacity: number;
  endOpacity: number;
  startTranslateX: number;
  startTranslateY: number;
  startTranslateZ: number;
  endTranslateX: number;
  endTranslateY: number;
  endTranslateZ: number;
  startScaleX: number;
  startScaleY: number;
  startScaleZ: number;
  endScaleX: number;
  endScaleY: number;
  endScaleZ: number;
  startRotateX: number;
  startRotateY: number;
  startRotateZ: number;
  endRotateX: number;
  endRotateY: number;
  endRotateZ: number;
  startSkewX: number;
  startSkewY: number;
  endSkewX: number;
  endSkewY: number;
  startBlur: number;
  endBlur: number;
  startBrightness: number;
  endBrightness: number;
  startContrast: number;
  endContrast: number;
  startSaturation: number;
  endSaturation: number;
  startDropShadow: number;
  endDropShadow: number;
  startClipPath: string;
  endClipPath: string;
  useCustomKeyframes: boolean;
  customKeyframes: AnimationKeyframePoint[];
  vector: VectorPlacementConfig;
}

/**
 * Legacy element config shape (only the original entrance fields were required).
 * Rich per-track fields stay optional so older saved designs and tests keep
 * compiling; the sanitizer normalizes every track into a full ElementTrackConfig.
 */
export interface ElementEntranceConfig extends Partial<AnimationSpec> {
  enabled: boolean;
  animation: AnimationId;
  durationMs: number;
  delayMs: number;
  distancePx: number;
  easing: AnimationEasingId;
  customBezier: string;
  transformOrigin: AnimationOriginPreset;
}

export type ElementTrackConfig = Required<ElementEntranceConfig>;

export interface ElementAnimationSet {
  entrance: ElementTrackConfig;
  exit: ElementTrackConfig;
  idle: ElementTrackConfig;
  loop: ElementTrackConfig;
  rotate: ElementTrackConfig;
}

export type ElementAnimationsConfig = Record<AnimationElementKey, ElementAnimationSet>;

export interface CustomAnimationPreset {
  id: string;
  name: string;
  category: AnimationPresetCategory;
  description: string;
  spec: ElementTrackConfig;
}

export type PlatformBadgeStyle = 'text' | 'logo' | 'custom';
export type BadgeDisplayMode = 'auto' | 'icon' | 'text';
export type RoleBadgeDisplayMode = 'inherit' | BadgeDisplayMode;
export type AvatarDisplayMode = 'image' | 'initials';
export type BubblePaintMode = 'solid' | 'gradient' | 'rainbow';
export type AccentStripeMode = 'none' | 'platform' | 'channel' | 'custom' | 'gradient' | 'rainbow';
export type CustomSvgMode = 'behind' | 'front';
export type CustomSvgFit = 'contain' | 'cover' | 'stretch';
export type MetaBubbleLayer = 'behind' | 'front';
export type MetaRotationOrigin = 'left' | 'center' | 'right';

export type HubThemePreset = 'dark' | 'light' | 'midnight' | 'forest' | 'paper' | 'custom';
export type HubUiMode = 'choom' | 'chum';

export interface HubThemeConfig {
  preset: HubThemePreset;
  canvas: string;
  surface: string;
  elevated: string;
  hover: string;
  border: string;
  borderStrong: string;
  text: string;
  muted: string;
  accent: string;
  accentHover: string;
  accentInk: string;
}

export type ChatFeedFontPreset = 'sans' | 'rounded' | 'mono' | 'serif' | 'pixel';
export type ChatFeedMessageStyle = 'cards' | 'bubbles' | 'plain' | 'glass';
export type ChatFeedEnterAnimation = 'none' | 'fade' | 'slide-up' | 'pop';
export type ChatFeedTimeFormat = 'locale' | '12h' | '24h';
export type ChatFeedMode = 'selected' | 'all' | 'live';
export type ChatFeedLayout = 'combined' | 'split';

export interface ChatFeedPopupSettings {
  width: number;
  height: number;
  fontSize: number;
  backgroundColor: string;
  backgroundOpacity: number;
  contentOpacity: number;
  textColor: string;
  accentColor: string;
  borderWidth: number;
  borderColor: string;
  borderOpacity: number;
  cornerRadius: number;
  alwaysOnTop: boolean;
  showTimestamps: boolean;
  maxMessages: number;
  shortcut: string;
  lockShortcut: string;
  opacityShortcut: string;
  ghostShortcut: string;
  locked: boolean;
  layout: ChatFeedLayout;
  ghostMode: boolean;
  keywords: string[];
  keywordFilterEnabled: boolean;
  mentionsOnly: boolean;
  fontPreset: ChatFeedFontPreset;
  messageStyle: ChatFeedMessageStyle;
  messageColor: string;
  messageOpacity: number;
  messageBorderColor: string;
  messageBorderOpacity: number;
  messageBorderWidth: number;
  messageCornerRadius: number;
  messageGap: number;
  messagePaddingX: number;
  messagePaddingY: number;
  highlightEvents: boolean;
  showAvatars: boolean;
  avatarDisplayMode: AvatarDisplayMode;
  avatarSize: number;
  avatarRadius: number;
  showPlatform: boolean;
  showChannel: boolean;
  showRoleTags: boolean;
  showBadges: boolean;
  timeFormat: ChatFeedTimeFormat;
  enterAnimation: ChatFeedEnterAnimation;
  animationDurationMs: number;
  backdropBlur: number;
  chromeOpacity: number;
}

export interface ChatFeedProfile {
  id: string;
  name: string;
  mode: ChatFeedMode;
  channels: string[];
  settings: ChatFeedPopupSettings;
}

export interface PinnedChatSettings {
  backgroundColor: string;
  backgroundOpacity: number;
  chatColor: string;
  chatOpacity: number;
  chatContentOpacity: number;
  textColor: string;
  accentColor: string;
  borderWidth: number;
  borderColor: string;
  borderOpacity: number;
  cornerRadius: number;
  fontSize: number;
  width: number;
  height: number;
  shortcut: string;
  lockShortcut: string;
  findShortcut: string;
  findUsesFeedShortcut: boolean;
  locked: boolean;
  seamless: boolean;
}

export type HighlightAnimationEffect =
  | 'none'
  | 'shimmer-sweep'
  | 'double-pop'
  | 'glow-flash'
  | 'border-pulse'
  | 'rainbow-edge';

export interface HighlightDesignConfig {
  effect: HighlightAnimationEffect;
  repeatCount: '1' | '2' | '3' | 'infinite';
  durationMs: number;
  delayMs: number;
  intensity: number;
  tintBubble: boolean;
  tintOpacity: number;
  badgeStyle: 'pill' | 'outline' | 'glow';
  badgeTextColor: string;
  accentBorderWidth: number;
  shimmerColor: string;
  shimmerAngle: number;
  glowColor: string;
  applyToSuperchat: boolean;
  applyToCheer: boolean;
  applyToMembership: boolean;
}

export interface AnimationDesignConfig {
  inAnimation: OverlayAnimationType;
  inDurationMs: number;
  inDelayMs?: number;
  inDistancePx: number;
  inEasing: AnimationEasingId;
  inCustomBezier?: string;
  inFillMode?: AnimationFillMode;
  inDirection?: AnimationDirectionMode;
  inIterationCount?: '1' | '2' | '3' | 'infinite';
  inTransformOrigin?: AnimationOriginPreset;
  outAnimation: OutAnimationType;
  outDurationMs: number;
  outDelayMs?: number;
  outDistancePx: number;
  outEasing: AnimationEasingId;
  outCustomBezier?: string;
  outTransformOrigin?: AnimationOriginPreset;
  staggerMs: number;
  highlightEffect: HighlightAnimationEffect;
  smoothExitCollapse: boolean;
  bubbleTextAnim?: ElementEntranceConfig;
  bubbleTextInnerAnim?: ElementEntranceConfig;
  bubbleUsernameAnim?: ElementEntranceConfig;
  bubbleUsernameInnerAnim?: ElementEntranceConfig;
  /** Full per-element animation matrix (bubble + text + username, in + out + continuous loops). */
  elements?: ElementAnimationsConfig;
  /** User-saved animation presets, persisted with the overlay design. */
  customPresets?: CustomAnimationPreset[];
}

export type ChatterRoleKey = 'broadcaster' | 'moderator' | 'vip' | 'subscriber' | 'viewer';

export interface RoleStyleRule {
  visible: boolean;
  showRoleTag: boolean;
  roleTagLabel: string;
  badgeDisplayMode: RoleBadgeDisplayMode;
  overrideNameColor: boolean;
  nameColor: string;
  nameColorEnd: string;
  nameGradientEnabled: boolean;
  nameGradientAngle: number;
  nameRainbow: boolean;
  nameRainbowSpeed: number;
  overrideBubbleBg: boolean;
  bubbleBgColor: string;
  bubbleBgColorEnd: string;
  bubbleFillMode: 'solid' | 'gradient';
  bubbleGradientAngle: number;
  bubbleBgOpacity: number;
  overrideBorder: boolean;
  borderColor: string;
  borderColorEnd: string;
  borderMode: BubblePaintMode;
  borderAnimated: boolean;
  borderAnimationSpeed: number;
  borderWidth: number;
  overrideTextColor: boolean;
  textColor: string;
  scale: number;
}

export type RoleStylesConfig = Record<ChatterRoleKey, RoleStyleRule>;

export type CustomRulePlatform = 'any' | Platform;

/**
 * A reusable per-chatter style override. It uses the same visual controls as a
 * role rule and is matched by username (optionally limited to one platform).
 * Any number of these rules can be kept; the first matching rule wins.
 */
export interface CustomChatterRule extends RoleStyleRule {
  id: string;
  enabled: boolean;
  userName: string;
  platform: CustomRulePlatform;
}

export type VectorTarget = 'message' | 'overlay';
export type VectorAnchor = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center-left' | 'center-right';
export type VectorCondition = 'all' | 'youtube' | 'twitch' | 'highlight';

export type VectorInAnimationType = 'none' | 'fade' | 'pop' | 'scale-bounce' | 'slide-drop' | 'spin-in';
export type VectorLoopAnimationType =
  | 'none'
  | 'idle-float'
  | 'idle-breathe'
  | 'idle-sway'
  | 'loop-pulse'
  | 'loop-bounce'
  | 'loop-wiggle'
  | 'rotate-cw'
  | 'rotate-ccw'
  | 'rotate-pendulum';

export interface VectorLayerConfig {
  id: string;
  enabled: boolean;
  presetId: string;
  customSvg: string;
  target: VectorTarget;
  anchor: VectorAnchor;
  condition: VectorCondition;
  color: string;
  colorLoopEnabled: boolean;
  colorLoopSpeed: number;
  size: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  opacity: number;
  inAnimation: VectorInAnimationType;
  inDurationMs: number;
  inDelayMs: number;
  loopAnimation: VectorLoopAnimationType;
  loopDurationMs: number;
  loopEasing: 'linear' | 'ease-in-out' | 'smooth' | 'spring';
  loopAmplitude: number;
}

export interface BubbleDesignConfig {
  layoutMode: BubbleLayoutMode;
  align: 'left' | 'right';
  widthMode: 'full' | 'hug';
  fillMode: BubblePaintMode;
  bgColor: string;
  bgOpacity: number;
  gradientColorMid: string;
  gradientColorEnd: string;
  gradientAngle: number;
  fillAnimated: boolean;
  fillAnimationSpeed: number;
  backdropBlur: number;
  borderWidth: number;
  borderStyle: 'solid' | 'dashed' | 'double';
  borderMode: BubblePaintMode;
  borderColor: string;
  borderColor2: string;
  borderColor3: string;
  borderOpacity: number;
  borderAnimated: boolean;
  borderAnimationSpeed: number;
  radiusTopLeft: number;
  radiusTopRight: number;
  radiusBottomRight: number;
  radiusBottomLeft: number;
  paddingY: number;
  paddingX: number;
  gap: number;
  shadowEnabled: boolean;
  shadowBlur: number;
  shadowOpacity: number;
  shadowColor: string;
  shadowOffsetX: number;
  shadowOffsetY: number;
  maxWidthPct: number;
  accentStripeMode: AccentStripeMode;
  accentStripeWidth: number;
  accentStripeColor: string;
  accentStripeColor2: string;
  accentStripeAnimated: boolean;
  accentStripeAnimationSpeed: number;
  tailPosition: BubbleTailPosition;
  tailSize: number;
  headerBgColor: string;
  headerBgOpacity: number;
  headerRadius: number;
  metaBubbleEnabled: boolean;
  metaBubbleBgColor: string;
  metaBubbleBgOpacity: number;
  metaBubbleBorderColor: string;
  metaBubbleBorderOpacity: number;
  metaBubbleBorderWidth: number;
  metaBubbleRadius: number;
  metaBubbleRadiusTopLeft: number;
  metaBubbleRadiusTopRight: number;
  metaBubbleRadiusBottomRight: number;
  metaBubbleRadiusBottomLeft: number;
  metaBubbleLayer: MetaBubbleLayer;
  metaBubblePaddingX: number;
  metaBubblePaddingY: number;
  metaBubbleTextColor: string;
  metaBubbleShadowEnabled: boolean;
  metaBubbleShadowBlur: number;
  metaBubbleShadowOpacity: number;
  metaBubbleOffsetX: number;
  metaBubbleOffsetY: number;
  metaBubbleRotation: number;
  metaBubbleRotationOrigin: MetaRotationOrigin;
  metaShowColon: boolean;
  metaShowAtPrefix: boolean;
  metaGap: number;
  customSvgEnabled: boolean;
  customSvg: string;
  customSvgTint: string;
  customSvgOpacity: number;
  customSvgMode: CustomSvgMode;
  customSvgFit: CustomSvgFit;
  customSvgScale: number;
  customSvgRotation: number;
  customSvgOffsetX: number;
  customSvgOffsetY: number;
  metaSvgEnabled: boolean;
  metaSvg: string;
  metaSvgTint: string;
  metaSvgOpacity: number;
  metaSvgMode: CustomSvgMode;
  metaSvgFit: CustomSvgFit;
  metaSvgScale: number;
  metaSvgRotation: number;
}

export type OverlayTextTransform = 'none' | 'uppercase' | 'lowercase' | 'capitalize';
export type OverlayTextAlign = 'left' | 'center' | 'right';
export type OverlayBadgeShape = 'square' | 'rounded' | 'pill' | 'circle';

export interface TypographyDesignConfig {
  fontPreset: 'sans' | 'rounded' | 'mono' | 'serif' | 'pixel' | 'custom';
  customFontName: string;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  letterSpacing: number;
  textTransform: OverlayTextTransform;
  textAlign: OverlayTextAlign;
  textColor: string;
  textOutline: boolean;
  textOutlineWidth: number;
  textOutlineColor: string;
  textShadow: boolean;
  textShadowColor: string;
  textShadowBlur: number;
  textShadowOffsetX: number;
  textShadowOffsetY: number;
  textShadowOpacity: number;
  authorColorMode: 'user' | 'custom';
  authorCustomColor: string;
  authorBold: boolean;
  authorItalic: boolean;
  authorUnderline: boolean;
  authorScale: number;
  emoteScale: number;
}

export interface BadgeDesignConfig {
  badgeScale: number;
  badgeShape: OverlayBadgeShape;
  badgeTextColor: string;
  badgeBgColor: string;
  badgeBgOpacity: number;
  badgeGap: number;
  platformBadgeScale: number;
  platformBadgeTextColor: string;
  channelTagColor: string;
  channelTagBgColor: string;
  channelTagBgOpacity: number;
  timestampColor: string;
  timestampSize: number;
}

export interface OverlayFilterConfig {
  hideBots: boolean;
  botNames: string;
  hideCommands: boolean;
  enableThirdPartyEmotes: boolean;
}

export interface OverlayDesignConfig {
  themeId: OverlayThemeId;
  animation: OverlayAnimationType;
  animationMs: number;
  anim: AnimationDesignConfig;
  highlight: HighlightDesignConfig;
  roles: RoleStylesConfig;
  /** Per-username style overrides, applied after (and prioritized over) roles. */
  userRules: CustomChatterRule[];
  bubble: BubbleDesignConfig;
  typography: TypographyDesignConfig;
  badges: BadgeDesignConfig;
  vector: VectorLayerConfig;
  vectors: VectorLayerConfig[];
  filters: OverlayFilterConfig;
  superchatBgColor: string;
  cheerBgColor: string;
  membershipBgColor: string;
}

export interface OverlaySettings {
  direction: 'bottom' | 'top';
  maxMessages: number;
  fadeSeconds: number;
  showPlatformBadge: boolean;
  platformBadgeStyle: PlatformBadgeStyle;
  platformBadgeCustomYouTube: string;
  platformBadgeCustomTwitch: string;
  showChannelTag: boolean;
  showBadges: boolean;
  badgeDisplayMode: BadgeDisplayMode;
  showTimestamps: boolean;
  showAvatars: boolean;
  avatarDisplayMode: AvatarDisplayMode;
  avatarSize: number;
  avatarRadius: number;
  design: OverlayDesignConfig;
  customCss: string;
}

export interface AppSettings {
  autoDetectEnabled: boolean;
  pollIntervalSeconds: number;
  autoSelectOnLive: boolean;
  autoDeselectOnOffline: boolean;
  maxBufferMessages: number;
  hubTheme: HubThemeConfig;
  hubUi: HubUiMode;
  pinnedChat: PinnedChatSettings;
  chatFeedPopup: ChatFeedPopupSettings;
  chatFeedMode: ChatFeedMode;
  chatFeedProfiles: ChatFeedProfile[];
  overlay: OverlaySettings;
}

export interface HubSnapshot {
  channels: ChannelConfig[];
  settings: AppSettings;
  messages: ChatMessage[];
}

export type ServerWsEvent =
  | {
      type: 'snapshot';
      data: HubSnapshot;
      pinCss?: string;
      pinCssTransparent?: string;
      feedCss?: string;
      feedCssTransparent?: string;
      feedProfileCss?: Record<string, string>;
      feedProfileCssTransparent?: Record<string, string>;
    }
  | { type: 'channel_upsert'; channel: ChannelConfig }
  | { type: 'channel_remove'; channelId: string }
  | {
      type: 'settings_update';
      settings: AppSettings;
      css?: string;
      pinCss?: string;
      pinCssTransparent?: string;
      feedCss?: string;
      feedCssTransparent?: string;
      feedProfileCss?: Record<string, string>;
      feedProfileCssTransparent?: Record<string, string>;
    }
  | {
      type: 'pinned_preview';
      pinnedChat: PinnedChatSettings;
      pinCss: string;
      pinCssTransparent: string;
    }
  | {
      type: 'feed_preview';
      profileId?: string;
      chatFeedPopup: ChatFeedPopupSettings;
      feedCss: string;
      feedCssTransparent: string;
    }
  | { type: 'chat_message'; message: ChatMessage }
  | { type: 'chat_avatar'; channelId: string; authorId?: string; authorName?: string; avatarUrl: string }
  | {
      type: 'chat_delete';
      messageId?: string;
      channelId: string;
      authorId?: string;
      authorName?: string;
      clearAll?: boolean;
    }
  | { type: 'chat_clear' };
