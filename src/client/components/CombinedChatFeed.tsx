import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChannelConfig, ChatMessage, Platform } from '../../shared/types';

interface CombinedChatFeedProps {
  channels: ChannelConfig[];
  messages: ChatMessage[];
  connected: boolean;
  onClearMessages: () => Promise<void>;
  onSendTestMessage: (platform: Platform, eventType: ChatMessage['eventType']) => Promise<void>;
}

export const CombinedChatFeed: React.FC<CombinedChatFeedProps> = ({
  channels,
  messages,
  connected,
  onClearMessages,
  onSendTestMessage
}) => {
  const [channelFilter, setChannelFilter] = useState<string>('selected');
  const [platformFilter, setPlatformFilter] = useState<'all' | Platform>('all');
  const [search, setSearch] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const feedRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    if (autoScroll && feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [filteredMessages, autoScroll]);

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
                  {c.platform === 'youtube' ? 'YT' : 'TW'}: {c.displayName}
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
          filteredMessages.map((msg) => (
            <div
              key={msg.id}
              className={`chat-row ${msg.eventType !== 'chat' ? 'is-highlight' : ''}`}
            >
              <span className="chat-row-meta">
                <span className="chat-time">
                  {new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
                <span className={`platform-pill ${msg.platform}`}>
                  {msg.platform === 'youtube' ? 'YT' : 'TW'}
                </span>
                <span className="chat-channel-tag">{msg.channelLabel}</span>
                {msg.badges.map((b, idx) => (
                  <span key={`${msg.id}-b-${idx}`} className="chat-badge-chip">
                    {b.role === 'broadcaster' ? 'HOST' : b.role === 'moderator' ? 'MOD' : b.label}
                  </span>
                ))}
                <span className="chat-author" style={{ color: msg.authorColor }}>
                  {msg.author}:
                </span>
                {msg.highlightAmount && (
                  <span className="chat-highlight-pill">{msg.highlightAmount}</span>
                )}
              </span>
              <span>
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
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
