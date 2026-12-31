import { buildChatFeedCss } from '../shared/chatFeedTheme.js';
import {
  DEFAULT_CHAT_FEED_GHOST_SHORTCUT,
  DEFAULT_CHAT_FEED_LOCK_SHORTCUT,
  DEFAULT_CHAT_FEED_OPACITY_SHORTCUT,
  DEFAULT_CHAT_FEED_SHORTCUT,
  DEFAULT_PIN_FIND_SHORTCUT,
  normalizeShortcut
} from '../shared/shortcuts.js';
import { ChatFeedMode, ChatFeedPopupSettings } from '../shared/types.js';

export type { ChatFeedMode };

export interface ChatFeedRenderOptions {
  shell: 'browser' | 'tauri';
  mode?: ChatFeedMode;
  modeFromQuery?: boolean;
  channelsFromQuery?: boolean;
  profileId?: string;
  profileName?: string;
  channelsFilter?: string[];
  pinShortcut: string;
  pinLockShortcut: string;
  pinFindShortcut?: string;
  pinFindUsesFeedShortcut?: boolean;
}

function formatShortcutLabel(
  value: string,
  fallback: string = DEFAULT_CHAT_FEED_SHORTCUT
): string {
  return normalizeShortcut(value, fallback).split('+').join(' + ');
}

export function renderChatFeedHtml(
  popup: ChatFeedPopupSettings,
  options: ChatFeedRenderOptions
): string {
  const shell = options.shell;
  const tauri = shell === 'tauri';
  const mode = options.mode ?? 'selected';
  const feedShortcut = normalizeShortcut(popup.shortcut, DEFAULT_CHAT_FEED_SHORTCUT);
  const feedLockShortcut = normalizeShortcut(
    popup.lockShortcut,
    DEFAULT_CHAT_FEED_LOCK_SHORTCUT
  );
  const feedOpacityShortcut = normalizeShortcut(
    popup.opacityShortcut,
    DEFAULT_CHAT_FEED_OPACITY_SHORTCUT
  );
  const feedGhostShortcut = normalizeShortcut(
    popup.ghostShortcut,
    DEFAULT_CHAT_FEED_GHOST_SHORTCUT
  );
  const pinFindShortcut = normalizeShortcut(
    options.pinFindShortcut,
    options.pinFindUsesFeedShortcut
      ? feedShortcut
      : DEFAULT_PIN_FIND_SHORTCUT
  );
  const css = buildChatFeedCss(popup, { transparent: tauri, tauri });
  const profileId = typeof options.profileId === 'string' ? options.profileId.trim() : '';
  const profileName =
    typeof options.profileName === 'string' && options.profileName.trim()
      ? options.profileName.trim()
      : 'Default feed';
  const channelsFilter = Array.isArray(options.channelsFilter)
    ? options.channelsFilter
        .filter((entry): entry is string => typeof entry === 'string')
        .map((entry) => entry.trim())
        .filter(Boolean)
    : [];
  const config = JSON.stringify({
    popup,
    shell,
    mode,
    modeFromQuery: Boolean(options.modeFromQuery),
    channelsFromQuery: Boolean(options.channelsFromQuery),
    profileId,
    profileName,
    channelsFilter,
    pinShortcut: options.pinShortcut,
    pinLockShortcut: options.pinLockShortcut,
    pinFindShortcut,
    pinFindUsesFeedShortcut: Boolean(options.pinFindUsesFeedShortcut),
    feedShortcut,
    feedLockShortcut,
    feedOpacityShortcut,
    feedGhostShortcut
  }).replace(/</g, '\\u003c');
  const shortcutLabel = formatShortcutLabel(feedShortcut);
  const feedLockShortcutLabel = formatShortcutLabel(
    feedLockShortcut,
    DEFAULT_CHAT_FEED_LOCK_SHORTCUT
  );
  const locked = Boolean(popup.locked);
  const chrome = tauri
    ? `<div class="chummy-feed-chrome" id="chummy-feed-chrome">
  <span class="chummy-feed-drag" data-feed-drag="true" title="${locked ? 'Position locked' : 'Drag to move'}">CHUMMY FEED · ${locked ? 'LOCKED' : 'DRAG'}</span>
  <span class="chummy-feed-actions">
    <button type="button" data-feed-action="lock" aria-pressed="${locked ? 'true' : 'false'}" title="${locked ? 'Unlock' : 'Lock'} position and size (${feedLockShortcutLabel})" aria-label="${locked ? 'Unlock chat feed monitor' : 'Lock chat feed monitor'}">${locked ? 'LOCKED' : 'LOCK'}</button>
    <button type="button" data-feed-action="top" aria-pressed="${popup.alwaysOnTop ? 'true' : 'false'}" title="Always on top: ${popup.alwaysOnTop ? 'on' : 'off'}" aria-label="Always on top: ${popup.alwaysOnTop ? 'on' : 'off'}">TOP</button>
    <button type="button" data-feed-action="close" title="Close chat feed monitor (${shortcutLabel})" aria-label="Close chat feed monitor">×</button>
  </span>
</div>`
    : '';
  const bodyClass = `chummy-feed-page${tauri ? ' feed-tauri' : ' feed-browser'}${
    locked ? ' feed-locked' : ''
  }${popup.ghostMode ? ' feed-ghost' : ''}`;
  const rootClass = `chummy-feed${popup.layout === 'split' ? ' is-split' : ''}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Chummy Chat Feed Monitor</title>
<style id="chummy-feed-css">
${css}
</style>
</head>
<body class="${bodyClass}">
  ${chrome}
  <div id="chummy-feed" class="${rootClass}" role="log" aria-live="polite">
    <div class="feed-empty">Waiting for chat messages...</div>
  </div>
  <script>
  (function () {
    const CONFIG = ${config};
    const root = document.getElementById('chummy-feed');
    const channelMap = new Map();
    let messageBuffer = [];
    let stickToBottom = true;
    let renderQueued = false;
    let appliedTauriShortcuts = '';
    let appliedPopupSize = '';
    let appliedFeedLocked = null;
    let revealTimer = 0;
    let hasRendered = false;
    const seenMessageIds = new Set();

    function invokeTauri(command, args) {
      if (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function') {
        return window.__TAURI_INTERNALS__.invoke(command, args || {});
      }
      return Promise.reject(new Error('Tauri unavailable'));
    }

    function applyCss(feedCss, feedCssTransparent) {
      const css = CONFIG.shell === 'tauri' ? feedCssTransparent : feedCss;
      if (typeof css !== 'string') return;
      const styleEl = document.getElementById('chummy-feed-css');
      if (styleEl && styleEl.textContent !== css) styleEl.textContent = css;
    }

    function syncTauriShortcuts() {
      if (CONFIG.shell !== 'tauri' || CONFIG.profileId) return;
      const signature = [
        CONFIG.pinShortcut,
        CONFIG.pinLockShortcut,
        CONFIG.pinFindShortcut,
        CONFIG.feedShortcut,
        CONFIG.feedLockShortcut,
        CONFIG.feedOpacityShortcut,
        CONFIG.feedGhostShortcut
      ].join('|');
      if (signature === appliedTauriShortcuts) return;
      appliedTauriShortcuts = signature;
      invokeTauri('apply_shortcut', {
        shortcut: CONFIG.pinShortcut,
        lockShortcut: CONFIG.pinLockShortcut,
        findShortcut: CONFIG.pinFindShortcut,
        feedShortcut: CONFIG.feedShortcut,
        feedLockShortcut: CONFIG.feedLockShortcut,
        feedOpacityShortcut: CONFIG.feedOpacityShortcut,
        feedGhostShortcut: CONFIG.feedGhostShortcut
      }).catch(function () {});
    }

    function applyGhostState(on) {
      const next = Boolean(on);
      if (CONFIG.popup) CONFIG.popup.ghostMode = next;
      document.body.classList.toggle('feed-ghost', next);
    }

    function persistPopupPatch(patch) {
      if (CONFIG.profileId) {
        return fetch('/api/feed-profiles/' + encodeURIComponent(CONFIG.profileId), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ settings: patch })
        }).then(function (response) {
          if (!response.ok) throw new Error('Could not save feed profile settings');
        });
      }
      return fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatFeedPopup: patch })
      }).then(function (response) {
        if (!response.ok) throw new Error('Could not save chat feed settings');
      });
    }

    function syncTopButton(on) {
      const topButton = document.querySelector('[data-feed-action="top"]');
      if (!topButton) return;
      const title = on ? 'Always on top: on' : 'Always on top: off';
      topButton.classList.toggle('is-active', on);
      topButton.setAttribute('aria-pressed', String(on));
      topButton.title = title;
      topButton.setAttribute('aria-label', title);
    }

    function feedIsLocked() {
      return Boolean(
        document.body.classList.contains('feed-locked') ||
          (CONFIG.popup && CONFIG.popup.locked)
      );
    }

    function syncFeedLockUi() {
      const locked = Boolean(CONFIG.popup && CONFIG.popup.locked);
      const lockButton = document.querySelector('[data-feed-action="lock"]');
      if (lockButton) {
        const shortcutLabel = String(
          CONFIG.feedLockShortcut || '${DEFAULT_CHAT_FEED_LOCK_SHORTCUT}'
        )
          .split('+')
          .map(function (part) { return part.trim(); })
          .join(' + ');
        lockButton.classList.toggle('is-active', locked);
        lockButton.setAttribute('aria-pressed', String(locked));
        lockButton.textContent = locked ? 'LOCKED' : 'LOCK';
        lockButton.title =
          (locked ? 'Unlock' : 'Lock') + ' position and size (' + shortcutLabel + ')';
        lockButton.setAttribute(
          'aria-label',
          locked ? 'Unlock chat feed monitor' : 'Lock chat feed monitor'
        );
      }
      const drag = document.querySelector('[data-feed-drag="true"]');
      if (drag) {
        drag.title = locked ? 'Position locked' : 'Drag to move';
        drag.textContent = 'CHUMMY FEED · ' + (locked ? 'LOCKED' : 'DRAG');
      }
    }

    function applyFeedLockState(locked, forceTauriSync) {
      const next = Boolean(locked);
      if (CONFIG.popup) CONFIG.popup.locked = next;
      document.body.classList.toggle('feed-locked', next);
      syncFeedLockUi();
      if (CONFIG.shell === 'tauri' && (forceTauriSync || appliedFeedLocked !== next)) {
        appliedFeedLocked = next;
        invokeTauri('set_feed_locked', { locked: next }).catch(function () {});
      }
    }

    function persistFeedLock(next) {
      if (CONFIG.profileId) {
        return persistPopupPatch({ locked: next });
      }
      return fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatFeedPopup: { locked: next } })
      }).then(function (response) {
        if (!response.ok) throw new Error('Could not save chat feed lock state');
      });
    }

    function setFeedLockedPersist(nextLocked) {
      const previous = Boolean(CONFIG.popup && CONFIG.popup.locked);
      const next = Boolean(nextLocked);
      if (previous === next) return;
      applyFeedLockState(next, true);
      persistFeedLock(next).catch(function () {
        applyFeedLockState(previous, true);
      });
    }

    function toggleFeedLock() {
      setFeedLockedPersist(!Boolean(CONFIG.popup && CONFIG.popup.locked));
    }

    function toggleFeedGhost() {
      const previous = Boolean(CONFIG.popup && CONFIG.popup.ghostMode);
      const next = !previous;
      applyGhostState(next);
      persistPopupPatch({ ghostMode: next }).catch(function () {
        applyGhostState(previous);
      });
    }

    function cycleFeedOpacity() {
      const steps = [1, 0.75, 0.5, 0.25];
      const raw = CONFIG.popup ? Number(CONFIG.popup.contentOpacity) : 1;
      const current = typeof raw === 'number' && isFinite(raw) ? raw : 1;
      let next = steps[0];
      for (let index = 0; index < steps.length; index += 1) {
        if (steps[index] < current - 0.02) {
          next = steps[index];
          break;
        }
      }
      const previous = CONFIG.popup || {};
      CONFIG.popup = Object.assign({}, previous, {
        backgroundOpacity: next,
        contentOpacity: next
      });
      persistPopupPatch({ backgroundOpacity: next, contentOpacity: next }).catch(function () {
        CONFIG.popup = Object.assign({}, CONFIG.popup || {}, {
          backgroundOpacity: previous.backgroundOpacity,
          contentOpacity: previous.contentOpacity
        });
      });
    }

    function feedShortcutMatches(event, shortcut) {
      if (!shortcut) return false;
      const parts = String(shortcut)
        .split('+')
        .map(function (part) { return part.trim().toLowerCase(); });
      let eventKey = String(event.key || '').toLowerCase();
      if (eventKey === ' ') eventKey = 'space';
      if (eventKey === 'esc') eventKey = 'escape';
      return (
        eventKey === parts[parts.length - 1] &&
        event.ctrlKey === (parts.indexOf('ctrl') !== -1) &&
        event.altKey === (parts.indexOf('alt') !== -1) &&
        event.shiftKey === (parts.indexOf('shift') !== -1) &&
        event.metaKey === (parts.indexOf('meta') !== -1)
      );
    }

    function applyPopupSettings(next, feedCss, feedCssTransparent) {
      if (!next) return;
      const previous = CONFIG.popup || {};
      CONFIG.popup = next;
      if (next.shortcut) {
        CONFIG.feedShortcut = next.shortcut;
        if (CONFIG.pinFindUsesFeedShortcut) {
          CONFIG.pinFindShortcut = next.shortcut;
        }
      }
      if (next.lockShortcut) CONFIG.feedLockShortcut = next.lockShortcut;
      if (next.opacityShortcut) CONFIG.feedOpacityShortcut = next.opacityShortcut;
      if (next.ghostShortcut) CONFIG.feedGhostShortcut = next.ghostShortcut;
      applyCss(feedCss, feedCssTransparent);
      applyGhostState(Boolean(next.ghostMode));
      applyFeedLockState(Boolean(next.locked), false);
      if (
        CONFIG.shell === 'tauri' &&
        typeof previous.alwaysOnTop === 'boolean' &&
        Boolean(previous.alwaysOnTop) !== Boolean(next.alwaysOnTop)
      ) {
        invokeTauri('set_always_on_top', {
          alwaysOnTop: Boolean(next.alwaysOnTop)
        }).catch(function () {});
      }
      syncTopButton(Boolean(next.alwaysOnTop));
      if (
        CONFIG.shell === 'tauri' &&
        (Number(previous.width) !== Number(next.width) ||
          Number(previous.height) !== Number(next.height))
      ) {
        const sizeKey = String(next.width) + 'x' + String(next.height);
        if (sizeKey !== appliedPopupSize) {
          appliedPopupSize = sizeKey;
          invokeTauri('set_window_size', {
            width: Number(next.width),
            height: Number(next.height)
          }).catch(function () {});
        }
      }
      syncTauriShortcuts();
    }

    function applySnapshotShortcuts(settings) {
      if (!settings) return;
      if (settings.chatFeedPopup && settings.chatFeedPopup.shortcut) {
        CONFIG.feedShortcut = settings.chatFeedPopup.shortcut;
      }
      if (settings.chatFeedPopup && settings.chatFeedPopup.lockShortcut) {
        CONFIG.feedLockShortcut = settings.chatFeedPopup.lockShortcut;
      }
      if (settings.chatFeedPopup && settings.chatFeedPopup.opacityShortcut) {
        CONFIG.feedOpacityShortcut = settings.chatFeedPopup.opacityShortcut;
      }
      if (settings.chatFeedPopup && settings.chatFeedPopup.ghostShortcut) {
        CONFIG.feedGhostShortcut = settings.chatFeedPopup.ghostShortcut;
      }
      if (settings.pinnedChat) {
        if (settings.pinnedChat.shortcut) CONFIG.pinShortcut = settings.pinnedChat.shortcut;
        if (settings.pinnedChat.lockShortcut) {
          CONFIG.pinLockShortcut = settings.pinnedChat.lockShortcut;
        }
        if (typeof settings.pinnedChat.findUsesFeedShortcut === 'boolean') {
          CONFIG.pinFindUsesFeedShortcut = settings.pinnedChat.findUsesFeedShortcut;
        }
        if (CONFIG.pinFindUsesFeedShortcut) {
          CONFIG.pinFindShortcut = CONFIG.feedShortcut || '${DEFAULT_CHAT_FEED_SHORTCUT}';
        } else if (settings.pinnedChat.findShortcut) {
          CONFIG.pinFindShortcut = settings.pinnedChat.findShortcut;
        }
      }
    }

    function resolveProfile(settings) {
      if (!CONFIG.profileId || !settings) return null;
      const list = Array.isArray(settings.chatFeedProfiles) ? settings.chatFeedProfiles : [];
      for (const entry of list) {
        if (entry && entry.id === CONFIG.profileId) return entry;
      }
      return null;
    }

    function applyRemoteSettings(settings, payload) {
      if (!settings) return;
      applySnapshotShortcuts(settings);
      let popup = settings.chatFeedPopup;
      let css = payload && payload.feedCss;
      let cssTransparent = payload && payload.feedCssTransparent;
      if (CONFIG.profileId) {
        const profile = resolveProfile(settings);
        if (!profile) return;
        popup = profile.settings;
        if (!CONFIG.modeFromQuery) CONFIG.mode = profile.mode || 'selected';
        if (!CONFIG.channelsFromQuery) {
          CONFIG.channelsFilter = Array.isArray(profile.channels) ? profile.channels.slice() : [];
        }
        const map = payload && payload.feedProfileCss;
        const mapTransparent = payload && payload.feedProfileCssTransparent;
        if (map && typeof map[CONFIG.profileId] === 'string') css = map[CONFIG.profileId];
        if (mapTransparent && typeof mapTransparent[CONFIG.profileId] === 'string') {
          cssTransparent = mapTransparent[CONFIG.profileId];
        }
      }
      applyPopupSettings(popup, css, cssTransparent);
    }

    function roleTag(msg) {
      const badges = Array.isArray(msg.badges) ? msg.badges : [];
      if (badges.some(function (b) { return b.role === 'broadcaster'; })) return 'HOST';
      if (badges.some(function (b) { return b.role === 'moderator'; })) return 'MOD';
      if (badges.some(function (b) { return b.role === 'vip'; })) return 'VIP';
      if (badges.some(function (b) { return b.role === 'subscriber' || b.role === 'member'; })) return 'SUB';
      return '';
    }

    function feedTextValue(msg) {
      if (typeof msg.rawText === 'string' && msg.rawText.trim()) return msg.rawText;
      if (!Array.isArray(msg.segments)) return '';
      const parts = [];
      for (const segment of msg.segments) {
        if (segment && segment.type === 'text' && typeof segment.text === 'string') {
          parts.push(segment.text);
        }
      }
      return parts.join('');
    }

    function keywordTerms() {
      const raw = CONFIG.popup && Array.isArray(CONFIG.popup.keywords) ? CONFIG.popup.keywords : [];
      const terms = [];
      const seen = {};
      for (const entry of raw) {
        if (typeof entry !== 'string') continue;
        const term = entry.trim().replace(/^@+/, '');
        if (!term) continue;
        const key = term.toLowerCase();
        if (seen[key]) continue;
        seen[key] = true;
        terms.push(term);
      }
      return terms;
    }

    function matchFeedMessage(msg, terms) {
      const result = { matched: false, mention: false, authorMatch: false, terms: [] };
      if (!terms || terms.length === 0) return result;
      const author = String(msg.author || '').toLowerCase();
      const text = feedTextValue(msg).toLowerCase();
      for (const term of terms) {
        const needle = String(term).toLowerCase();
        if (!needle) continue;
        const authorMatch = author === needle;
        const mentionHit = authorMatch || text.indexOf('@' + needle) !== -1;
        const termHit = mentionHit || text.indexOf(needle) !== -1;
        if (authorMatch) result.authorMatch = true;
        if (mentionHit) result.mention = true;
        if (termHit) {
          result.matched = true;
          result.terms.push(term);
        }
      }
      return result;
    }

    function feedMessageVisible(msg, terms) {
      const mentionsOnly = Boolean(CONFIG.popup && CONFIG.popup.mentionsOnly);
      const filterEnabled = Boolean(CONFIG.popup && CONFIG.popup.keywordFilterEnabled);
      if (!terms || terms.length === 0) {
        if (!mentionsOnly) return true;
        return /(?:^|\s)@[a-z0-9_.-]{2,}/i.test(feedTextValue(msg));
      }
      const match = matchFeedMessage(msg, terms);
      if (mentionsOnly) return match.mention;
      if (filterEnabled) return match.matched;
      return true;
    }

    function channelMatchesFilter(msg, channel) {
      const filter = CONFIG.channelsFilter;
      if (!Array.isArray(filter) || filter.length === 0) return true;
      const handle = channel ? String(channel.handleOrLogin || '').toLowerCase() : '';
      for (const entry of filter) {
        if (entry === msg.channelId) return true;
        if (handle && String(entry).toLowerCase() === handle) return true;
      }
      return false;
    }

    function shouldIncludeMessage(msg) {
      if (!msg) return false;
      const isTest = String(msg.id || '').indexOf('test:') === 0;
      const channel = channelMap.get(msg.channelId);
      if (!isTest) {
        if (!channel) return false;
        if (!channel.enabled) return false;
        if (CONFIG.mode === 'live') {
          if (!(channel.liveState && channel.liveState.isLive)) return false;
        } else if (CONFIG.mode !== 'all') {
          if (!channel.selected) return false;
        }
      }
      if (!channelMatchesFilter(msg, channel)) return false;
      return feedMessageVisible(msg, keywordTerms());
    }

    function visibleMessages() {
      const maxMessages = Math.max(10, Math.min(300, Number(CONFIG.popup.maxMessages) || 80));
      const included = [];
      for (const msg of messageBuffer) {
        if (shouldIncludeMessage(msg)) included.push(msg);
      }
      return included.slice(-maxMessages);
    }

    function escapeRegExp(value) {
      return String(value).replace(/[.*+?$^{}()|[\\]\\\\]/g, '\\\\$&');
    }

    function buildHighlightPattern(terms) {
      const list = (terms || []).filter(Boolean);
      if (list.length === 0) return null;
      const sorted = list.slice().sort(function (a, b) { return b.length - a.length; });
      return new RegExp(sorted.map(escapeRegExp).join('|'), 'gi');
    }

    function appendHighlighted(target, text, pattern) {
      const value = String(text || '');
      if (!pattern) {
        target.appendChild(document.createTextNode(value));
        return;
      }
      pattern.lastIndex = 0;
      let lastIndex = 0;
      let match = pattern.exec(value);
      while (match) {
        if (match.index > lastIndex) {
          target.appendChild(document.createTextNode(value.slice(lastIndex, match.index)));
        }
        if (match[0]) {
          const mark = document.createElement('span');
          mark.className = 'feed-keyword';
          mark.textContent = match[0];
          target.appendChild(mark);
        }
        lastIndex = match.index + match[0].length;
        if (!match[0]) pattern.lastIndex += 1;
        match = pattern.exec(value);
      }
      if (lastIndex < value.length) {
        target.appendChild(document.createTextNode(value.slice(lastIndex)));
      }
    }

    function initialsFor(name) {
      const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
      if (parts.length === 0) return '?';
      if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
      return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
    }

    function formatFeedTime(timestamp) {
      const popup = CONFIG.popup || {};
      const date = new Date(timestamp || Date.now());
      if (popup.timeFormat === '24h') {
        return date.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        });
      }
      if (popup.timeFormat === '12h') {
        return date.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
      }
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    function createAvatarNode(msg) {
      const wrap = document.createElement('span');
      wrap.className = 'feed-avatar';
      wrap.setAttribute('aria-hidden', 'true');
      const popup = CONFIG.popup || {};
      function showInitials() {
        wrap.textContent = initialsFor(msg.author);
      }
      if (popup.avatarDisplayMode !== 'initials' && msg.authorAvatar) {
        const img = document.createElement('img');
        img.src = msg.authorAvatar;
        img.alt = '';
        img.loading = 'lazy';
        img.addEventListener('error', showInitials);
        wrap.appendChild(img);
      } else {
        showInitials();
      }
      return wrap;
    }

    function appendBadgeIcons(meta, msg, popup) {
      if (!popup.showBadges) return;
      const badges = Array.isArray(msg.badges) ? msg.badges : [];
      for (const badge of badges) {
        if (!badge || !badge.iconUrl) continue;
        const img = document.createElement('img');
        img.className = 'feed-badge';
        img.src = badge.iconUrl;
        img.alt = badge.label || 'Badge';
        img.title = badge.label || 'Badge';
        img.loading = 'lazy';
        img.addEventListener('error', function () {
          img.remove();
        });
        meta.appendChild(img);
      }
    }

    function createRow(msg, isNew, terms) {
      const popup = CONFIG.popup || {};
      const keywordList = terms || keywordTerms();
      const keywordMatch = matchFeedMessage(msg, keywordList);
      const highlightPattern = buildHighlightPattern(keywordList);
      const row = document.createElement('div');
      row.className =
        'feed-row' +
        (msg.eventType && msg.eventType !== 'chat' ? ' is-event' : '') +
        (isNew && popup.enterAnimation !== 'none' ? ' is-new' : '') +
        (keywordMatch.matched ? ' is-keyword' : '') +
        (keywordMatch.mention ? ' is-mention' : '');
      row.dataset.platform = msg.platform;
      row.dataset.event = msg.eventType || 'chat';
      if (msg.highlightColor) {
        row.style.setProperty('--feed-row-accent', msg.highlightColor);
      }
      if (popup.showAvatars) row.appendChild(createAvatarNode(msg));
      const body = document.createElement('div');
      body.className = 'feed-body';
      const meta = document.createElement('div');
      meta.className = 'feed-meta';
      if (popup.showTimestamps !== false) {
        const time = document.createElement('span');
        time.className = 'feed-time';
        time.textContent = formatFeedTime(msg.timestamp);
        meta.appendChild(time);
      }
      if (popup.showPlatform !== false) {
        const platform = document.createElement('span');
        platform.className = 'feed-platform';
        platform.dataset.platform = msg.platform;
        platform.textContent = msg.platform === 'youtube' ? 'YT' : 'TW';
        meta.appendChild(platform);
      }
      if (popup.showChannel !== false && msg.channelLabel) {
        const channel = document.createElement('span');
        channel.className = 'feed-channel';
        channel.textContent = msg.channelLabel;
        meta.appendChild(channel);
      }
      if (popup.showRoleTags !== false) {
        const role = roleTag(msg);
        if (role) {
          const tag = document.createElement('span');
          tag.className = 'feed-role';
          tag.textContent = role;
          meta.appendChild(tag);
        }
      }
      appendBadgeIcons(meta, msg, popup);
      const author = document.createElement('span');
      author.className = 'feed-author' + (keywordMatch.authorMatch ? ' is-keyword' : '');
      if (msg.authorColor) author.style.color = msg.authorColor;
      author.textContent = String(msg.author || '');
      meta.appendChild(author);
      if (msg.highlightAmount) {
        const amount = document.createElement('span');
        amount.className = 'feed-amount';
        amount.textContent = msg.highlightAmount;
        meta.appendChild(amount);
      }
      body.appendChild(meta);

      const text = document.createElement('span');
      text.className = 'feed-text';
      for (const segment of Array.isArray(msg.segments) ? msg.segments : []) {
        if (segment && segment.type === 'emote') {
          const img = document.createElement('img');
          img.className = 'feed-emote';
          img.src = segment.url;
          img.alt = segment.name || '';
          img.loading = 'lazy';
          text.appendChild(img);
        } else if (segment && segment.type === 'text') {
          appendHighlighted(text, String(segment.text || ''), highlightPattern);
        }
      }
      if (!text.childNodes.length && msg.rawText) {
        appendHighlighted(text, String(msg.rawText), highlightPattern);
      }
      body.appendChild(text);
      row.appendChild(body);
      return row;
    }

    function renderNow() {
      renderQueued = false;
      const popup = CONFIG.popup || {};
      const split = popup.layout === 'split';
      root.classList.toggle('is-split', split);
      const messages = visibleMessages();
      if (root.children.length === 0 || messages.length === 0 || stickToBottom) {
        stickToBottom = true;
      }
      root.textContent = '';
      const terms = keywordTerms();
      if (messages.length === 0) {
        if (split) {
          const splitNode = document.createElement('div');
          splitNode.className = 'feed-split';
          for (const lane of [
            { platform: 'youtube', label: 'YouTube' },
            { platform: 'twitch', label: 'Twitch' }
          ]) {
            const column = document.createElement('section');
            column.className = 'feed-column';
            column.dataset.platform = lane.platform;
            const head = document.createElement('div');
            head.className = 'feed-column-head';
            head.textContent = lane.label;
            column.appendChild(head);
            const list = document.createElement('div');
            list.className = 'feed-column-list';
            const empty = document.createElement('div');
            empty.className = 'feed-column-empty';
            empty.textContent = 'No messages yet';
            list.appendChild(empty);
            column.appendChild(list);
            splitNode.appendChild(column);
          }
          root.appendChild(splitNode);
        } else {
          const empty = document.createElement('div');
          empty.className = 'feed-empty';
          empty.textContent = 'Waiting for incoming chat messages from your selected channels.';
          root.appendChild(empty);
        }
        hasRendered = true;
        return;
      }
      if (split) {
        const splitNode = document.createElement('div');
        splitNode.className = 'feed-split';
        const lists = [];
        for (const lane of [
          { platform: 'youtube', label: 'YouTube' },
          { platform: 'twitch', label: 'Twitch' }
        ]) {
          const column = document.createElement('section');
          column.className = 'feed-column';
          column.dataset.platform = lane.platform;
          const head = document.createElement('div');
          head.className = 'feed-column-head';
          head.textContent = lane.label;
          column.appendChild(head);
          const list = document.createElement('div');
          list.className = 'feed-column-list';
          list.dataset.platform = lane.platform;
          const laneMessages = messages.filter(function (msg) {
            return lane.platform === 'youtube'
              ? msg.platform === 'youtube'
              : msg.platform !== 'youtube';
          });
          if (laneMessages.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'feed-column-empty';
            empty.textContent = 'Waiting for messages';
            list.appendChild(empty);
          } else {
            for (const msg of laneMessages) {
              const isNew = hasRendered && !seenMessageIds.has(msg.id);
              seenMessageIds.add(msg.id);
              if (seenMessageIds.size > 4000) {
                const oldest = seenMessageIds.values().next().value;
                if (oldest !== undefined) seenMessageIds.delete(oldest);
              }
              list.appendChild(createRow(msg, isNew, terms));
            }
          }
          column.appendChild(list);
          splitNode.appendChild(column);
          lists.push(list);
        }
        hasRendered = true;
        root.appendChild(splitNode);
        if (stickToBottom) {
          for (const list of lists) list.scrollTop = list.scrollHeight;
        }
        return;
      }
      const fragment = document.createDocumentFragment();
      for (const msg of messages) {
        const isNew = hasRendered && !seenMessageIds.has(msg.id);
        seenMessageIds.add(msg.id);
        if (seenMessageIds.size > 4000) {
          const oldest = seenMessageIds.values().next().value;
          if (oldest !== undefined) seenMessageIds.delete(oldest);
        }
        fragment.appendChild(createRow(msg, isNew, terms));
      }
      hasRendered = true;
      root.appendChild(fragment);
      if (stickToBottom) root.scrollTop = root.scrollHeight;
    }

    function scheduleRender() {
      if (renderQueued) return;
      renderQueued = true;
      window.requestAnimationFrame(renderNow);
    }

    root.addEventListener(
      'scroll',
      function (event) {
        const target = event.target;
        if (
          target &&
          target.classList &&
          target.classList.contains('feed-column-list')
        ) {
          stickToBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 48;
        } else if (target === root) {
          stickToBottom = root.scrollHeight - root.scrollTop - root.clientHeight < 48;
        }
      },
      true
    );

    function applyAvatarUpdate(evt) {
      if (!evt || !evt.avatarUrl) return;
      let changed = false;
      for (const msg of messageBuffer) {
        if (evt.authorId) {
          if (msg.authorId !== evt.authorId) continue;
        } else {
          const sameChannel = msg.channelId === evt.channelId;
          const sameAuthor =
            Boolean(evt.authorName) &&
            String(msg.author || '').toLowerCase() === String(evt.authorName).toLowerCase();
          if (!sameChannel || !sameAuthor) continue;
        }
        msg.authorAvatar = evt.avatarUrl;
        changed = true;
      }
      if (changed && CONFIG.popup && CONFIG.popup.showAvatars) scheduleRender();
    }

    function applyDelete(evt) {
      if (!evt) return;
      messageBuffer = messageBuffer.filter(function (msg) {
        if (msg.channelId !== evt.channelId) return true;
        if (evt.clearAll) return false;
        if (evt.messageId && msg.id === evt.messageId) return false;
        if (evt.authorId && msg.authorId && msg.authorId === evt.authorId) return false;
        if (
          evt.authorName &&
          String(msg.author || '').toLowerCase() === String(evt.authorName).toLowerCase()
        ) {
          return false;
        }
        return true;
      });
      scheduleRender();
    }

    function closeFeedWindow() {
      if (CONFIG.shell === 'tauri') {
        invokeTauri('close_window').catch(function () {
          try { window.close(); } catch (err) {}
        });
        return;
      }
      try { window.close(); } catch (err) {}
    }

    window.chummyFeedReveal = function () {
      document.body.classList.add('chummy-feed-reveal');
      window.clearTimeout(revealTimer);
      revealTimer = window.setTimeout(function () {
        document.body.classList.remove('chummy-feed-reveal');
      }, 2200);
      stickToBottom = true;
      scheduleRender();
    };
    window.chummyFeedCycleOpacity = cycleFeedOpacity;
    window.chummyFeedToggleGhost = toggleFeedGhost;

    function initChrome() {
      if (CONFIG.shell === 'tauri') syncTauriShortcuts();
      const drag = document.querySelector('[data-feed-drag="true"]');
      if (drag) {
        drag.addEventListener('mousedown', function (event) {
          if (event.button !== 0 || feedIsLocked()) return;
          event.preventDefault();
          invokeTauri('start_dragging').catch(function () {});
        });
      }
      const closeButton = document.querySelector('[data-feed-action="close"]');
      if (closeButton) {
        closeButton.addEventListener('mousedown', function (event) {
          event.stopPropagation();
        });
        closeButton.addEventListener('click', function (event) {
          event.preventDefault();
          event.stopPropagation();
          closeFeedWindow();
        });
      }
      const lockButton = document.querySelector('[data-feed-action="lock"]');
      if (lockButton) {
        lockButton.addEventListener('mousedown', function (event) {
          event.stopPropagation();
        });
        lockButton.addEventListener('click', function (event) {
          event.preventDefault();
          event.stopPropagation();
          toggleFeedLock();
        });
      }
      const topButton = document.querySelector('[data-feed-action="top"]');
      if (topButton) {
        topButton.addEventListener('click', function () {
          if (feedIsLocked()) return;
          const next = !Boolean(CONFIG.popup && CONFIG.popup.alwaysOnTop);
          invokeTauri('set_always_on_top', { alwaysOnTop: next })
            .then(function (isOn) {
              const on = Boolean(isOn);
              CONFIG.popup = Object.assign({}, CONFIG.popup, { alwaysOnTop: on });
              syncTopButton(on);
              persistPopupPatch({ alwaysOnTop: on }).catch(function () {});
            })
            .catch(function () {});
        });
      }
      window.addEventListener('keydown', function (event) {
        if (event.defaultPrevented || event.repeat) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          closeFeedWindow();
          return;
        }
        if (feedShortcutMatches(event, CONFIG.feedOpacityShortcut)) {
          event.preventDefault();
          cycleFeedOpacity();
          return;
        }
        if (feedShortcutMatches(event, CONFIG.feedGhostShortcut)) {
          event.preventDefault();
          toggleFeedGhost();
          return;
        }
        if (feedShortcutMatches(event, CONFIG.feedLockShortcut)) {
          event.preventDefault();
          toggleFeedLock();
          return;
        }
      });
      applyGhostState(Boolean(CONFIG.popup && CONFIG.popup.ghostMode));
      applyFeedLockState(Boolean(CONFIG.popup && CONFIG.popup.locked), false);
    }

    function connect() {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(proto + '//' + location.host + '/ws');
      ws.onmessage = function (e) {
        try {
          const evt = JSON.parse(e.data);
          if (evt.type === 'snapshot') {
            channelMap.clear();
            for (const channel of evt.data.channels || []) {
              channelMap.set(channel.id, channel);
            }
            messageBuffer = Array.isArray(evt.data.messages) ? evt.data.messages.slice() : [];
            const settings = evt.data.settings || {};
            applyRemoteSettings(settings, {
              feedCss: evt.feedCss,
              feedCssTransparent: evt.feedCssTransparent,
              feedProfileCss: evt.feedProfileCss,
              feedProfileCssTransparent: evt.feedProfileCssTransparent
            });
            stickToBottom = true;
            scheduleRender();
          } else if (evt.type === 'channel_upsert') {
            channelMap.set(evt.channel.id, evt.channel);
            scheduleRender();
          } else if (evt.type === 'channel_remove') {
            channelMap.delete(evt.channelId);
            scheduleRender();
          } else if (evt.type === 'settings_update') {
            applyRemoteSettings(evt.settings || {}, {
              feedCss: evt.feedCss,
              feedCssTransparent: evt.feedCssTransparent,
              feedProfileCss: evt.feedProfileCss,
              feedProfileCssTransparent: evt.feedProfileCssTransparent
            });
            scheduleRender();
          } else if (evt.type === 'feed_preview') {
            if (String(evt.profileId || '') === String(CONFIG.profileId || '')) {
              applyPopupSettings(evt.chatFeedPopup, evt.feedCss, evt.feedCssTransparent);
              scheduleRender();
            }
          } else if (evt.type === 'chat_message') {
            if (messageBuffer.some(function (msg) { return msg.id === evt.message.id; })) return;
            messageBuffer.push(evt.message);
            if (messageBuffer.length > 1000) {
              messageBuffer = messageBuffer.slice(-1000);
            }
            scheduleRender();
          } else if (evt.type === 'chat_avatar') {
            applyAvatarUpdate(evt);
          } else if (evt.type === 'chat_delete') {
            applyDelete(evt);
          } else if (evt.type === 'chat_clear') {
            messageBuffer = [];
            scheduleRender();
          }
        } catch (err) {
          console.error('Chat feed WS parse error', err);
        }
      };
      ws.onclose = function () {
        setTimeout(connect, 2000);
      };
    }

    initChrome();
    connect();
    if (/[?&]reveal=1(?:&|$)/.test(location.search)) {
      window.chummyFeedReveal();
    }
  })();
  </script>
</body>
</html>`;
}
