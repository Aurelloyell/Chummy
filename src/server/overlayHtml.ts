import { OverlaySettings } from '../shared/types.js';
import { sanitizeCustomCss } from './security.js';

export interface OverlayQueryOptions {
  channelsFilter: string[] | null;
  mode: 'selected' | 'live' | 'all';
  direction?: 'bottom' | 'top';
  maxMessages?: number;
  fadeSeconds?: number;
  showPlatformBadge?: boolean;
  showChannelTag?: boolean;
  showBadges?: boolean;
  showTimestamps?: boolean;
  showAvatars?: boolean;
}

export function renderOverlayHtml(settings: OverlaySettings, query: OverlayQueryOptions): string {
  const direction = query.direction ?? settings.direction;
  const maxMessages = query.maxMessages ?? settings.maxMessages;
  const fadeSeconds = query.fadeSeconds ?? settings.fadeSeconds;
  const showPlatformBadge = query.showPlatformBadge ?? settings.showPlatformBadge;
  const showChannelTag = query.showChannelTag ?? settings.showChannelTag;
  const showBadges = query.showBadges ?? settings.showBadges;
  const showTimestamps = query.showTimestamps ?? settings.showTimestamps;
  const showAvatars = query.showAvatars ?? settings.showAvatars;

  const clientConfig = JSON.stringify({
    channelsFilter: query.channelsFilter,
    mode: query.mode,
    direction,
    maxMessages,
    fadeSeconds,
    showPlatformBadge,
    showChannelTag,
    showBadges,
    showTimestamps,
    showAvatars
  });

  const safeCustomCss = sanitizeCustomCss(settings.customCss || '');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Chummy OBS Chat Overlay</title>
<style>
:root {
  --chummy-font: 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif;
  --chummy-font-size: 15px;
  --chummy-line-height: 1.4;
  --chummy-msg-bg: rgba(14, 17, 22, 0.84);
  --chummy-msg-border: rgba(255, 255, 255, 0.12);
  --chummy-msg-radius: 8px;
  --chummy-msg-padding: 8px 12px;
  --chummy-msg-gap: 8px;
  --chummy-text-color: #f3f4f6;
  --chummy-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
}

*, *::before, *::after { box-sizing: border-box; }

html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  background: transparent;
  overflow: hidden;
  font-family: var(--chummy-font);
  color: var(--chummy-text-color);
  -webkit-font-smoothing: antialiased;
}

.chummy-overlay {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  padding: 12px;
  gap: var(--chummy-msg-gap);
  overflow: hidden;
}

.chummy-overlay[data-direction="bottom"] {
  justify-content: flex-end;
}

.chummy-overlay[data-direction="top"] {
  justify-content: flex-start;
}

.chummy-message {
  background: var(--chummy-msg-bg);
  border: 1px solid var(--chummy-msg-border);
  border-radius: var(--chummy-msg-radius);
  padding: var(--chummy-msg-padding);
  box-shadow: var(--chummy-shadow);
  font-size: var(--chummy-font-size);
  line-height: var(--chummy-line-height);
  word-break: break-word;
  animation: chummy-enter 160ms ease-out;
}

.chummy-message[data-event-type="superchat"],
.chummy-message[data-event-type="cheer"],
.chummy-message[data-event-type="membership"] {
  border-left: 3px solid var(--chummy-highlight-color, #f59e0b);
}

.chummy-meta {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  margin-right: 6px;
  vertical-align: middle;
}

.chummy-platform-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 1px 5px;
  border-radius: 4px;
  color: #ffffff;
}

.chummy-platform-badge[data-platform="youtube"] {
  background: #dc2626;
}

.chummy-platform-badge[data-platform="twitch"] {
  background: #7c3aed;
}

.chummy-channel-tag {
  font-size: 11px;
  font-weight: 600;
  color: #cbd5e1;
  background: rgba(255, 255, 255, 0.08);
  padding: 1px 6px;
  border-radius: 4px;
}

.chummy-avatar {
  width: 18px;
  height: 18px;
  border-radius: 999px;
  object-fit: cover;
  vertical-align: middle;
}

.chummy-badges {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.chummy-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 4px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.14);
  color: #f3f4f6;
  text-transform: uppercase;
}

.chummy-badge-img {
  width: 15px;
  height: 15px;
  vertical-align: middle;
}

.chummy-timestamp {
  font-family: 'IBM Plex Mono', Consolas, monospace;
  font-size: 11px;
  color: #94a3b8;
}

.chummy-author {
  font-weight: 700;
}

.chummy-highlight-amount {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 700;
  background: var(--chummy-highlight-color, #d97706);
  color: #ffffff;
}

.chummy-text {
  color: var(--chummy-text-color);
  vertical-align: middle;
}

.chummy-emote {
  height: 1.35em;
  width: auto;
  vertical-align: middle;
  margin: 0 2px;
}

@keyframes chummy-enter {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
<style id="chummy-server-custom-css">
${safeCustomCss}
</style>
</head>
<body>
  <div id="chummy-overlay" class="chummy-overlay" data-direction="${direction}" role="log" aria-live="polite"></div>
  <script>
  (function () {
    const CONFIG = ${clientConfig};
    const root = document.getElementById('chummy-overlay');
    const channelMap = new Map();
    const messageNodes = new Map();

    function shouldIncludeChannel(channel) {
      if (!channel) return true;
      if (!channel.enabled) return false;
      if (CONFIG.channelsFilter && CONFIG.channelsFilter.length > 0) {
        return CONFIG.channelsFilter.includes(channel.id) || CONFIG.channelsFilter.includes(channel.handleOrLogin);
      }
      if (CONFIG.mode === 'live') return Boolean(channel.liveState && channel.liveState.isLive);
      if (CONFIG.mode === 'all') return true;
      return Boolean(channel.selected);
    }

    function createMessageNode(msg) {
      const el = document.createElement('div');
      el.className = 'chummy-message';
      el.dataset.id = msg.id;
      el.dataset.platform = msg.platform;
      el.dataset.channel = msg.channelLabel;
      el.dataset.channelId = msg.channelId;
      el.dataset.eventType = msg.eventType || 'chat';
      if (msg.highlightColor) {
        el.style.setProperty('--chummy-highlight-color', msg.highlightColor);
      }

      const meta = document.createElement('span');
      meta.className = 'chummy-meta';

      if (CONFIG.showTimestamps) {
        const ts = document.createElement('span');
        ts.className = 'chummy-timestamp';
        const d = new Date(msg.timestamp || Date.now());
        ts.textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        meta.appendChild(ts);
      }

      if (CONFIG.showPlatformBadge) {
        const plat = document.createElement('span');
        plat.className = 'chummy-platform-badge';
        plat.dataset.platform = msg.platform;
        plat.textContent = msg.platform === 'youtube' ? 'YT' : 'TW';
        meta.appendChild(plat);
      }

      if (CONFIG.showChannelTag && msg.channelLabel) {
        const tag = document.createElement('span');
        tag.className = 'chummy-channel-tag';
        tag.textContent = msg.channelLabel;
        meta.appendChild(tag);
      }

      if (CONFIG.showAvatars && msg.authorAvatar) {
        const av = document.createElement('img');
        av.className = 'chummy-avatar';
        av.src = msg.authorAvatar;
        av.alt = '';
        meta.appendChild(av);
      }

      if (CONFIG.showBadges && Array.isArray(msg.badges) && msg.badges.length > 0) {
        const badgesWrap = document.createElement('span');
        badgesWrap.className = 'chummy-badges';
        for (const b of msg.badges) {
          if (b.iconUrl) {
            const img = document.createElement('img');
            img.className = 'chummy-badge-img';
            img.src = b.iconUrl;
            img.alt = b.label;
            img.title = b.label;
            badgesWrap.appendChild(img);
          } else {
            const span = document.createElement('span');
            span.className = 'chummy-badge';
            span.textContent = b.role === 'broadcaster' ? 'HOST' : b.role === 'moderator' ? 'MOD' : b.label;
            badgesWrap.appendChild(span);
          }
        }
        meta.appendChild(badgesWrap);
      }

      const author = document.createElement('span');
      author.className = 'chummy-author';
      author.style.color = msg.authorColor || '#f59e0b';
      author.textContent = msg.author + ':';
      meta.appendChild(author);

      if (msg.highlightAmount) {
        const amt = document.createElement('span');
        amt.className = 'chummy-highlight-amount';
        amt.textContent = msg.highlightAmount;
        meta.appendChild(amt);
      }

      el.appendChild(meta);

      const textSpan = document.createElement('span');
      textSpan.className = 'chummy-text';
      for (const seg of msg.segments || []) {
        if (seg.type === 'emote' && seg.url) {
          const img = document.createElement('img');
          img.className = 'chummy-emote';
          img.src = seg.url;
          img.alt = seg.name;
          textSpan.appendChild(img);
        } else {
          textSpan.appendChild(document.createTextNode(seg.text || ''));
        }
      }
      el.appendChild(textSpan);

      return el;
    }

    function appendMessage(msg) {
      if (messageNodes.has(msg.id)) return;
      const ch = channelMap.get(msg.channelId);
      if (ch && !shouldIncludeChannel(ch)) return;
      if (!ch && CONFIG.channelsFilter && CONFIG.channelsFilter.length > 0) {
        if (!CONFIG.channelsFilter.includes(msg.channelId)) return;
      }

      const node = createMessageNode(msg);
      messageNodes.set(msg.id, { node, channelId: msg.channelId, author: msg.author });

      if (CONFIG.direction === 'top') {
        root.prepend(node);
      } else {
        root.appendChild(node);
      }

      while (root.children.length > CONFIG.maxMessages) {
        const removeEl = CONFIG.direction === 'top' ? root.lastElementChild : root.firstElementChild;
        if (!removeEl) break;
        messageNodes.delete(removeEl.dataset.id);
        removeEl.remove();
      }

      if (CONFIG.fadeSeconds > 0) {
        setTimeout(() => {
          if (node.parentNode) {
            messageNodes.delete(msg.id);
            node.remove();
          }
        }, CONFIG.fadeSeconds * 1000);
      }
    }

    function applyDelete(evt) {
      if (evt.messageId && messageNodes.has(evt.messageId)) {
        const entry = messageNodes.get(evt.messageId);
        entry.node.remove();
        messageNodes.delete(evt.messageId);
        return;
      }
      for (const [id, entry] of messageNodes.entries()) {
        if (entry.channelId !== evt.channelId) continue;
        if (evt.clearAll || (evt.authorName && entry.author.toLowerCase() === evt.authorName.toLowerCase())) {
          entry.node.remove();
          messageNodes.delete(id);
        }
      }
    }

    function applySettings(overlaySettings) {
      const styleEl = document.getElementById('chummy-server-custom-css');
      if (styleEl && typeof overlaySettings.customCss === 'string') {
        styleEl.textContent = overlaySettings.customCss;
      }
    }

    function connect() {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(proto + '//' + location.host + '/ws');
      ws.onmessage = function (e) {
        try {
          const evt = JSON.parse(e.data);
          if (evt.type === 'snapshot') {
            channelMap.clear();
            for (const c of evt.data.channels || []) {
              channelMap.set(c.id, c);
            }
            root.innerHTML = '';
            messageNodes.clear();
            applySettings(evt.data.settings.overlay);
            const recent = (evt.data.messages || []).slice(-CONFIG.maxMessages);
            for (const m of recent) appendMessage(m);
          } else if (evt.type === 'channel_upsert') {
            channelMap.set(evt.channel.id, evt.channel);
          } else if (evt.type === 'channel_remove') {
            channelMap.delete(evt.channelId);
          } else if (evt.type === 'settings_update') {
            applySettings(evt.settings.overlay);
          } else if (evt.type === 'chat_message') {
            appendMessage(evt.message);
          } else if (evt.type === 'chat_delete') {
            applyDelete(evt);
          } else if (evt.type === 'chat_clear') {
            root.innerHTML = '';
            messageNodes.clear();
          }
        } catch (err) {
          console.error('Overlay WS parse error', err);
        }
      };
      ws.onclose = function () {
        setTimeout(connect, 2000);
      };
    }

    connect();
  })();
  </script>
</body>
</html>`;
}
