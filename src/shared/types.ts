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

export interface OverlaySettings {
  direction: 'bottom' | 'top';
  maxMessages: number;
  fadeSeconds: number;
  showPlatformBadge: boolean;
  showChannelTag: boolean;
  showBadges: boolean;
  showTimestamps: boolean;
  showAvatars: boolean;
  customCss: string;
}

export interface AppSettings {
  autoDetectEnabled: boolean;
  pollIntervalSeconds: number;
  autoSelectOnLive: boolean;
  autoDeselectOnOffline: boolean;
  maxBufferMessages: number;
  overlay: OverlaySettings;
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
  | { type: 'settings_update'; settings: AppSettings }
  | { type: 'chat_message'; message: ChatMessage }
  | { type: 'chat_delete'; messageId?: string; channelId: string; authorName?: string; clearAll?: boolean }
  | { type: 'chat_clear' };
