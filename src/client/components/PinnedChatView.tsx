import React, { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { hexToRgba, pinnedChatBackdrop } from '../../shared/appearancePresets';
import { displayAuthorName } from '../../shared/authorFormat';
import { badgeRoleKey, resolveBadgeIcon } from '../../shared/badgeIcons';
import {
  AvatarDisplayMode,
  BadgeDisplayMode,
  ChannelConfig,
  ChatMessage,
  OverlaySettings,
  PinnedChatSettings,
  Platform,
  PlatformBadgeStyle,
  RoleStylesConfig
} from '../../shared/types';
import { ChatAvatar } from './ChatAvatar';
import { PlatformBadge } from './PlatformBadge';
import { platformBadgeLogosFromSettings } from '../../shared/platformBadges';

interface PinnedChatViewProps {
  container: HTMLElement | null;
  channels: ChannelConfig[];
  messages: ChatMessage[];
  overlay: OverlaySettings;
  pinnedChat: PinnedChatSettings;
  connected: boolean;
}

export const MAX_RENDERED_PINNED_ROWS = 100;

function badgeLabel(label: string, role: ChatMessage['badges'][number]['role']): string {
  if (role === 'broadcaster') return 'HOST';
  if (role === 'moderator') return 'MOD';
  return label;
}

interface PinnedChatRowProps {
  msg: ChatMessage;
  badgeMode: BadgeDisplayMode;
  roleRules: RoleStylesConfig | undefined;
  showAuthorColon: boolean;
  showAtPrefix: boolean;
  avatarDisplayMode: AvatarDisplayMode;
  platformBadgeStyle: PlatformBadgeStyle;
  customLogos: Partial<Record<Platform, string>>;
  accentColor: string;
}

const PinnedChatRow = React.memo<PinnedChatRowProps>(function PinnedChatRow({
  msg,
  badgeMode,
  roleRules,
  showAuthorColon,
  showAtPrefix,
  avatarDisplayMode,
  platformBadgeStyle,
  customLogos,
  accentColor
}) {
  return (
    <div
      className={`pinned-chat-row ${msg.eventType !== 'chat' ? 'is-event' : ''}`}
      style={
        {
          '--row-accent': msg.highlightColor || msg.channelColor || accentColor
        } as React.CSSProperties
      }
    >
      <ChatAvatar
        message={msg}
        displayMode={avatarDisplayMode}
        className="pinned-chat-avatar"
      />
      <div className="pinned-chat-content">
        <div className="pinned-chat-meta">
          <PlatformBadge
            platform={msg.platform}
            style={platformBadgeStyle}
            customLogos={customLogos}
            className={`pinned-chat-platform ${msg.platform}`}
          />
          {msg.badges.map((badge, idx) => {
            const roleRule = roleRules ? roleRules[badgeRoleKey(badge.role)] : undefined;
            const roleMode = roleRule?.badgeDisplayMode;
            const mode = roleMode && roleMode !== 'inherit' ? roleMode : badgeMode;
            const label = badgeLabel(badge.label, badge.role);

            if (mode !== 'text') {
              return (
                <img
                  key={`${msg.id}-b-${idx}`}
                  className="pinned-chat-badge-icon"
                  src={resolveBadgeIcon(badge)}
                  alt={label}
                  title={label}
                  loading="lazy"
                />
              );
            }

            return (
              <span key={`${msg.id}-b-${idx}`} className="pinned-chat-badge-chip">
                {label}
              </span>
            );
          })}
          <span className="pinned-chat-author" style={{ color: msg.authorColor }}>
            {displayAuthorName(msg.author, msg.platform, showAtPrefix)}
            {showAuthorColon ? ':' : ''}
          </span>
        </div>
        <div className="pinned-chat-text">
          {msg.segments.map((seg, idx) =>
            seg.type === 'emote' ? (
              <img
                key={`${msg.id}-s-${idx}`}
                className="pinned-chat-emote"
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

const PinnedChatPortal: React.FC<PinnedChatViewProps & { container: HTMLElement }> = ({
  container,
  channels,
  messages,
  overlay,
  pinnedChat,
  connected
}) => {
  const feedRef = useRef<HTMLDivElement | null>(null);

  const selectedIds = useMemo(
    () => new Set(channels.filter((c) => c.enabled && c.selected).map((c) => c.id)),
    [channels]
  );

  const visibleMessages = useMemo(
    () =>
      messages.filter(
        (msg) => msg.id.startsWith('test:') || selectedIds.has(msg.channelId)
      ),
    [messages, selectedIds]
  );

  const renderedMessages = useMemo(
    () =>
      visibleMessages.length > MAX_RENDERED_PINNED_ROWS
        ? visibleMessages.slice(-MAX_RENDERED_PINNED_ROWS)
        : visibleMessages,
    [visibleMessages]
  );

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [renderedMessages]);

  useEffect(() => {
    container.style.backgroundImage = pinnedChatBackdrop(pinnedChat);
    container.style.backgroundColor = '#0b0f15';
    return () => {
      container.style.backgroundImage = '';
      container.style.backgroundColor = '';
    };
  }, [container, pinnedChat]);

  const showAuthorColon = overlay.design?.bubble?.metaShowColon !== false;
  const showAtPrefix = overlay.design?.bubble?.metaShowAtPrefix !== false;
  const badgeMode = overlay.badgeDisplayMode ?? 'auto';
  const roleRules = overlay.design?.roles;
  const customLogos = useMemo(
    () => platformBadgeLogosFromSettings(overlay),
    [overlay.platformBadgeCustomYouTube, overlay.platformBadgeCustomTwitch]
  );
  const seamless = pinnedChat.seamless;

  return createPortal(
    <div
      className={`pinned-chat ${seamless ? 'is-seamless' : ''}`}
      style={{
        background: hexToRgba(pinnedChat.backgroundColor, pinnedChat.backgroundOpacity),
        color: pinnedChat.textColor,
        fontSize: `${pinnedChat.fontSize}px`,
        '--pinned-accent': pinnedChat.accentColor
      } as React.CSSProperties}
    >
      <div
        className="pinned-chat-feed"
        ref={feedRef}
        role="log"
        aria-live="polite"
        style={{
          background: hexToRgba(pinnedChat.chatColor, pinnedChat.chatOpacity)
        }}
      >
        {visibleMessages.length === 0 ? (
          <div className="pinned-chat-empty">
            {connected
              ? 'Waiting for chat. Select channels in Chummy to see messages here.'
              : 'Reconnecting to the chat hub...'}
          </div>
        ) : (
          renderedMessages.map((msg) => (
            <PinnedChatRow
              key={msg.id}
              msg={msg}
              badgeMode={badgeMode}
              roleRules={roleRules}
              showAuthorColon={showAuthorColon}
              showAtPrefix={showAtPrefix}
              avatarDisplayMode={overlay.avatarDisplayMode}
              platformBadgeStyle={overlay.platformBadgeStyle}
              customLogos={customLogos}
              accentColor={pinnedChat.accentColor}
            />
          ))
        )}
      </div>
    </div>,
    container
  );
};

export const PinnedChatView: React.FC<PinnedChatViewProps> = (props) => {
  if (!props.container) return null;
  return <PinnedChatPortal {...props} container={props.container} />;
};
