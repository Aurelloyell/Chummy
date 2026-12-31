import { DEFAULT_ROLE_STYLES } from '../shared/overlayPresets.js';
import { BADGE_ICON_DATA_URIS } from '../shared/badgeIcons.js';
import {
  PLATFORM_BADGE_NAME,
  PLATFORM_BADGE_TEXT,
  sanitizePlatformBadgeLogo,
  sanitizePlatformBadgeStyle
} from '../shared/platformBadges.js';
import { OverlaySettings, PinnedChatSettings, PlatformBadgeStyle } from '../shared/types.js';
import { slimAnimForOverlay } from '../shared/overlayWire.js';
import {
  DEFAULT_CHAT_FEED_LOCK_SHORTCUT,
  DEFAULT_CHAT_FEED_SHORTCUT,
  DEFAULT_PIN_FIND_SHORTCUT,
  DEFAULT_PIN_LOCK_SHORTCUT,
  normalizeShortcut,
  resolvePinFindShortcut
} from '../shared/shortcuts.js';
import { buildFullOverlayCss } from './configStore.js';
import { sanitizeCustomCss } from './security.js';

export interface OverlayQueryOptions {
  channelsFilter: string[] | null;
  mode: 'selected' | 'live' | 'all';
  direction?: 'bottom' | 'top';
  maxMessages?: number;
  fadeSeconds?: number;
  showPlatformBadge?: boolean;
  platformBadgeStyle?: PlatformBadgeStyle;
  showChannelTag?: boolean;
  showBadges?: boolean;
  showTimestamps?: boolean;
  showAvatars?: boolean;
}

export interface PinnedOverlayExtras {
  settings: PinnedChatSettings;
  css: string;
  shell: 'browser' | 'tauri';
  feedShortcut?: string;
  feedLockShortcut?: string;
}

export function renderOverlayHtml(
  settings: OverlaySettings,
  query: OverlayQueryOptions,
  extras?: { pinned?: PinnedOverlayExtras }
): string {
  const pinned = extras?.pinned;
  const direction = query.direction ?? settings.direction;
  const maxMessages = query.maxMessages ?? settings.maxMessages;
  const fadeSeconds = query.fadeSeconds ?? settings.fadeSeconds;
  const showPlatformBadge = query.showPlatformBadge ?? settings.showPlatformBadge;
  const platformBadgeStyle = sanitizePlatformBadgeStyle(
    query.platformBadgeStyle ?? settings.platformBadgeStyle
  );
  const showChannelTag = query.showChannelTag ?? settings.showChannelTag;
  const showBadges = query.showBadges ?? settings.showBadges;
  const showTimestamps = query.showTimestamps ?? settings.showTimestamps;
  const showAvatars = query.showAvatars ?? settings.showAvatars;

  const anim = settings.design?.anim;
  const roles = settings.design?.roles ?? DEFAULT_ROLE_STYLES;
  const clientConfig = JSON.stringify({
    channelsFilter: query.channelsFilter,
    mode: query.mode,
    direction,
    maxMessages,
    fadeSeconds,
    outAnimation: anim?.outAnimation ?? 'fade',
    outDurationMs: anim?.outDurationMs ?? 320,
    showPlatformBadge,
    platformBadgeStyle,
    platformBadgeCustom: {
      youtube: sanitizePlatformBadgeLogo(settings.platformBadgeCustomYouTube),
      twitch: sanitizePlatformBadgeLogo(settings.platformBadgeCustomTwitch)
    },
    platformBadgeText: PLATFORM_BADGE_TEXT,
    platformBadgeName: PLATFORM_BADGE_NAME,
    showChannelTag,
    showBadges,
    badgeDisplayMode: settings.badgeDisplayMode ?? 'auto',
    badgeIcons: BADGE_ICON_DATA_URIS,
    showAuthorColon: settings.design?.bubble?.metaShowColon !== false,
    showAtPrefix: settings.design?.bubble?.metaShowAtPrefix !== false,
    showTimestamps,
    showAvatars,
    avatarDisplayMode: settings.avatarDisplayMode ?? 'image',
    avatarSize: settings.avatarSize ?? 22,
    avatarRadius: settings.avatarRadius ?? 999,
    hideBots: settings.design?.filters?.hideBots ?? false,
    botNames: settings.design?.filters?.botNames ?? '',
    hideCommands: settings.design?.filters?.hideCommands ?? false,
    enableThirdPartyEmotes: settings.design?.filters?.enableThirdPartyEmotes ?? true,
    roles,
    userRules: settings.design?.userRules ?? [],
    vectorLayers: settings.design?.vectors ?? [],
    anim: slimAnimForOverlay(settings.design?.anim),
    hasQueryDirection: Boolean(query.direction),
    hasQueryMax: Boolean(query.maxMessages),
    hasQueryFade: query.fadeSeconds !== undefined,
    hasQueryPlatform: query.showPlatformBadge !== undefined,
    hasQueryBadgeStyle: query.platformBadgeStyle !== undefined,
    hasQueryChannel: query.showChannelTag !== undefined,
    hasQueryBadges: query.showBadges !== undefined,
    hasQueryTime: query.showTimestamps !== undefined,
    hasQueryAvatars: query.showAvatars !== undefined,
    pinMode: Boolean(pinned),
    pin: pinned?.settings ?? null,
    pinShell: pinned?.shell ?? null,
    pinShortcut: pinned ? normalizeShortcut(pinned.settings.shortcut) : null,
    pinLockShortcut: pinned
      ? normalizeShortcut(pinned.settings.lockShortcut, DEFAULT_PIN_LOCK_SHORTCUT)
      : null,
    pinFindShortcut: pinned
      ? resolvePinFindShortcut(pinned.settings, pinned.feedShortcut)
      : null,
    feedShortcut: pinned
      ? normalizeShortcut(pinned.feedShortcut, DEFAULT_CHAT_FEED_SHORTCUT)
      : null,
    feedLockShortcut: pinned
      ? normalizeShortcut(pinned.feedLockShortcut, DEFAULT_CHAT_FEED_LOCK_SHORTCUT)
      : null
  }).replace(/</g, '\\u003c');

  const compiledAndCustomCss = sanitizeCustomCss(buildFullOverlayCss(settings));
  const bodyClassName = pinned
    ? `chummy-pin-page${pinned.settings.seamless ? ' pin-seamless' : ''}${
        pinned.settings.locked ? ' pin-locked' : ''
      }${pinned.shell === 'tauri' ? ' pin-tauri' : ''}`
    : '';
  const pinCssTag = pinned
    ? `<style id="chummy-pin-css">\n${pinned.css}\n</style>`
    : '';
  const pinHandles = pinned
    ? `<div class="chummy-pin-handles" aria-hidden="true">
  <span class="chummy-pin-handle" data-pin-resize="NorthWest" title="Resize pinned chat"></span>
  <span class="chummy-pin-handle" data-pin-resize="NorthEast" title="Resize pinned chat"></span>
  <span class="chummy-pin-handle" data-pin-resize="SouthWest" title="Resize pinned chat"></span>
  <span class="chummy-pin-handle" data-pin-resize="SouthEast" title="Resize pinned chat"></span>
</div>`
    : '';
  const tauriChrome =
    pinned?.shell === 'tauri'
      ? `<div class="chummy-tauri-bar" id="chummy-tauri-bar">
  <span class="chummy-tauri-grip" data-pin-drag="true" title="${pinned.settings.locked ? 'Position locked' : 'Drag to move'}"></span>
  <span class="chummy-tauri-actions">
    <button type="button" data-pin-action="toggle-lock" aria-pressed="${pinned.settings.locked ? 'true' : 'false'}" title="Lock position and size (${normalizeShortcut(pinned.settings.lockShortcut, DEFAULT_PIN_LOCK_SHORTCUT).split('+').join(' + ')})" aria-label="${pinned.settings.locked ? 'Unlock pinned chat' : 'Lock pinned chat'}">${pinned.settings.locked ? 'LOCKED' : 'LOCK'}</button>
    <button type="button" data-pin-action="toggle-top" class="is-active" aria-pressed="true" title="Always on top: on" aria-label="Always on top: on">TOP</button>
    <button type="button" data-pin-action="close" title="Close pinned chat" aria-label="Close pinned chat">×</button>
  </span>
</div>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${pinned ? 'Chummy Pinned Chat' : 'Chummy OBS Chat Overlay'}</title>
<style>
:root {
  --chummy-font: 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif;
  --chummy-font-size: 15px;
  --chummy-line-height: 1.4;
  --chummy-msg-bg: rgba(14, 17, 22, 0.86);
  --chummy-msg-border: rgba(255, 255, 255, 0.14);
  --chummy-msg-radius: 8px;
  --chummy-msg-padding: 8px 12px;
  --chummy-msg-gap: 8px;
  --chummy-text-color: #f3f4f6;
  --chummy-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
  --chummy-emote-scale: 1.35em;
  --chummy-avatar-size: ${settings.avatarSize ?? 22}px;
  --chummy-avatar-radius: ${settings.avatarRadius ?? 999}px;
}

*, *::before, *::after { box-sizing: border-box; }

html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  color-scheme: dark;
  background: transparent;
  overflow: hidden;
  font-family: var(--chummy-font);
  color: var(--chummy-text-color);
  -webkit-font-smoothing: antialiased;
}

.chummy-overlay {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  padding: 16px;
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
  position: relative;
  background: var(--chummy-msg-bg);
  border: 1px solid var(--chummy-msg-border);
  border-radius: var(--chummy-msg-radius);
  padding: var(--chummy-msg-padding);
  box-shadow: var(--chummy-shadow);
  font-size: var(--chummy-font-size);
  line-height: var(--chummy-line-height);
  word-break: break-word;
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

.chummy-platform-badge[data-style="logo"] {
  padding: 2px 5px;
  line-height: 1;
}

.chummy-platform-badge[data-style="custom"] {
  padding: 0;
  background: transparent;
  line-height: 1;
}

.chummy-platform-badge[data-style="custom"] img {
  display: block;
  width: 15px;
  height: 15px;
  object-fit: contain;
}

.chummy-platform-logo {
  display: block;
  width: 13px;
  height: 13px;
  fill: currentColor;
}

.chummy-channel-tag {
  font-size: 11px;
  font-weight: 600;
  color: #cbd5e1;
  background: rgba(255, 255, 255, 0.12);
  padding: 1px 6px;
  border-radius: 4px;
}

.chummy-role-tag {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  padding: 1px 5px;
  border-radius: 4px;
}

.chummy-avatar {
  width: var(--chummy-avatar-size);
  height: var(--chummy-avatar-size);
  border-radius: var(--chummy-avatar-radius);
  object-fit: cover;
  vertical-align: middle;
  flex-shrink: 0;
}

.chummy-avatar-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: calc(var(--chummy-avatar-size) * 0.48);
  font-weight: 700;
  color: #0e1116;
  text-transform: uppercase;
  line-height: 1;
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
  margin-left: 4px;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 700;
  background: var(--chummy-highlight-color, #d97706);
  color: #ffffff;
}

.chummy-text {
  display: inline-block;
  color: var(--chummy-text-color);
  vertical-align: middle;
}

.chummy-text-inner,
.chummy-author-text {
  display: inline-block;
}

.chummy-emote {
  height: var(--chummy-emote-scale);
  width: auto;
  vertical-align: middle;
  margin: 0 2px;
}
</style>
<style id="chummy-server-custom-css">
${compiledAndCustomCss}
</style>
${pinCssTag}
</head>
<body${pinned ? ` class="${bodyClassName}"` : ''}>
  ${tauriChrome}
  ${pinHandles}
  <div id="chummy-overlay" class="chummy-overlay" data-direction="${direction}" role="log" aria-live="polite"></div>
  <div id="chummy-overlay-ornaments" class="chummy-overlay-ornaments" aria-hidden="true"></div>
  <script>
  (function () {
    const CONFIG = ${clientConfig};
    const root = document.getElementById('chummy-overlay');
    const ornamentsRoot = document.getElementById('chummy-overlay-ornaments');
    const channelMap = new Map();
    const messageBuffer = [];
    const messageNodes = new Map();
    let appliedStructureSignature = null;
    let appliedChannelSignature = '';
    let pinAutoScroll = true;
    let appliedPinLocked = null;
    let appliedPinShortcuts = '';
    let pinRevealTimer = 0;
    if (CONFIG.pinMode) {
      root.addEventListener('scroll', function () {
        pinAutoScroll = root.scrollHeight - root.scrollTop - root.clientHeight < 48;
      });
    }
    const PLATFORM_LOGOS = {
      youtube: '<svg class="chummy-platform-logo" viewBox="0 0 24 24" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4L15.8 12l-6.2 3.6Z"/></svg>',
      twitch: '<svg class="chummy-platform-logo" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.3 2 2 6.5V20h5v3h3l3-3h4.5L22 15.5V2H4.3Zm15.7 12.5-3.5 3.5H12l-3 3v-3H5V4h15v10.5ZM10 8h2v6h-2V8Zm5 0h2v6h-2V8Z"/></svg>'
    };

    function structureSignature() {
      return JSON.stringify({
        direction: CONFIG.direction,
        maxMessages: CONFIG.maxMessages,
        showPlatformBadge: CONFIG.showPlatformBadge,
        platformBadgeStyle: CONFIG.platformBadgeStyle,
        platformBadgeCustom: CONFIG.platformBadgeCustom,
        showChannelTag: CONFIG.showChannelTag,
        showBadges: CONFIG.showBadges,
        badgeDisplayMode: CONFIG.badgeDisplayMode,
        showAuthorColon: CONFIG.showAuthorColon,
        showAtPrefix: CONFIG.showAtPrefix,
        showTimestamps: CONFIG.showTimestamps,
        showAvatars: CONFIG.showAvatars,
        avatarDisplayMode: CONFIG.avatarDisplayMode,
        hideBots: CONFIG.hideBots,
        botNames: CONFIG.botNames,
        hideCommands: CONFIG.hideCommands,
        enableThirdPartyEmotes: CONFIG.enableThirdPartyEmotes,
        vectorLayers: (CONFIG.vectorLayers || []).map(function (v) {
          return [String(v.id || ''), Boolean(v.enabled), String(v.target || 'message')];
        }),
        roles: Object.keys(CONFIG.roles || {})
          .sort()
          .map(function (key) {
            const rule = CONFIG.roles[key] || {};
            return [
              key,
              Boolean(rule.visible),
              Boolean(rule.showRoleTag),
              String(rule.roleTagLabel || ''),
              String(rule.badgeDisplayMode || 'inherit')
            ];
          }),
        userRules: (Array.isArray(CONFIG.userRules) ? CONFIG.userRules : []).map(function (rule) {
          return [
            String(rule.id || ''),
            Boolean(rule.enabled),
            String(rule.userName || ''),
            String(rule.platform || 'any'),
            Boolean(rule.visible),
            Boolean(rule.showRoleTag),
            String(rule.roleTagLabel || ''),
            String(rule.badgeDisplayMode || 'inherit')
          ];
        })
      });
    }

    function channelFilterSignature() {
      return JSON.stringify(
        Array.from(channelMap.values())
          .map(function (c) {
            return [
              c.id,
              Boolean(c.enabled),
              Boolean(c.selected),
              Boolean(c.liveState && c.liveState.isLive),
              String(c.handleOrLogin || '')
            ];
          })
          .sort()
      );
    }

    function detectRoleFlags(msg) {
      const badges = Array.isArray(msg.badges) ? msg.badges : [];
      const isBroadcaster = badges.some(function (b) { return b.role === 'broadcaster'; });
      const isMod = badges.some(function (b) { return b.role === 'moderator'; });
      const isVip = badges.some(function (b) { return b.role === 'vip'; });
      const isSub = badges.some(function (b) { return b.role === 'subscriber' || b.role === 'member'; });
      let primaryRole = 'viewer';
      if (isBroadcaster) primaryRole = 'broadcaster';
      else if (isMod) primaryRole = 'moderator';
      else if (isVip) primaryRole = 'vip';
      else if (isSub) primaryRole = 'subscriber';
      return {
        primaryRole: primaryRole,
        isBroadcaster: isBroadcaster,
        isMod: isMod,
        isVip: isVip,
        isSub: isSub
      };
    }

    function normalizeChatterName(name) {
      return String(name || '').trim().replace(/^@+/, '').toLowerCase();
    }

    function findCustomUserRule(msg) {
      const rules = Array.isArray(CONFIG.userRules) ? CONFIG.userRules : [];
      if (rules.length === 0) return null;
      const author = normalizeChatterName(msg.author);
      const authorId = String(msg.authorId || '').toLowerCase();
      for (const rule of rules) {
        if (!rule || rule.enabled === false) continue;
        if (rule.platform && rule.platform !== 'any' && rule.platform !== msg.platform) continue;
        const target = normalizeChatterName(rule.userName);
        if (!target) continue;
        if (target === author || (authorId && target === authorId)) return rule;
      }
      return null;
    }

    function roleKeyForBadge(role) {
      if (role === 'member') return 'subscriber';
      if (role === 'staff' || role === 'other') return 'viewer';
      return role;
    }

    function shouldIncludeMessage(msg) {
      const isTest = String(msg.id || '').indexOf('test:') === 0;
      const ch = channelMap.get(msg.channelId);
      if (ch) {
        if (!isTest && !ch.enabled) return false;
        if (CONFIG.channelsFilter && CONFIG.channelsFilter.length > 0) {
          if (!CONFIG.channelsFilter.includes(ch.id) && !CONFIG.channelsFilter.includes(ch.handleOrLogin)) {
            return false;
          }
        } else if (!isTest) {
          if (CONFIG.mode === 'live') {
            if (!ch.liveState || !ch.liveState.isLive) return false;
          } else if (CONFIG.mode !== 'all') {
            if (!ch.selected) return false;
          }
        }
      } else if (!isTest && CONFIG.channelsFilter && CONFIG.channelsFilter.length > 0) {
        if (!CONFIG.channelsFilter.includes(msg.channelId)) return false;
      }

      const roleInfo = detectRoleFlags(msg);
      const roleRule = CONFIG.roles && CONFIG.roles[roleInfo.primaryRole];
      const customRule = findCustomUserRule(msg);
      const effectiveRule = customRule || roleRule;
      if (effectiveRule && effectiveRule.visible === false) {
        return false;
      }

      const raw = (msg.rawText || '').trim();
      if (CONFIG.hideCommands && raw.startsWith('!')) {
        return false;
      }

      if (CONFIG.hideBots) {
        const bots = String(CONFIG.botNames || '')
          .split(',')
          .map(function (s) { return s.trim().toLowerCase(); })
          .filter(Boolean);
        if (bots.includes(String(msg.author || '').toLowerCase())) {
          return false;
        }
      }

      return true;
    }

    function isNativeEmoteUrl(url) {
      return url.includes('jtvnw.net') || url.includes('ggpht.com');
    }

    function clearAllTimers() {
      for (const entry of messageNodes.values()) {
        if (entry.stayTimer) clearTimeout(entry.stayTimer);
        if (entry.exitTimer) clearTimeout(entry.exitTimer);
      }
    }

    function elementExitTracks() {
      const elements = CONFIG.anim && CONFIG.anim.elements;
      if (!elements || typeof elements !== 'object') return null;
      const tracks = [];
      for (const key of Object.keys(elements)) {
        const exitTrack = elements[key] && elements[key].exit;
        if (!exitTrack || exitTrack.enabled === false) continue;
        if (!exitTrack.animation || exitTrack.animation === 'none') continue;
        tracks.push(exitTrack);
      }
      return tracks;
    }

    function slimAnimForClient(anim) {
      if (!anim) return null;
      const out = {
        outAnimation: anim.outAnimation || 'fade',
        outDurationMs: Number(anim.outDurationMs) || 320,
        outDelayMs: Number(anim.outDelayMs) || 0
      };
      if (anim.elements && typeof anim.elements === 'object') {
        const elements = {};
        for (const key of Object.keys(anim.elements)) {
          const exit = anim.elements[key] && anim.elements[key].exit;
          if (!exit) continue;
          elements[key] = {
            exit: {
              enabled: exit.enabled !== false,
              animation: String(exit.animation || 'none'),
              durationMs: Number(exit.durationMs) || 0,
              delayMs: Number(exit.delayMs) || 0,
              playbackRate: Number(exit.playbackRate) || 1,
              vector: {
                durationMs: Number(exit.vector && exit.vector.durationMs) || 0,
                delayMs: Number(exit.vector && exit.vector.delayMs) || 0,
                speed: Number(exit.vector && exit.vector.speed) || 1
              }
            }
          };
        }
        out.elements = elements;
      }
      return out;
    }

    function hasAnyExitAnimation() {
      const tracks = elementExitTracks();
      if (tracks) return tracks.length > 0;
      return Boolean(CONFIG.outAnimation && CONFIG.outAnimation !== 'none');
    }

    function exitWaitMs() {
      let maxMs = 0;
      const tracks = elementExitTracks();
      if (tracks) {
        for (const track of tracks) {
          const rate = Math.max(0.1, Number(track.playbackRate) || 1);
          const isVector = track.animation === 'vector-placement';
          const speed = isVector ? Math.max(0.1, Number(track.vector && track.vector.speed) || 1) : 1;
          const delay = Number(isVector ? track.vector && track.vector.delayMs : track.delayMs) || 0;
          const rawDuration = Number(
            isVector
              ? (track.vector && track.vector.durationMs) || track.durationMs
              : track.durationMs
          ) || 0;
          maxMs = Math.max(maxMs, delay + rawDuration / rate / speed);
        }
        return Math.round(maxMs);
      }
      if (CONFIG.outAnimation && CONFIG.outAnimation !== 'none') {
        const anim = CONFIG.anim || {};
        const delay = Number(anim.outDelayMs) || 0;
        maxMs = Math.max(maxMs, delay + Math.max(80, Number(CONFIG.outDurationMs) || 320));
      }
      return Math.round(maxMs);
    }

    function triggerNodeExit(msgId, entry) {
      if (!entry || !entry.node || !entry.node.parentNode) return;
      if (entry.stayTimer) {
        clearTimeout(entry.stayTimer);
        entry.stayTimer = null;
      }
      if (entry.exiting) return;
      entry.exiting = true;

      if (!hasAnyExitAnimation()) {
        entry.node.remove();
        messageNodes.delete(msgId);
        return;
      }

      entry.node.classList.add('is-exiting');
      entry.node.dataset.exiting = 'true';
      const waitMs = Math.max(80, exitWaitMs());
      entry.exitTimer = setTimeout(function () {
        if (entry.node.parentNode) entry.node.remove();
        messageNodes.delete(msgId);
      }, waitMs + 30);
    }

    function scheduleExit(msgId, entry) {
      if (CONFIG.fadeSeconds <= 0) return;
      entry.stayTimer = setTimeout(function () {
        triggerNodeExit(msgId, entry);
      }, CONFIG.fadeSeconds * 1000);
    }

    function makeFallbackAvatar(author, color) {
      const span = document.createElement('span');
      span.className = 'chummy-avatar chummy-avatar-fallback';
      span.style.background = color || '#f59e0b';
      const clean = String(author || '?').replace(/^@/, '');
      span.textContent = (clean.slice(0, 1) || '?').toUpperCase();
      span.setAttribute('aria-hidden', 'true');
      return span;
    }

    function createAvatarNode(msg) {
      if (!CONFIG.showAvatars) return null;
      if (CONFIG.avatarDisplayMode === 'initials') {
        return makeFallbackAvatar(msg.author, msg.authorColor);
      }
      if (msg.authorAvatar) {
        const av = document.createElement('img');
        av.className = 'chummy-avatar';
        av.src = msg.authorAvatar;
        av.alt = '';
        av.setAttribute('aria-hidden', 'true');
        av.onerror = function () {
          if (av.parentNode) {
            av.replaceWith(makeFallbackAvatar(msg.author, msg.authorColor));
          }
        };
        return av;
      }
      return makeFallbackAvatar(msg.author, msg.authorColor);
    }

    function replaceAvatarInNode(node, msg) {
      if (!CONFIG.showAvatars) return;
      const current = node.querySelector('.chummy-avatar');
      const next = createAvatarNode(msg);
      if (!current || !next) return;
      if (current.tagName === 'IMG' && next.tagName === 'IMG' && current.src === next.src) return;
      if (
        current.tagName === 'SPAN' &&
        next.tagName === 'SPAN' &&
        current.textContent === next.textContent
      ) {
        return;
      }
      current.replaceWith(next);
    }

    function createPlatformBadge(platform) {
      const plat = document.createElement('span');
      plat.className = 'chummy-platform-badge';
      plat.dataset.platform = platform;
      const label = (CONFIG.platformBadgeName && CONFIG.platformBadgeName[platform]) || platform;
      const customLogo =
        CONFIG.platformBadgeStyle === 'custom' && CONFIG.platformBadgeCustom
          ? CONFIG.platformBadgeCustom[platform]
          : null;
      if (customLogo) {
        plat.dataset.style = 'custom';
        plat.title = label;
        const img = document.createElement('img');
        img.src = customLogo;
        img.alt = label;
        img.loading = 'lazy';
        plat.appendChild(img);
      } else if (CONFIG.platformBadgeStyle === 'logo') {
        plat.dataset.style = 'logo';
        plat.setAttribute('role', 'img');
        plat.setAttribute('aria-label', label);
        plat.title = label;
        plat.innerHTML = PLATFORM_LOGOS[platform] || PLATFORM_LOGOS.youtube;
      } else {
        plat.textContent =
          (CONFIG.platformBadgeText && CONFIG.platformBadgeText[platform]) ||
          String(platform).slice(0, 2).toUpperCase();
      }
      return plat;
    }

    function createVectorSpan(vector) {
      const span = document.createElement('span');
      span.className = 'chummy-vector';
      span.dataset.vectorId = String(vector.id || '');
      span.setAttribute('aria-hidden', 'true');
      return span;
    }

    function renderOrnaments() {
      if (!ornamentsRoot) return;
      ornamentsRoot.innerHTML = '';
      const layers = Array.isArray(CONFIG.vectorLayers) ? CONFIG.vectorLayers : [];
      for (const vector of layers) {
        if (!vector || !vector.enabled || vector.target !== 'overlay') continue;
        ornamentsRoot.appendChild(createVectorSpan(vector));
      }
    }

    function appendMessageVectors(el) {
      const layers = Array.isArray(CONFIG.vectorLayers) ? CONFIG.vectorLayers : [];
      for (const vector of layers) {
        if (!vector || !vector.enabled || vector.target === 'overlay') continue;
        el.appendChild(createVectorSpan(vector));
      }
    }

    function createMessageNode(msg, staggerIndex) {
      const roleInfo = detectRoleFlags(msg);
      const el = document.createElement('div');
      el.className = 'chummy-message';
      el.dataset.id = msg.id;
      el.dataset.platform = msg.platform;
      el.dataset.channel = msg.channelLabel;
      el.dataset.channelId = msg.channelId;
      el.dataset.eventType = msg.eventType || 'chat';
      el.dataset.role = roleInfo.primaryRole;
      el.dataset.author = normalizeChatterName(msg.author);
      if (msg.authorId) el.dataset.authorId = String(msg.authorId).toLowerCase();
      el.setAttribute('data-is-broadcaster', String(roleInfo.isBroadcaster));
      el.setAttribute('data-is-mod', String(roleInfo.isMod));
      el.setAttribute('data-is-vip', String(roleInfo.isVip));
      el.setAttribute('data-is-sub', String(roleInfo.isSub));
      el.style.setProperty('--chummy-stagger-index', String(Math.min(10, staggerIndex || 0)));
      if (msg.channelColor) {
        el.style.setProperty('--chummy-channel-color', msg.channelColor);
      }
      if (msg.highlightColor) {
        el.style.setProperty('--chummy-highlight-color', msg.highlightColor);
      }

      const fillLayer = document.createElement('span');
      fillLayer.className = 'chummy-fill-layer';
      fillLayer.setAttribute('aria-hidden', 'true');
      el.appendChild(fillLayer);

      const bubbleArt = document.createElement('span');
      bubbleArt.className = 'chummy-bubble-art';
      bubbleArt.setAttribute('aria-hidden', 'true');
      el.appendChild(bubbleArt);

      const accentStripe = document.createElement('span');
      accentStripe.className = 'chummy-accent-stripe';
      accentStripe.setAttribute('aria-hidden', 'true');
      el.appendChild(accentStripe);

      const borderRing = document.createElement('span');
      borderRing.className = 'chummy-border-ring';
      borderRing.setAttribute('aria-hidden', 'true');
      el.appendChild(borderRing);

      if (msg.eventType && msg.eventType !== 'chat') {
        const fx = document.createElement('span');
        fx.className = 'chummy-fx-layer';
        fx.setAttribute('aria-hidden', 'true');
        el.appendChild(fx);
      }

      const meta = document.createElement('span');
      meta.className = 'chummy-meta';

      const metaArt = document.createElement('span');
      metaArt.className = 'chummy-meta-art';
      metaArt.setAttribute('aria-hidden', 'true');
      meta.appendChild(metaArt);

      if (CONFIG.showTimestamps) {
        const ts = document.createElement('span');
        ts.className = 'chummy-timestamp';
        const d = new Date(msg.timestamp || Date.now());
        ts.textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        meta.appendChild(ts);
      }

      if (CONFIG.showPlatformBadge) {
        meta.appendChild(createPlatformBadge(msg.platform));
      }

      if (CONFIG.showChannelTag && msg.channelLabel) {
        const tag = document.createElement('span');
        tag.className = 'chummy-channel-tag';
        tag.textContent = msg.channelLabel;
        meta.appendChild(tag);
      }

      const roleRule = CONFIG.roles && CONFIG.roles[roleInfo.primaryRole];
      const customRule = findCustomUserRule(msg);
      const effectiveRule = customRule || roleRule;
      if (effectiveRule && effectiveRule.showRoleTag) {
        const rTag = document.createElement('span');
        rTag.className = 'chummy-role-tag';
        rTag.textContent =
          effectiveRule.roleTagLabel ||
          (roleRule && roleRule.roleTagLabel) ||
          roleInfo.primaryRole.toUpperCase();
        meta.appendChild(rTag);
      }

      const avatarNode = createAvatarNode(msg);
      if (avatarNode) {
        meta.appendChild(avatarNode);
      }

      if (CONFIG.showBadges && Array.isArray(msg.badges) && msg.badges.length > 0) {
        const badgesWrap = document.createElement('span');
        badgesWrap.className = 'chummy-badges';
        const badgeMode = CONFIG.badgeDisplayMode || 'auto';
        for (const b of msg.badges) {
          const roleRule = CONFIG.roles && CONFIG.roles[roleKeyForBadge(b.role)];
          const roleMode = roleRule && roleRule.badgeDisplayMode;
          const customMode = customRule && customRule.badgeDisplayMode;
          const mode =
            customMode && customMode !== 'inherit'
              ? customMode
              : roleMode && roleMode !== 'inherit'
                ? roleMode
                : badgeMode;
          const fallbackIcon = CONFIG.badgeIcons && (CONFIG.badgeIcons[b.role] || CONFIG.badgeIcons.other);
          const iconUrl = b.iconUrl || fallbackIcon;
          const useIcon = mode !== 'text' && Boolean(iconUrl);
          if (useIcon) {
            const img = document.createElement('img');
            img.className = 'chummy-badge-img';
            img.src = iconUrl;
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
      const rawAuthor = String(msg.author || '');
      const displayAuthor =
        msg.platform === 'youtube'
          ? (CONFIG.showAtPrefix ? '@' : '') + rawAuthor.replace(/^@+/, '')
          : rawAuthor;
      const authorText = document.createElement('span');
      authorText.className = 'chummy-author-text';
      authorText.textContent =
        displayAuthor + (CONFIG.showAuthorColon ? ':' : '');
      author.appendChild(authorText);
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
      const textInner = document.createElement('span');
      textInner.className = 'chummy-text-inner';
      for (const seg of msg.segments || []) {
        if (seg.type === 'emote' && seg.url && (CONFIG.enableThirdPartyEmotes || isNativeEmoteUrl(seg.url))) {
          const img = document.createElement('img');
          img.className = 'chummy-emote';
          img.src = seg.url;
          img.alt = seg.name;
          textInner.appendChild(img);
        } else {
          textInner.appendChild(document.createTextNode(seg.type === 'emote' ? seg.name : (seg.text || '')));
        }
      }
      textSpan.appendChild(textInner);
      el.appendChild(textSpan);
      appendMessageVectors(el);

      return el;
    }

    function renderBuffer() {
      clearAllTimers();
      root.dataset.direction = CONFIG.direction;
      root.innerHTML = '';
      messageNodes.clear();
      renderOrnaments();
      const filtered = messageBuffer.filter(shouldIncludeMessage).slice(-CONFIG.maxMessages);
      filtered.forEach(function (msg, idx) {
        const node = createMessageNode(msg, idx);
        const entry = {
          node,
          msg,
          channelId: msg.channelId,
          author: msg.author,
          stayTimer: null,
          exitTimer: null,
          exiting: false
        };
        messageNodes.set(msg.id, entry);
        if (CONFIG.direction === 'top') {
          root.prepend(node);
        } else {
          root.appendChild(node);
        }
        scheduleExit(msg.id, entry);
      });
      if (CONFIG.pinMode) {
        requestAnimationFrame(function () {
          if (pinAutoScroll) root.scrollTop = root.scrollHeight;
        });
      }
    }

    function appendMessage(msg) {
      if (!messageBuffer.some((m) => m.id === msg.id)) {
        messageBuffer.push(msg);
        if (messageBuffer.length > 300) messageBuffer.shift();
      }
      if (messageNodes.has(msg.id) || !shouldIncludeMessage(msg)) return;

      const node = createMessageNode(msg, 0);
      const entry = {
        node,
        msg,
        channelId: msg.channelId,
        author: msg.author,
        stayTimer: null,
        exitTimer: null,
        exiting: false
      };
      messageNodes.set(msg.id, entry);

      if (CONFIG.direction === 'top') {
        root.prepend(node);
      } else {
        root.appendChild(node);
      }

      while (root.children.length > CONFIG.maxMessages) {
        const removeEl = CONFIG.direction === 'top' ? root.lastElementChild : root.firstElementChild;
        if (!removeEl) break;
        const oldEntry = messageNodes.get(removeEl.dataset.id);
        if (oldEntry) {
          if (oldEntry.stayTimer) clearTimeout(oldEntry.stayTimer);
          if (oldEntry.exitTimer) clearTimeout(oldEntry.exitTimer);
          messageNodes.delete(removeEl.dataset.id);
        }
        removeEl.remove();
      }

      scheduleExit(msg.id, entry);
      if (CONFIG.pinMode) {
        requestAnimationFrame(function () {
          if (pinAutoScroll) root.scrollTop = root.scrollHeight;
        });
      }
    }

    function applyDelete(evt) {
      for (let i = messageBuffer.length - 1; i >= 0; i--) {
        const m = messageBuffer[i];
        if (m.channelId !== evt.channelId) continue;
        if (
          evt.clearAll ||
          (evt.messageId && m.id === evt.messageId) ||
          (evt.authorId && m.authorId && m.authorId === evt.authorId) ||
          (evt.authorName && m.author.toLowerCase() === evt.authorName.toLowerCase())
        ) {
          messageBuffer.splice(i, 1);
        }
      }
      for (const [id, entry] of messageNodes.entries()) {
        const nodeChannel = entry.channelId;
        const nodeAuthorId = entry.msg && entry.msg.authorId;
        const channelMatches = nodeChannel === evt.channelId;
        const messageMatches = Boolean(evt.messageId && id === evt.messageId);
        const authorMatches =
          channelMatches &&
          ((evt.authorId && nodeAuthorId && nodeAuthorId === evt.authorId) ||
            (evt.authorName &&
              entry.author.toLowerCase() === evt.authorName.toLowerCase()));
        if (!messageMatches && !(channelMatches && (evt.clearAll || authorMatches))) {
          continue;
        }
        if (entry.stayTimer) clearTimeout(entry.stayTimer);
        if (entry.exitTimer) clearTimeout(entry.exitTimer);
        entry.node.remove();
        messageNodes.delete(id);
      }
    }

    function matchesAvatarUpdate(msg, evt) {
      if (evt.authorId && msg.authorId) {
        return msg.authorId === evt.authorId;
      }
      if (evt.authorName && msg.channelId === evt.channelId) {
        return String(msg.author || '').toLowerCase() === String(evt.authorName).toLowerCase();
      }
      return false;
    }

    function applyAvatarUpdate(evt) {
      for (const msg of messageBuffer) {
        if (matchesAvatarUpdate(msg, evt)) {
          msg.authorAvatar = evt.avatarUrl;
        }
      }
      for (const entry of messageNodes.values()) {
        if (entry.msg && matchesAvatarUpdate(entry.msg, evt)) {
          entry.msg.authorAvatar = evt.avatarUrl;
          replaceAvatarInNode(entry.node, entry.msg);
        }
      }
    }

    function applyOverlayUpdate(overlaySettings, fullCssOverride, forceStructure) {
      if (overlaySettings) {
        if (!CONFIG.hasQueryDirection && overlaySettings.direction) CONFIG.direction = overlaySettings.direction;
        if (!CONFIG.hasQueryMax && overlaySettings.maxMessages) CONFIG.maxMessages = overlaySettings.maxMessages;
        if (!CONFIG.hasQueryFade && typeof overlaySettings.fadeSeconds === 'number') CONFIG.fadeSeconds = overlaySettings.fadeSeconds;
        if (!CONFIG.hasQueryPlatform && typeof overlaySettings.showPlatformBadge === 'boolean') CONFIG.showPlatformBadge = overlaySettings.showPlatformBadge;
        if (
          !CONFIG.hasQueryBadgeStyle &&
          (overlaySettings.platformBadgeStyle === 'logo' ||
            overlaySettings.platformBadgeStyle === 'custom' ||
            overlaySettings.platformBadgeStyle === 'text')
        ) {
          CONFIG.platformBadgeStyle = overlaySettings.platformBadgeStyle;
        }
        if (CONFIG.platformBadgeStyle === 'custom') {
          CONFIG.platformBadgeCustom = {
            youtube:
              typeof overlaySettings.platformBadgeCustomYouTube === 'string'
                ? overlaySettings.platformBadgeCustomYouTube
                : '',
            twitch:
              typeof overlaySettings.platformBadgeCustomTwitch === 'string'
                ? overlaySettings.platformBadgeCustomTwitch
                : ''
          };
        }
        if (!CONFIG.hasQueryChannel && typeof overlaySettings.showChannelTag === 'boolean') CONFIG.showChannelTag = overlaySettings.showChannelTag;
        if (!CONFIG.hasQueryBadges && typeof overlaySettings.showBadges === 'boolean') CONFIG.showBadges = overlaySettings.showBadges;
        if (
          overlaySettings.badgeDisplayMode === 'auto' ||
          overlaySettings.badgeDisplayMode === 'text' ||
          overlaySettings.badgeDisplayMode === 'icon'
        ) {
          CONFIG.badgeDisplayMode = overlaySettings.badgeDisplayMode;
        }
        if (!CONFIG.hasQueryTime && typeof overlaySettings.showTimestamps === 'boolean') CONFIG.showTimestamps = overlaySettings.showTimestamps;
        if (!CONFIG.hasQueryAvatars && typeof overlaySettings.showAvatars === 'boolean') CONFIG.showAvatars = overlaySettings.showAvatars;
        if (overlaySettings.avatarDisplayMode === 'image' || overlaySettings.avatarDisplayMode === 'initials') {
          CONFIG.avatarDisplayMode = overlaySettings.avatarDisplayMode;
        }
        if (typeof overlaySettings.avatarSize === 'number') {
          document.documentElement.style.setProperty('--chummy-avatar-size', overlaySettings.avatarSize + 'px');
        }
        if (typeof overlaySettings.avatarRadius === 'number') {
          document.documentElement.style.setProperty('--chummy-avatar-radius', overlaySettings.avatarRadius + 'px');
        }
        if (overlaySettings.design) {
          if (overlaySettings.design.anim) {
            CONFIG.anim = slimAnimForClient(overlaySettings.design.anim);
            CONFIG.outAnimation = CONFIG.anim.outAnimation || 'fade';
            CONFIG.outDurationMs = Number(CONFIG.anim.outDurationMs) || 320;
          }
          if (overlaySettings.design.roles) {
            CONFIG.roles = overlaySettings.design.roles;
          }
          if (Array.isArray(overlaySettings.design.userRules)) {
            CONFIG.userRules = overlaySettings.design.userRules;
          }
          if (Array.isArray(overlaySettings.design.vectors)) {
            CONFIG.vectorLayers = overlaySettings.design.vectors;
          }
          if (overlaySettings.design.bubble) {
            CONFIG.showAuthorColon =
              overlaySettings.design.bubble.metaShowColon !== false;
            CONFIG.showAtPrefix =
              overlaySettings.design.bubble.metaShowAtPrefix !== false;
          }
          if (overlaySettings.design.filters) {
            CONFIG.hideBots = Boolean(overlaySettings.design.filters.hideBots);
            CONFIG.botNames = overlaySettings.design.filters.botNames || '';
            CONFIG.hideCommands = Boolean(overlaySettings.design.filters.hideCommands);
            CONFIG.enableThirdPartyEmotes = overlaySettings.design.filters.enableThirdPartyEmotes !== false;
          }
        }
      }

      if (typeof fullCssOverride === 'string') {
        const styleEl = document.getElementById('chummy-server-custom-css');
        // Replacing identical style text restarts one-shot CSS animations, so
        // only write when the compiled CSS actually changed.
        if (styleEl && styleEl.textContent !== fullCssOverride) {
          styleEl.textContent = fullCssOverride;
        }
      }

      const nextSignature = structureSignature();
      if (forceStructure || appliedStructureSignature !== nextSignature) {
        appliedStructureSignature = nextSignature;
        appliedChannelSignature = channelFilterSignature();
        renderBuffer();
      }
    }

    function pinIsLocked() {
      return Boolean(
        document.body.classList.contains('pin-locked') ||
          (CONFIG.pin && CONFIG.pin.locked)
      );
    }

    function syncPinLockUi() {
      const locked = Boolean(CONFIG.pin && CONFIG.pin.locked);
      const lockButton = document.querySelector('[data-pin-action="toggle-lock"]');
      if (lockButton) {
        const shortcutLabel = String(CONFIG.pinLockShortcut || 'Ctrl+Alt+L')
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
          locked ? 'Unlock pinned chat' : 'Lock pinned chat'
        );
      }
      const grip = document.querySelector('[data-pin-drag="true"]');
      if (grip) grip.title = locked ? 'Position locked' : 'Drag to move';
    }

    function applyPinLockState(locked, forceTauriSync) {
      const next = Boolean(locked);
      if (CONFIG.pin) CONFIG.pin.locked = next;
      document.body.classList.toggle('pin-locked', next);
      syncPinLockUi();
      if (CONFIG.pinShell === 'tauri' && (forceTauriSync || appliedPinLocked !== next)) {
        appliedPinLocked = next;
        invokeTauri('set_pin_locked', { locked: next }).catch(function () {});
      }
    }

    function applyPinSettings(pinnedChat, pinCss, pinCssTransparent) {
      if (!CONFIG.pinMode) return;
      if (pinnedChat) {
        const previousPin = CONFIG.pin || {};
        const sizeChanged =
          CONFIG.pin &&
          (Number(previousPin.width) !== Number(pinnedChat.width) ||
            Number(previousPin.height) !== Number(pinnedChat.height));
        CONFIG.pin = pinnedChat;
        if (pinnedChat.shortcut) CONFIG.pinShortcut = pinnedChat.shortcut;
        if (pinnedChat.lockShortcut) CONFIG.pinLockShortcut = pinnedChat.lockShortcut;
        if (pinnedChat.findUsesFeedShortcut) {
          CONFIG.pinFindShortcut = CONFIG.feedShortcut || '${DEFAULT_CHAT_FEED_SHORTCUT}';
        } else {
          CONFIG.pinFindShortcut =
            pinnedChat.findShortcut || CONFIG.pinFindShortcut || '${DEFAULT_PIN_FIND_SHORTCUT}';
        }
        document.body.classList.toggle('pin-seamless', Boolean(pinnedChat.seamless));
        applyPinLockState(Boolean(pinnedChat.locked), false);
        const shortcutKey =
          String(CONFIG.pinShortcut || '') +
          '|' +
          String(CONFIG.pinLockShortcut || '') +
          '|' +
          String(CONFIG.pinFindShortcut || '') +
          '|' +
          String(CONFIG.feedShortcut || '') +
          '|' +
          String(CONFIG.feedLockShortcut || '');
        if (CONFIG.pinShell === 'tauri' && shortcutKey !== appliedPinShortcuts) {
          appliedPinShortcuts = shortcutKey;
          invokeTauri('apply_shortcut', {
            shortcut: CONFIG.pinShortcut,
            lockShortcut: CONFIG.pinLockShortcut,
            findShortcut: CONFIG.pinFindShortcut,
            feedShortcut: CONFIG.feedShortcut,
            feedLockShortcut: CONFIG.feedLockShortcut
          }).catch(function () {});
        }
        if (sizeChanged && CONFIG.pinShell === 'tauri') {
          invokeTauri('set_window_size', {
            width: Number(pinnedChat.width),
            height: Number(pinnedChat.height)
          }).catch(function () {});
        }
      }
      const css = CONFIG.pinShell === 'tauri' ? pinCssTransparent : pinCss;
      if (typeof css === 'string') {
        const styleEl = document.getElementById('chummy-pin-css');
        if (styleEl && styleEl.textContent !== css) styleEl.textContent = css;
      }
    }

    function setPinLockedPersist(nextLocked) {
      const previous = Boolean(CONFIG.pin && CONFIG.pin.locked);
      const next = Boolean(nextLocked);
      if (previous === next) return;
      applyPinLockState(next, true);
      fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinnedChat: { locked: next } })
      })
        .then(function (response) {
          if (!response.ok) throw new Error('Could not save pin lock state');
        })
        .catch(function () {
          applyPinLockState(previous, true);
        });
    }

    function togglePinLock() {
      setPinLockedPersist(!Boolean(CONFIG.pin && CONFIG.pin.locked));
    }

    function startBrowserPinResize(startEvent, direction) {
      const targetWindow =
        window.parent && window.parent !== window ? window.parent : window;
      const startX = startEvent.screenX;
      const startY = startEvent.screenY;
      let startWidth = 420;
      let startHeight = 520;
      try {
        startWidth = Number(targetWindow.outerWidth) || Number(window.outerWidth) || 420;
        startHeight = Number(targetWindow.outerHeight) || Number(window.outerHeight) || 520;
      } catch (err) {}
      function onMove(moveEvent) {
        if (pinIsLocked()) {
          cleanup();
          return;
        }
        const dx = moveEvent.screenX - startX;
        const dy = moveEvent.screenY - startY;
        let width = startWidth;
        let height = startHeight;
        if (direction.indexOf('East') !== -1) width = startWidth + dx;
        if (direction.indexOf('West') !== -1) width = startWidth - dx;
        if (direction.indexOf('South') !== -1) height = startHeight + dy;
        if (direction.indexOf('North') !== -1) height = startHeight - dy;
        try {
          targetWindow.resizeTo(
            Math.max(240, Math.round(width)),
            Math.max(240, Math.round(height))
          );
        } catch (err) {}
      }
      function cleanup() {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', cleanup);
      }
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', cleanup);
    }

    function pinShortcutMatches(event, shortcut) {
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

    window.chummyPinReveal = function () {
      document.body.classList.add('chummy-pin-reveal');
      window.clearTimeout(pinRevealTimer);
      pinRevealTimer = window.setTimeout(function () {
        document.body.classList.remove('chummy-pin-reveal');
      }, 2200);
      pinAutoScroll = true;
      if (root) root.scrollTop = root.scrollHeight;
      try { window.focus(); } catch (err) {}
    };

    function invokeTauri(command, args) {
      if (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function') {
        return window.__TAURI_INTERNALS__.invoke(command, args || {});
      }
      return Promise.reject(new Error('Tauri unavailable'));
    }

    function closePinnedWindow() {
      if (CONFIG.pinShell === 'tauri') {
        invokeTauri('close_window').catch(function () {
          try { window.close(); } catch (err) {}
        });
        return;
      }
      try {
        if (window.opener && window.opener !== window) {
          window.opener.postMessage({ type: 'chummy_pin_close' }, window.location.origin);
        }
      } catch (err) {}
      try {
        if (window.parent && window.parent !== window) {
          window.parent.close();
          return;
        }
      } catch (err) {}
      try { window.close(); } catch (err) {}
    }

    function initPinChrome() {
      if (!CONFIG.pinMode) return;
      syncPinLockUi();
      window.addEventListener('keydown', function (event) {
        if (event.defaultPrevented || event.repeat) return;
        if (event.key === 'Escape' || pinShortcutMatches(event, CONFIG.pinShortcut)) {
          event.preventDefault();
          closePinnedWindow();
          return;
        }
        if (pinShortcutMatches(event, CONFIG.pinLockShortcut)) {
          event.preventDefault();
          togglePinLock();
          return;
        }
        if (pinShortcutMatches(event, CONFIG.pinFindShortcut)) {
          event.preventDefault();
          window.chummyPinReveal();
        }
      });
      const bar = document.getElementById('chummy-tauri-bar');
      if (bar) {
        const grip = bar.querySelector('[data-pin-drag="true"]');
        if (grip) {
          grip.addEventListener('mousedown', function (event) {
            if (event.button !== 0 || pinIsLocked()) return;
            event.preventDefault();
            invokeTauri('start_dragging').catch(function () {});
          });
        }
        const closeButton = bar.querySelector('[data-pin-action="close"]');
        if (closeButton) {
          closeButton.addEventListener('mousedown', function (event) {
            event.stopPropagation();
          });
          closeButton.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            closePinnedWindow();
          });
        }
        const lockButton = bar.querySelector('[data-pin-action="toggle-lock"]');
        if (lockButton) {
          lockButton.addEventListener('click', function () {
            togglePinLock();
          });
        }
        const pinButton = bar.querySelector('[data-pin-action="toggle-top"]');
        if (pinButton) {
          pinButton.addEventListener('click', function () {
            invokeTauri('toggle_pin')
              .then(function (isOn) {
                const on = Boolean(isOn);
                pinButton.classList.toggle('is-active', on);
                pinButton.setAttribute('aria-pressed', String(on));
                pinButton.title = on ? 'Always on top: on' : 'Always on top: off';
                pinButton.setAttribute(
                  'aria-label',
                  on ? 'Always on top: on' : 'Always on top: off'
                );
              })
              .catch(function () {});
          });
        }
      }
      const handles = document.querySelectorAll('[data-pin-resize]');
      Array.prototype.forEach.call(handles, function (handle) {
        handle.addEventListener('mousedown', function (event) {
          if (event.button !== 0 || pinIsLocked()) return;
          event.preventDefault();
          event.stopPropagation();
          const direction = handle.getAttribute('data-pin-resize') || '';
          if (!direction) return;
          if (CONFIG.pinShell === 'tauri') {
            invokeTauri('start_resize_dragging', { direction: direction }).catch(function () {});
          } else {
            startBrowserPinResize(event, direction);
          }
        });
      });
    }

    window.addEventListener('message', function (ev) {
      if (ev.origin !== window.location.origin) return;
      if (!ev.data) return;
      if (ev.data.type === 'chummy_preview_update') {
        applyOverlayUpdate(ev.data.overlay, ev.data.compiledCss);
      } else if (ev.data.type === 'chummy_replay_in') {
        renderBuffer();
      } else if (ev.data.type === 'chummy_trigger_exit') {
        const entries = Array.from(messageNodes.entries());
        entries.forEach(function (pair, idx) {
          setTimeout(function () {
            triggerNodeExit(pair[0], pair[1]);
          }, idx * 70);
        });
      } else if (ev.data.type === 'chummy_pin_reveal') {
        if (window.chummyPinReveal) window.chummyPinReveal();
      }
    });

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
            messageBuffer.length = 0;
            for (const m of evt.data.messages || []) {
              messageBuffer.push(m);
            }
            applyPinSettings(evt.data.settings.pinnedChat, evt.pinCss, evt.pinCssTransparent);
            applyOverlayUpdate(evt.data.settings.overlay, undefined, true);
          } else if (evt.type === 'channel_upsert') {
            channelMap.set(evt.channel.id, evt.channel);
            const nextChannelSignature = channelFilterSignature();
            if (nextChannelSignature !== appliedChannelSignature) {
              appliedChannelSignature = nextChannelSignature;
              renderBuffer();
            }
          } else if (evt.type === 'channel_remove') {
            channelMap.delete(evt.channelId);
            const nextChannelSignature = channelFilterSignature();
            if (nextChannelSignature !== appliedChannelSignature) {
              appliedChannelSignature = nextChannelSignature;
              renderBuffer();
            }
          } else if (evt.type === 'settings_update') {
            if (
              evt.settings.chatFeedPopup &&
              typeof evt.settings.chatFeedPopup.shortcut === 'string'
            ) {
              CONFIG.feedShortcut = evt.settings.chatFeedPopup.shortcut;
            }
            if (
              evt.settings.chatFeedPopup &&
              typeof evt.settings.chatFeedPopup.lockShortcut === 'string'
            ) {
              CONFIG.feedLockShortcut = evt.settings.chatFeedPopup.lockShortcut;
            }
            applyPinSettings(
              evt.settings.pinnedChat,
              evt.pinCss,
              evt.pinCssTransparent
            );
            if (typeof evt.css === 'string') {
              applyOverlayUpdate(evt.settings.overlay, evt.css);
            } else {
              fetch(location.pathname + location.search)
                .then(function (r) { return r.text(); })
                .then(function (html) {
                  const match = html.match(/<style id="chummy-server-custom-css">([\\s\\S]*?)<\\/style>/i);
                  applyOverlayUpdate(evt.settings.overlay, match ? match[1] : undefined);
                })
                .catch(function () {
                  applyOverlayUpdate(evt.settings.overlay);
                });
            }
          } else if (evt.type === 'pinned_preview') {
            applyPinSettings(evt.pinnedChat, evt.pinCss, evt.pinCssTransparent);
          } else if (evt.type === 'feed_preview') {
            if (evt.chatFeedPopup && typeof evt.chatFeedPopup.shortcut === 'string') {
              CONFIG.feedShortcut = evt.chatFeedPopup.shortcut;
            }
            if (
              evt.chatFeedPopup &&
              typeof evt.chatFeedPopup.lockShortcut === 'string'
            ) {
              CONFIG.feedLockShortcut = evt.chatFeedPopup.lockShortcut;
            }
            if (CONFIG.pin) {
              applyPinSettings(CONFIG.pin, undefined, undefined);
            }
          } else if (evt.type === 'chat_message') {
            appendMessage(evt.message);
          } else if (evt.type === 'chat_avatar') {
            applyAvatarUpdate(evt);
          } else if (evt.type === 'chat_delete') {
            applyDelete(evt);
          } else if (evt.type === 'chat_clear') {
            clearAllTimers();
            messageBuffer.length = 0;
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

    initPinChrome();
    connect();
    if (
      CONFIG.pinMode &&
      /[?&]reveal=1(?:&|$)/.test(location.search) &&
      window.chummyPinReveal
    ) {
      window.chummyPinReveal();
    }
  })();
  </script>
</body>
</html>`;
}
