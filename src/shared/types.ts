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
  | 'vtuber-pastel';

export type PlatformBadgeStyle = 'text' | 'logo' | 'custom';
export type BadgeDisplayMode = 'auto' | 'text' | 'icon';
export type AvatarDisplayMode = 'image' | 'initials';
export type HubThemePreset = 'dark' | 'light' | 'midnight' | 'forest' | 'paper' | 'custom';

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

export interface PinnedChatSettings {
  backgroundColor: string;
  backgroundOpacity: number;
  chatColor: string;
  chatOpacity: number;
  textColor: string;
  accentColor: string;
  fontSize: number;
  width: number;
  height: number;
  shortcut: string;
  seamless: boolean;
}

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
  | 'bounce'
  | 'flip-x'
  | 'zoom-blur';

export type OutAnimationType =
  | 'none'
  | 'fade'
  | 'slide-up'
  | 'slide-down'
  | 'slide-left'
  | 'slide-right'
  | 'shrink'
  | 'blur-out'
  | 'flip-out';

export type AnimationEasingId = 'smooth' | 'spring' | 'snappy' | 'ease-in-out' | 'linear';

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
  inDistancePx: number;
  inEasing: AnimationEasingId;
  outAnimation: OutAnimationType;
  outDurationMs: number;
  outDistancePx: number;
  outEasing: AnimationEasingId;
  staggerMs: number;
  highlightEffect: HighlightAnimationEffect;
  smoothExitCollapse: boolean;
}

export type ChatterRoleKey = 'broadcaster' | 'moderator' | 'vip' | 'subscriber' | 'viewer';

export interface RoleStyleRule {
  visible: boolean;
  showRoleTag: boolean;
  roleTagLabel: string;
  badgeDisplayMode: 'inherit' | BadgeDisplayMode;
  overrideNameColor: boolean;
  nameColor: string;
  overrideBubbleBg: boolean;
  bubbleBgColor: string;
  bubbleBgOpacity: number;
  overrideBorder: boolean;
  borderColor: string;
  borderWidth: number;
  overrideTextColor: boolean;
  textColor: string;
  scale: number;
}

export type RoleStylesConfig = Record<ChatterRoleKey, RoleStyleRule>;

export type VectorTarget = 'message' | 'overlay';
export type VectorAnchor = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center-left' | 'center-right';
export type VectorCondition = 'all' | 'youtube' | 'twitch' | 'highlight';

export interface BubbleDesignConfig {
  layoutMode: BubbleLayoutMode;
  align: 'left' | 'right';
  widthMode: 'full' | 'hug';
  fillMode: 'solid' | 'gradient';
  bgColor: string;
  bgOpacity: number;
  gradientColorEnd: string;
  gradientAngle: number;
  backdropBlur: number;
  borderWidth: number;
  borderStyle: 'solid' | 'dashed' | 'double';
  borderColor: string;
  borderOpacity: number;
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
  accentStripeMode: 'none' | 'platform' | 'channel' | 'custom';
  accentStripeWidth: number;
  accentStripeColor: string;
  tailPosition: BubbleTailPosition;
  tailSize: number;
  headerBgColor: string;
  headerBgOpacity: number;
  headerRadius: number;
  // Username / author pill
  metaBubbleEnabled: boolean;
  metaBubbleBgColor: string;
  metaBubbleBgOpacity: number;
  metaBubbleBorderColor: string;
  metaBubbleBorderOpacity: number;
  metaBubbleBorderWidth: number;
  metaBubbleRadius: number;
  metaBubblePaddingX: number;
  metaBubblePaddingY: number;
  metaBubbleTextColor: string;
  metaBubbleShadowEnabled: boolean;
  metaBubbleShadowBlur: number;
  metaBubbleShadowOpacity: number;
  metaBubbleOffsetX: number;
  metaBubbleOffsetY: number;
  metaBubbleRotation: number;
  metaBubbleRotationOrigin: 'left' | 'center' | 'right';
  metaShowColon: boolean;
  metaShowAtPrefix: boolean;
  metaGap: number;
  // Custom SVG artwork
  customSvgEnabled: boolean;
  customSvg: string;
  customSvgTint: string;
  customSvgOpacity: number;
  customSvgMode: 'behind' | 'front';
  customSvgFit: 'contain' | 'cover' | 'stretch';
  customSvgScale: number;
  customSvgRotation: number;
  customSvgOffsetX: number;
  customSvgOffsetY: number;
  metaSvgEnabled: boolean;
  metaSvg: string;
  metaSvgTint: string;
  metaSvgOpacity: number;
  metaSvgMode: 'behind' | 'front';
  metaSvgFit: 'contain' | 'cover' | 'stretch';
  metaSvgScale: number;
  metaSvgRotation: number;
}

export interface VectorLayerConfig {
  enabled: boolean;
  presetId: string;
  customSvg: string;
  target: VectorTarget;
  anchor: VectorAnchor;
  condition: VectorCondition;
  color: string;
  size: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  opacity: number;
}

export interface TypographyDesignConfig {
  fontPreset: 'sans' | 'rounded' | 'mono' | 'serif' | 'pixel' | 'custom';
  customFontName: string;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  textColor: string;
  textOutline: boolean;
  textShadow: boolean;
  authorColorMode: 'user' | 'custom';
  authorCustomColor: string;
  authorBold: boolean;
  emoteScale: number;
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
  bubble: BubbleDesignConfig;
  typography: TypographyDesignConfig;
  vector: VectorLayerConfig;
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
  overlay: OverlaySettings;
  hubTheme: HubThemeConfig;
  pinnedChat: PinnedChatSettings;
}

export interface HubSnapshot {
  channels: ChannelConfig[];
  settings: AppSettings;
  messages: ChatMessage[];
}

export type ServerWsEvent =
  | { type: 'snapshot'; data: HubSnapshot }
  | { type: 'channel_upsert'; channel: ChannelConfig }
  | { type: 'channel_remove'; channelId: string }
  | { type: 'settings_update'; settings: AppSettings; css?: string }
  | { type: 'chat_message'; message: ChatMessage }
  | {
      type: 'chat_avatar';
      channelId: string;
      authorId?: string;
      authorName?: string;
      avatarUrl: string | null;
    }
  | { type: 'chat_delete'; messageId?: string; channelId: string; authorName?: string; clearAll?: boolean }
  | { type: 'chat_clear' };
