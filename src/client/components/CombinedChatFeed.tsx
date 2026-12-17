import React, { useEffect, useMemo, useRef, useState } from 'react';
import { displayAuthorName } from '../../shared/authorFormat';
import { badgeRoleKey, resolveBadgeIcon } from '../../shared/badgeIcons';
import { formatShortcut } from '../../shared/shortcuts';
import {
  AvatarDisplayMode,
  BadgeDisplayMode,
  ChannelConfig,
  ChatMessage,
  OverlaySettings,
  Platform,
  PlatformBadgeStyle,
  RoleStylesConfig
} from '../../shared/types';
import { ChatAvatar } from './ChatAvatar';
import { PlatformBadge } from './PlatformBadge';
import { platformBadgeLogosFromSettings, PLATFORM_BADGE_TEXT } from '../../shared/platformBadges';

interface CombinedChatFeedProps {
  channels: ChannelConfig[];
  messages: ChatMessage[];
  overlay: OverlaySettings;
  connected: boolean;
  pinnedOpen: boolean;
  pinnedSupported: boolean;
  pinShortcut: string;
  pinNotice: string | null;
  onTogglePinnedChat: () => void;
  onClearMessages: () => Promise<void>;
  onSendTestMessage: (platform: Platform, eventType: ChatMessage['eventType']) => Promise<void>;
}

/**
 * Rendering cap for the hub feed. The message buffer can hold up to 1000
 * messages, but keeping 1000 live rows and badge images in the DOM is what
 * made the dashboard slow; older messages stay buffered and searchable.
 */
export const MAX_RENDERED_CHAT_ROWS = 150;

const TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit'
});

function badgeLabel(label: string, role: string): string {
  if (role === 'broadcaster') return 'HOST';
  if (role === 'moderator') return 'MOD';
  return label || 'Badge';
}

interface ChatRowProps {
  msg: ChatMessage;
  badgeMode: BadgeDisplayMode;
  roleRules: RoleStylesConfig | undefined;
  showAuthorColon: boolean;
  showAtPrefix: boolean;
  avatarDisplayMode: AvatarDisplayMode;
  platformBadgeStyle: PlatformBadgeStyle;
  customLogos: Partial<Record<Platform, string>>;
}

const ChatRow = React.memo<ChatRowProps>(function ChatRow({
  msg,
  badgeMode,
  roleRules,
  showAuthorColon,
  showAtPrefix,
  avatarDisplayMode,
  platformBadgeStyle,
  customLogos
}) {
  return (
    <div
      className={`chat-row ${msg.eventType !== 'chat' ? `is-highlight is-${msg.eventType}` : ''}`}
      data-event={msg.eventType}
      style={
        {
          '--row-accent': msg.highlightColor || msg.channelColor
        } as React.CSSProperties
      }
    >
      <ChatAvatar message={msg} displayMode={avatarDisplayMode} />
      <div className="chat-row-body">
        <div className="chat-row-meta">
          <span className="chat-time">{TIME_FORMATTER.format(msg.timestamp)}</span>
          <PlatformBadge
            platform={msg.platform}
            style={platformBadgeStyle}
            customLogos={customLogos}
            className={`platform-pill ${msg.platform}`}
          />
          <span className="chat-channel-tag">{msg.channelLabel}</span>
          {msg.badges.map((b, idx) => {
            const roleRule = roleRules ? roleRules[badgeRoleKey(b.role)] : undefined;
            const roleMode = roleRule?.badgeDisplayMode;
            const mode = roleMode && roleMode !== 'inherit' ? roleMode : badgeMode;
            const label = badgeLabel(b.label, b.role);

            if (mode !== 'text') {
              return (
                <img
                  key={`${msg.id}-b-${idx}`}
                  className="chat-badge-icon"
                  src={resolveBadgeIcon(b)}
                  alt={label}
                  title={label}
                  loading="lazy"
                />
              );
            }

            return (
              <span key={`${msg.id}-b-${idx}`} className="chat-badge-chip">
                {label}
              </span>
            );
          })}
          <span className="chat-author" style={{ color: msg.authorColor }}>
            {displayAuthorName(msg.author, msg.platform, showAtPrefix)}
            {showAuthorColon ? ':' : ''}
          </span>
          {msg.highlightAmount && (
            <span className="chat-highlight-pill">{msg.highlightAmount}</span>
          )}
        </div>
        <div className="chat-row-text">
          {msg.segments.map((seg, idx) =>
            seg.type === 'emote' ? (
              <img
                key={`${msg.id}-s-${idx}`}
                className="chat-emote"
                src={seg.url}
                alt={seg.name}
              />
            ) : (
              <React.Fragment key={`${msg.id}-s-${idx}`}>{seg.text}</React.Fragment>
            )
          )}
        </div>
      </div>
    </div>
  );
});

export const CombinedChatFeed: React.FC<CombinedChatFeedProps> = ({
  channels,
  messages,
  overlay,
  connected,
  pinnedOpen,
  pinnedSupported,
  pinShortcut,
  pinNotice,
  onTogglePinnedChat,
  onClearMessages,
  onSendTestMessage
}) => {
  const [channelFilter, setChannelFilter] = useState<string>('selected');
  const [platformFilter, setPlatformFilter] = useState<'all' | Platform>('all');
  const [search, setSearch] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const feedRef = useRef<HTMLDivElement | null>(null);

  const badgeMode = overlay.badgeDisplayMode ?? 'auto';
  const roleRules = overlay.design?.roles;
  const showAuthorColon = overlay.design?.bubble?.metaShowColon !== false;
  const showAtPrefix = overlay.design?.bubble?.metaShowAtPrefix !== false;
  const customLogos = useMemo(
    () => platformBadgeLogosFromSettings(overlay),
    [overlay.platformBadgeCustomYouTube, overlay.platformBadgeCustomTwitch]
  );

  const selectedChannelIds = useMemo(
    () => new Set(channels.filter((c) => c.enabled && c.selected).map((c) => c.id)),
    [channels]
  );

  const enabledChannelIds = useMemo(
    () => new Set(channels.filter((c) => c.enabled).map((c) => c.id)),
    [channels]
  );

  const filteredMessages = useMemo(() => {
    const query = search.trim().toLowerCase();
    return messages.filter((msg) => {
      if (msg.id.startsWith('test:')) {
        if (platformFilter !== 'all' && msg.platform !== platformFilter) return false;
      } else {
        if (!enabledChannelIds.has(msg.channelId)) return false;
        if (channelFilter === 'selected' && !selectedChannelIds.has(msg.channelId)) return false;
        if (
          channelFilter !== 'selected' &&
          channelFilter !== 'all' &&
          msg.channelId !== channelFilter
        ) {
          return false;
        }
        if (platformFilter !== 'all' && msg.platform !== platformFilter) return false;
      }

      if (query) {
        const hay = `${msg.author} ${msg.rawText} ${msg.channelLabel}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [messages, channelFilter, platformFilter, search, enabledChannelIds, selectedChannelIds]);

  const renderedMessages = useMemo(
    () =>
      filteredMessages.length > MAX_RENDERED_CHAT_ROWS
        ? filteredMessages.slice(-MAX_RENDERED_CHAT_ROWS)
        : filteredMessages,
    [filteredMessages]
  );

  useEffect(() => {
    if (autoScroll && feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [renderedMessages, autoScroll]);

  return (
    <div className="stage-body">
      <div className="chat-toolbar">
        <div className="chat-filters">
          <select
            aria-label="Filter by channel selection"
            className="select"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
          >
            <option value="selected">Selected channels</option>
            <option value="all">All enabled channels</option>
            {channels
              .filter((c) => c.enabled)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {PLATFORM_BADGE_TEXT[c.platform]}: {c.displayName}
                </option>
              ))}
          </select>

          <select
            aria-label="Filter by platform"
            className="select"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as 'all' | Platform)}
          >
            <option value="all">All platforms</option>
            <option value="youtube">YouTube only</option>
            <option value="twitch">Twitch only</option>
          </select>

          <input
            aria-label="Search chat messages"
            className="input chat-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter messages or author..."
          />
        </div>

        <div className="toggle-group">
          <button
            type="button"
            className={`btn pin-toggle-btn ${pinnedOpen ? 'is-active' : ''}`}
            aria-pressed={pinnedOpen}
            onClick={onTogglePinnedChat}
            title={`${pinnedOpen ? 'Unpin' : 'Pin'} combined chat (${formatShortcut(pinShortcut)})`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M14.5 3.5l6 6-2.4 1.1a4 4 0 0 0-1.9 1.6l-2.1 3.3 3 3-1.4 1.4-3-3-3.3 2.1a4 4 0 0 0-1.6 1.9L7.5 20.5l-6-6 1.1-2.4a4 4 0 0 1 1.6-1.9l3.3-2.1-3-3 1.4-1.4 3 3 2.1-3.3a4 4 0 0 1 1.9-1.6L14.5 3.5z" />
            </svg>
            {pinnedOpen ? 'Pinned' : 'Pin chat'}
            <kbd>{formatShortcut(pinShortcut)}</kbd>
          </button>
          <button
            type="button"
            className="btn"
            aria-pressed={autoScroll}
            onClick={() => setAutoScroll((v) => !v)}
          >
            {autoScroll ? 'Auto-scroll ON' : 'Paused'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => void onSendTestMessage('youtube', 'chat')}
          >
            Test YT
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => void onSendTestMessage('twitch', 'chat')}
          >
            Test Twitch
          </button>
          <button type="button" className="btn" onClick={() => void onClearMessages()}>
            Clear
          </button>
        </div>
      </div>

      {pinNotice && (
        <div className="pin-notice" role="status">
          {pinNotice}
          {!pinnedSupported && ' Document Picture-in-Picture is unavailable here, so a regular popout window is used.'}
        </div>
      )}

      <div className="chat-feed" ref={feedRef} role="log" aria-live="polite">
        {!connected ? (
          <div className="state-box">
            <h3>Reconnecting to chat hub</h3>
            <p>Waiting for the local WebSocket stream on this server.</p>
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="state-box">
            <h3>No messages in combined chat</h3>
            <p>
              {channels.length === 0
                ? 'Add a YouTube or Twitch channel on the left, or send a test message to verify your layout.'
                : selectedChannelIds.size === 0
                  ? 'Toggle "In Chat" on any channel (streaming or offline) or wait for auto-select when a channel goes live.'
                  : 'Waiting for incoming chat from your selected channels.'}
            </p>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void onSendTestMessage('youtube', 'superchat')}
              >
                Send Test Super Chat
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => void onSendTestMessage('twitch', 'cheer')}
              >
                Send Test Twitch Cheer
              </button>
            </div>
          </div>
        ) : (
          <>
            {filteredMessages.length > renderedMessages.length && (
              <div className="chat-history-note" role="note">
                Showing the latest {renderedMessages.length} of {filteredMessages.length} messages.
                Older messages stay buffered and searchable.
              </div>
            )}
            {renderedMessages.map((msg) => (
              <ChatRow
                key={msg.id}
                msg={msg}
                badgeMode={badgeMode}
                roleRules={roleRules}
                showAuthorColon={showAuthorColon}
                showAtPrefix={showAtPrefix}
                avatarDisplayMode={overlay.avatarDisplayMode}
                platformBadgeStyle={overlay.platformBadgeStyle}
                customLogos={customLogos}
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
};
