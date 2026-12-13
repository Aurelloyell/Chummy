import React, { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { hexToRgba } from '../../shared/appearancePresets';
import { badgeRoleKey, resolveBadgeIcon } from '../../shared/badgeIcons';
import {
  ChannelConfig,
  ChatMessage,
  OverlaySettings,
  PinnedChatSettings
} from '../../shared/types';
import { ChatAvatar } from './ChatAvatar';

interface PinnedChatViewProps {
  container: HTMLElement | null;
  channels: ChannelConfig[];
  messages: ChatMessage[];
  overlay: OverlaySettings;
  pinnedChat: PinnedChatSettings;
  connected: boolean;
  onClose: () => void;
}

function badgeLabel(label: string, role: ChatMessage['badges'][number]['role']): string {
  if (role === 'broadcaster') return 'HOST';
  if (role === 'moderator') return 'MOD';
  return label;
}

export const PinnedChatView: React.FC<PinnedChatViewProps> = ({
  container,
  channels,
  messages,
  overlay,
  pinnedChat,
  connected,
  onClose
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

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [visibleMessages]);

  if (!container) return null;

  const showAuthorColon = overlay.design?.bubble?.metaShowColon !== false;
  const badgeMode = overlay.badgeDisplayMode ?? 'auto';
  const roleRules = overlay.design?.roles;

  return createPortal(
    <div
      className="pinned-chat"
      style={{
        background: hexToRgba(pinnedChat.backgroundColor, pinnedChat.backgroundOpacity),
        color: pinnedChat.textColor,
        fontSize: `${pinnedChat.fontSize}px`,
        '--pinned-accent': pinnedChat.accentColor
      } as React.CSSProperties}
    >
      <header className="pinned-chat-header">
        <span className="pinned-chat-title">
          <span className="pinned-chat-dot" aria-hidden="true" />
          Chummy Chat
        </span>
        <span className="pinned-chat-status">{connected ? 'Live' : 'Reconnecting'}</span>
        <button
          type="button"
          className="pinned-chat-close"
          onClick={onClose}
          title="Close pinned chat (Esc)"
          aria-label="Close pinned chat"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>        </button>
      </header>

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
          visibleMessages.map((msg) => (
            <div
              key={msg.id}
              className={`pinned-chat-row ${msg.eventType !== 'chat' ? 'is-event' : ''}`}
              style={
                {
                  '--row-accent': msg.highlightColor || msg.channelColor || pinnedChat.accentColor
                } as React.CSSProperties
              }
            >
              <ChatAvatar
                message={msg}
                displayMode={overlay.avatarDisplayMode}
                className="pinned-chat-avatar"
              />
              <div className="pinned-chat-content">
                <div className="pinned-chat-meta">
                  <span className={`pinned-chat-platform ${msg.platform}`}>
                    {msg.platform === 'youtube' ? 'YT' : 'TW'}
                  </span>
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
                    {msg.author}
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
          ))
        )}
      </div>
    </div>,
    container
  );
};
