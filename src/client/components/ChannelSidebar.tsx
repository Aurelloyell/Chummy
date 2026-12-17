import React, { useState } from 'react';
import { PLATFORM_BADGE_COLOR, PLATFORM_BADGE_TEXT } from '../../shared/platformBadges';
import { ChannelConfig, Platform } from '../../shared/types';

const ChannelAvatar: React.FC<{ channel: ChannelConfig }> = ({ channel }) => {
  const [failed, setFailed] = useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [channel.avatarUrl]);

  if (channel.avatarUrl && !failed) {
    return (
      <img
        className="channel-avatar"
        src={channel.avatarUrl}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      className="channel-avatar-fallback"
      style={{ background: PLATFORM_BADGE_COLOR[channel.platform] }}
      aria-hidden="true"
    >
      {channel.displayName.slice(0, 1).toUpperCase()}
    </span>
  );
};

interface ChannelSidebarProps {
  channels: ChannelConfig[];
  loading: boolean;
  scanningAll: boolean;
  onAddChannel: (input: string, platformHint?: Platform) => Promise<void>;
  onToggleEnabled: (channel: ChannelConfig) => Promise<void>;
  onToggleSelected: (channel: ChannelConfig) => Promise<void>;
  onToggleOfflineConnect: (channel: ChannelConfig) => Promise<void>;
  onPinVideo: (channel: ChannelConfig, videoId: string | null) => Promise<void>;
  onCheckNow: (channelId: string) => Promise<void>;
  onRemove: (channelId: string) => Promise<void>;
  onSelectAllLive: () => Promise<void>;
  hiddenOnMobile: boolean;
}

const ChannelSidebarInner: React.FC<ChannelSidebarProps> = ({
  channels,
  loading,
  scanningAll,
  onAddChannel,
  onToggleEnabled,
  onToggleSelected,
  onToggleOfflineConnect,
  onPinVideo,
  onCheckNow,
  onRemove,
  onSelectAllLive,
  hiddenOnMobile
}) => {
  const [input, setInput] = useState('');
  const [platformHint, setPlatformHint] = useState<'auto' | Platform>('auto');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) {
      setErrorMsg('Enter a YouTube @handle, URL, or Twitch username.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onAddChannel(input.trim(), platformHint === 'auto' ? undefined : platformHint);
      setInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to add channel.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <aside
      className={`channel-rail ${hiddenOnMobile ? 'mobile-hidden' : ''}`}
      aria-label="Connected Channels"
    >
      <div className="rail-section-head">
        <div className="rail-title-row">
          <h2 className="rail-title">Channels</h2>
          <button
            type="button"
            className="btn"
            onClick={() => void onSelectAllLive()}
            disabled={channels.length === 0}
            title="Select all currently live channels"
          >
            Select Live
          </button>
        </div>
        <p className="rail-sub">
          Add unlimited YouTube and Twitch channels without sign-in.
        </p>

        <form className="add-channel-form" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="channel-input" style={{ position: 'absolute', left: '-9999px' }}>
            Channel handle or URL
          </label>
          <input
            id="channel-input"
            className="input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="@YT_handle, twitch_name, or YouTube URL"
            disabled={submitting}
          />
          <div className="add-channel-row">
            <select
              aria-label="Platform detection"
              className="select"
              value={platformHint}
              onChange={(e) => setPlatformHint(e.target.value as 'auto' | Platform)}
              disabled={submitting}
            >
              <option value="auto">Auto-detect</option>
              <option value="youtube">YouTube</option>
              <option value="twitch">Twitch</option>
            </select>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={submitting}
            >
              {submitting ? 'Adding...' : 'Add Channel'}
            </button>
          </div>
          {errorMsg && (
            <p className="form-error" role="alert">
              {errorMsg}
            </p>
          )}
        </form>
      </div>

      <div className="rail-toolbar">
        <span className="rail-toolbar-label">
          {channels.length} total, {channels.filter((c) => c.selected && c.enabled).length} in chat
        </span>
        {scanningAll && <span className="rail-toolbar-label">Scanning...</span>}
      </div>

      <div className="channel-list">
        {loading ? (
          <div className="state-box">
            <h3>Loading channels</h3>
            <p>Connecting to the local Chummy server.</p>
          </div>
        ) : channels.length === 0 ? (
          <div className="state-box">
            <h3>No channels added yet</h3>
            <p>
              Add a YouTube @handle, live URL, or Twitch username above to start auto-detecting streams.
            </p>
          </div>
        ) : (
          channels.map((ch) => {
            const status = ch.liveState.status;
            const statusLabel =
              status === 'live'
                ? ch.liveState.viewerCount !== null
                  ? `LIVE (${ch.liveState.viewerCount.toLocaleString()})`
                  : 'LIVE'
                : status === 'upcoming'
                  ? 'UPCOMING'
                  : status === 'checking'
                    ? 'CHECKING'
                    : status === 'error'
                      ? 'ERROR'
                      : 'OFFLINE';

            return (
              <article
                key={ch.id}
                className={`channel-card ${ch.selected && ch.enabled ? 'is-selected' : ''} ${!ch.enabled ? 'is-disabled' : ''}`}
              >
                <div className="channel-card-top">
                  <div className="channel-identity">
                    <ChannelAvatar channel={ch} />
                    <div className="channel-names">
                      <div className="channel-name-line">
                        <span className="channel-display-name" title={ch.displayName}>
                          {ch.displayName}
                        </span>
                        <span className={`platform-pill ${ch.platform}`}>
                          {PLATFORM_BADGE_TEXT[ch.platform]}
                        </span>
                      </div>
                      <div className="channel-handle" title={ch.handleOrLogin}>
                        {ch.handleOrLogin}
                      </div>
                    </div>
                  </div>
                  <span className={`live-badge ${status}`}>{statusLabel}</span>
                </div>

                {ch.liveState.streamTitle && (
                  <p className="channel-stream-title" title={ch.liveState.streamTitle}>
                    {ch.liveState.streamTitle}
                  </p>
                )}

                {ch.liveState.lastError && (
                  <p className="channel-error-text">{ch.liveState.lastError}</p>
                )}

                {ch.platform === 'youtube' && ch.liveState.activeStreams.length > 1 && (
                  <label className="channel-sub-row">
                    <span>Stream</span>
                    <select
                      className="select"
                      style={{ minHeight: '30px', padding: '4px 8px', maxWidth: '180px' }}
                      value={ch.pinnedVideoId ?? ''}
                      onChange={(e) =>
                        void onPinVideo(ch, e.target.value ? e.target.value : null)
                      }
                    >
                      <option value="">All active ({ch.liveState.activeStreams.length})</option>
                      {ch.liveState.activeStreams.map((s) => (
                        <option key={s.videoId} value={s.videoId}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="channel-controls">
                  <div className="toggle-group">
                    <button
                      type="button"
                      className="switch-btn is-enabled"
                      aria-pressed={ch.enabled}
                      onClick={() => void onToggleEnabled(ch)}
                      title="Toggle channel monitoring on or off"
                    >
                      {ch.enabled ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      className="switch-btn is-selected-btn"
                      aria-pressed={ch.selected}
                      disabled={!ch.enabled}
                      onClick={() => void onToggleSelected(ch)}
                      title="Select or deselect this channel in combined chat (works whether streaming or not)"
                    >
                      {ch.selected ? 'In Chat' : 'Select Chat'}
                    </button>
                  </div>

                  <div className="toggle-group">
                    <button
                      type="button"
                      className="icon-action-btn"
                      onClick={() => void onCheckNow(ch.id)}
                      disabled={!ch.enabled}
                    >
                      Check
                    </button>
                    <button
                      type="button"
                      className="icon-action-btn remove"
                      onClick={() => void onRemove(ch.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>

                <div className="channel-sub-row">
                  <label className="inline-check">
                    <input
                      type="checkbox"
                      checked={ch.connectWhenOffline}
                      onChange={() => void onToggleOfflineConnect(ch)}
                    />
                    <span>Connect offline chat</span>
                  </label>
                  <span>
                    {ch.liveState.chatConnected ? 'Chat linked' : 'Idle'}
                  </span>
                </div>
              </article>
            );
          })
        )}
      </div>
    </aside>
  );
};

export const ChannelSidebar = React.memo(ChannelSidebarInner);
