import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { ChatHub } from '../src/server/chatHub.js';
import { renderChatFeedHtml } from '../src/server/chatFeedHtml.js';
import { ConfigStore } from '../src/server/configStore.js';
import { createChummyServer } from '../src/server/index.js';
import {
  CHAT_FEED_PRESETS,
  DEFAULT_CHAT_FEED_POPUP,
  DEFAULT_PINNED_CHAT,
  applyChatFeedPreset,
  sanitizeChatFeedPopup,
  sanitizePinnedChat
} from '../src/shared/appearancePresets.js';
import { buildChatFeedCss } from '../src/shared/chatFeedTheme.js';
import { buildPinnedChatCss } from '../src/shared/pinnedChatTheme.js';
import {
  DEFAULT_CHAT_FEED_LOCK_SHORTCUT,
  DEFAULT_CHAT_FEED_SHORTCUT,
  DEFAULT_PIN_FIND_SHORTCUT,
  DEFAULT_PIN_LOCK_SHORTCUT,
  formatShortcut,
  normalizeShortcut
} from '../src/shared/shortcuts.js';

function makeHub(dir: string): ChatHub {
  return new ChatHub(new ConfigStore(path.join(dir, 'config.json')), (channel) => ({
    updateChannel() {},
    async checkLiveStatus() {
      return channel.liveState;
    },
    stop() {},
    sync() {}
  }));
}

async function waitForEvent(
  events: any[],
  predicate: (event: any) => boolean,
  timeoutMs = 2500
): Promise<any> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const found = events.find(predicate);
    if (found) return found;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error('Timed out waiting for WebSocket event');
}

describe('Pinned chat theme and /pin route', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => fs.rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it('builds browser and transparent Tauri pinned surface CSS', () => {
    const browserCss = buildPinnedChatCss({
      ...DEFAULT_PINNED_CHAT,
      seamless: true,
      fontSize: 19,
      accentColor: '#22d3ee',
      borderWidth: 4,
      borderColor: '#22d3ee',
      borderOpacity: 0.5,
      cornerRadius: 18,
      chatContentOpacity: 0.65
    });
    expect(browserCss).toContain('font-size: 19px');
    expect(browserCss).toContain('body.pin-seamless');
    expect(browserCss).toContain('linear-gradient(165deg');
    expect(browserCss).toContain('--chummy-font');
    expect(browserCss).toContain('radial-gradient');
    expect(browserCss).toContain('scrollbar-width: none');
    expect(browserCss).toContain('body .chummy-overlay::-webkit-scrollbar');
    expect(browserCss).toContain('display: none;');
    expect(browserCss).toContain('border: 4px solid rgba(34, 211, 238, 0.5)');
    expect(browserCss).toContain('border-radius: 18px');
    expect(browserCss).toContain('z-index: 9998');
    expect(browserCss).toContain('opacity: 0.65;');

    const tauriCss = buildPinnedChatCss(DEFAULT_PINNED_CHAT, {
      transparent: true,
      tauri: true
    });
    expect(tauriCss).toContain('background-color: transparent !important');
    expect(tauriCss).toContain('background-image: none !important');
    expect(tauriCss).toContain('.chummy-tauri-bar');
    expect(tauriCss).toMatch(/\.chummy-tauri-bar \{[\s\S]*?opacity: 0;/);
    expect(tauriCss).toContain('button[aria-pressed="true"]');
    expect(tauriCss).toContain('button[aria-pressed="true"]::before');

    expect(browserCss).toContain('body .chummy-pin-handle');
    expect(browserCss).toMatch(
      /body \.chummy-pin-handle \{[\s\S]*?opacity: 0;[\s\S]*?pointer-events: none;/
    );
    expect(browserCss).toContain('body:hover .chummy-pin-handle');
    expect(browserCss).toMatch(
      /body\.pin-locked \.chummy-pin-handle,\s*body\.pin-locked:hover \.chummy-pin-handle \{[\s\S]*?opacity: 0 !important;[\s\S]*?visibility: hidden;[\s\S]*?pointer-events: none !important;/
    );
    expect(browserCss).toMatch(
      /body\.pin-locked,\s*body\.pin-locked \* \{[\s\S]*?pointer-events: none !important;/
    );
    expect(tauriCss).toContain('body.pin-locked .chummy-tauri-grip');
    expect(tauriCss).toContain('CHUMMY PIN  ·  LOCKED');
    expect(browserCss).toMatch(
      /body\.chummy-pin-reveal::before \{[\s\S]*?rgba\(11, 15, 20, 0\.94\) !important;/
    );
    expect(browserCss).toMatch(/body\.chummy-pin-reveal::after \{[\s\S]*?z-index: 9999;/);
    expect(browserCss).toContain('body.chummy-pin-reveal .chummy-overlay');
    expect(tauriCss).toContain('body.chummy-pin-reveal .chummy-tauri-bar');
  });

  it('defaults the pinned lock shortcut to Ctrl+Alt+L and persists lock state', () => {
    expect(DEFAULT_PINNED_CHAT.locked).toBe(false);
    expect(DEFAULT_PINNED_CHAT.lockShortcut).toBe('Ctrl+Alt+L');
    expect(DEFAULT_PINNED_CHAT.findShortcut).toBe(DEFAULT_PIN_FIND_SHORTCUT);
    expect(DEFAULT_PINNED_CHAT.findUsesFeedShortcut).toBe(false);
    const locked = sanitizePinnedChat({ locked: true, lockShortcut: ' ctrl+alt+l ' });
    expect(locked.locked).toBe(true);
    expect(normalizeShortcut(locked.lockShortcut, DEFAULT_PIN_LOCK_SHORTCUT)).toBe(
      'Ctrl+Alt+L'
    );
    expect(formatShortcut(locked.lockShortcut, DEFAULT_PIN_LOCK_SHORTCUT)).toBe(
      'Ctrl + Alt + L'
    );
    const find = sanitizePinnedChat({ findShortcut: ' alt+p ', findUsesFeedShortcut: true });
    expect(find.findShortcut).toBe('alt+p');
    expect(find.findUsesFeedShortcut).toBe(true);
  });

  it('serves /pin with overlay CSS, pin surface CSS and optional Tauri chrome', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-pin-'));
    tempDirs.push(dir);
    const hub = makeHub(dir);
    const srv = await createChummyServer({ hub, startPolling: false });
    await new Promise<void>((resolve) => srv.server.listen(0, '127.0.0.1', () => resolve()));
    const address = srv.server.address();
    if (!address || typeof address === 'string') throw new Error('Expected TCP address');
    const base = `http://127.0.0.1:${address.port}`;

    try {
      const browserPin = await (await fetch(`${base}/pin`)).text();
      expect(browserPin).toContain('<title>Chummy Pinned Chat</title>');
      expect(browserPin).toContain('id="chummy-pin-css"');
      expect(browserPin).toContain('"pinMode":true');
      expect(browserPin).toContain('"pinLockShortcut":"Ctrl+Alt+L"');
      expect(browserPin).toContain('"pinFindShortcut":"Ctrl+Alt+P"');
      expect(browserPin).toContain('"feedLockShortcut":"Ctrl+Alt+Shift+L"');
      expect(browserPin).toContain('window.chummyPinReveal');
      expect(browserPin).toContain('chummy-pin-reveal');
      expect(browserPin).toContain('CONFIG.pinFindShortcut');
      expect(browserPin).toContain('reveal=1');
      expect(browserPin).toContain('chummy_pin_reveal');
      expect(browserPin).toContain('chummy-pin-page');
      expect(browserPin).toContain('data-pin-resize="NorthWest"');
      expect(browserPin).toContain('data-pin-resize="NorthEast"');
      expect(browserPin).toContain('data-pin-resize="SouthWest"');
      expect(browserPin).toContain('data-pin-resize="SouthEast"');
      expect(browserPin).not.toContain('id="chummy-tauri-bar"');

      const tauriPin = await (await fetch(`${base}/pin?shell=tauri`)).text();
      expect(tauriPin).toContain('chummy-tauri-bar');
      expect(tauriPin).toContain('data-pin-drag="true"');
      expect(tauriPin).toContain('data-pin-action="toggle-lock"');
      expect(tauriPin).toContain('aria-pressed="false" title="Lock position and size');
      expect(tauriPin).toContain('>LOCK</button>');
      expect(tauriPin).toContain('aria-pressed="true"');
      expect(tauriPin).toContain('Always on top: on');
      expect(tauriPin).toContain('background-image: none !important');
      expect(tauriPin).toContain('invokeTauri(\'start_resize_dragging\'');
      expect(tauriPin).toContain('invokeTauri(\'set_pin_locked\'');
      expect(tauriPin).toContain('togglePinLock');
      expect(tauriPin).toContain('startBrowserPinResize');

      const lockedSave = await fetch(`${base}/api/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pinnedChat: { ...DEFAULT_PINNED_CHAT, locked: true }
        })
      });
      expect(lockedSave.status).toBe(200);
      const lockedPin = await (await fetch(`${base}/pin?shell=tauri`)).text();
      expect(lockedPin).toContain('pin-locked');
      expect(lockedPin).toContain('aria-pressed="true"');
      expect(lockedPin).toContain('>LOCKED</button>');
      expect(lockedPin).toContain('Position locked');

      const overlay = await (await fetch(`${base}/overlay`)).text();
      expect(overlay).not.toContain('<style id="chummy-pin-css">');
      expect(overlay).toContain('Chummy OBS Chat Overlay');
    } finally {
      await srv.close();
    }
  });

  it('streams live pinned preview without persisting and reverts on null', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-pin-'));
    tempDirs.push(dir);
    const hub = makeHub(dir);
    const srv = await createChummyServer({ hub, startPolling: false });
    await new Promise<void>((resolve) => srv.server.listen(0, '127.0.0.1', () => resolve()));
    const address = srv.server.address();
    if (!address || typeof address === 'string') throw new Error('Expected TCP address');
    const base = `http://127.0.0.1:${address.port}`;
    const events: any[] = [];
    const ws = new WebSocket(`ws://127.0.0.1:${address.port}/ws`);
    ws.on('message', (data) => events.push(JSON.parse(data.toString())));

    try {
      await new Promise<void>((resolve, reject) => {
        ws.once('open', () => resolve());
        ws.once('error', reject);
      });

      const previewResponse = await fetch(`${base}/api/pinned-preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinnedChat: { fontSize: 24, seamless: true, backgroundColor: '#123456' } })
      });
      expect(previewResponse.status).toBe(200);
      const previewEvent = await waitForEvent(events, (event) => event.type === 'pinned_preview');
      expect(previewEvent.pinnedChat.fontSize).toBe(24);
      expect(previewEvent.pinnedChat.seamless).toBe(true);
      expect(previewEvent.pinCss).toContain('font-size: 24px');
      expect(previewEvent.pinCss).toContain('body.pin-seamless');
      expect(previewEvent.pinCssTransparent).toContain('background-image: none !important');

      const stateWhilePreview = await (await fetch(`${base}/api/state`)).json();
      expect(stateWhilePreview.settings.pinnedChat.fontSize).toBe(DEFAULT_PINNED_CHAT.fontSize);
      expect(stateWhilePreview.settings.pinnedChat.seamless).toBe(DEFAULT_PINNED_CHAT.seamless);

      const revertResponse = await fetch(`${base}/api/pinned-preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinnedChat: null })
      });
      expect(revertResponse.status).toBe(200);
      const reverted = await waitForEvent(
        events,
        (event) => event.type === 'pinned_preview' && event.pinnedChat.fontSize === DEFAULT_PINNED_CHAT.fontSize
      );
      expect(reverted.pinnedChat.seamless).toBe(DEFAULT_PINNED_CHAT.seamless);

      const saveResponse = await fetch(`${base}/api/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinnedChat: { ...DEFAULT_PINNED_CHAT, fontSize: 20 } })
      });
      expect(saveResponse.status).toBe(200);
      const savedEvent = await waitForEvent(
        events,
        (event) => event.type === 'settings_update' && event.pinCss
      );
      expect(savedEvent.settings.pinnedChat.fontSize).toBe(20);
      expect(savedEvent.pinCss).toContain('font-size: 20px');
      expect(savedEvent.pinCssTransparent).toContain('background-image: none !important');

      const lockResponse = await fetch(`${base}/api/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pinnedChat: { locked: true, lockShortcut: 'alt+l' }
        })
      });
      expect(lockResponse.status).toBe(200);
      const lockEvent = await waitForEvent(
        events,
        (event) =>
          event.type === 'settings_update' && event.settings?.pinnedChat?.locked === true
      );
      expect(lockEvent.settings.pinnedChat.fontSize).toBe(20);
      expect(lockEvent.settings.pinnedChat.lockShortcut).toBe('alt+l');
      expect(lockEvent.pinCss).toContain('body.pin-locked .chummy-pin-handle');
      expect(lockEvent.pinCssTransparent).toContain('body.pin-locked .chummy-tauri-grip');
    } finally {
      ws.close();
      await srv.close();
    }
  });

  it('links pinned find to the chat feed shortcut or keeps its own shortcut on /pin and /feed', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-pin-find-'));
    tempDirs.push(dir);
    const hub = makeHub(dir);
    const srv = await createChummyServer({ hub, startPolling: false });
    await new Promise<void>((resolve) => srv.server.listen(0, '127.0.0.1', () => resolve()));
    const address = srv.server.address();
    if (!address || typeof address === 'string') throw new Error('Expected TCP address');
    const base = `http://127.0.0.1:${address.port}`;

    try {
      const linkedSave = await fetch(`${base}/api/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pinnedChat: { findShortcut: 'Alt+P', findUsesFeedShortcut: true }
        })
      });
      expect(linkedSave.status).toBe(200);
      const linkedState = await (await fetch(`${base}/api/state`)).json();
      expect(linkedState.settings.pinnedChat.findShortcut).toBe('Alt+P');
      expect(linkedState.settings.pinnedChat.findUsesFeedShortcut).toBe(true);

      const linkedPin = await (await fetch(`${base}/pin?shell=tauri`)).text();
      expect(linkedPin).toContain('"pinFindShortcut":"Ctrl+Alt+N"');
      const linkedFeed = await (await fetch(`${base}/feed?shell=tauri`)).text();
      expect(linkedFeed).toContain('"pinFindShortcut":"Ctrl+Alt+N"');
      expect(linkedFeed).toContain('"pinFindUsesFeedShortcut":true');
      expect(linkedFeed).toContain('findShortcut: CONFIG.pinFindShortcut');

      const separateSave = await fetch(`${base}/api/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pinnedChat: { findShortcut: 'alt+p', findUsesFeedShortcut: false },
          chatFeedPopup: { shortcut: 'Alt+N' }
        })
      });
      expect(separateSave.status).toBe(200);
      const separatePin = await (await fetch(`${base}/pin?shell=tauri`)).text();
      expect(separatePin).toContain('"pinFindShortcut":"Alt+P"');
      const separateFeed = await (await fetch(`${base}/feed?shell=tauri`)).text();
      expect(separateFeed).toContain('"pinFindShortcut":"Alt+P"');
      expect(separateFeed).toContain('"feedShortcut":"Alt+N"');
      expect(separateFeed).toContain('"pinFindUsesFeedShortcut":false');
    } finally {
      await srv.close();
    }
  });
});

describe('Chat feed monitor popup', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => fs.rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it('sanitizes popup settings and defaults the find shortcut to Ctrl+Alt+N', () => {
    expect(DEFAULT_CHAT_FEED_SHORTCUT).toBe('Ctrl+Alt+N');
    expect(DEFAULT_CHAT_FEED_POPUP.shortcut).toBe('Ctrl+Alt+N');
    expect(DEFAULT_CHAT_FEED_POPUP.alwaysOnTop).toBe(true);
    expect(DEFAULT_CHAT_FEED_POPUP.showTimestamps).toBe(true);
    expect(DEFAULT_CHAT_FEED_POPUP.locked).toBe(false);
    expect(DEFAULT_CHAT_FEED_POPUP.lockShortcut).toBe(DEFAULT_CHAT_FEED_LOCK_SHORTCUT);
    expect(DEFAULT_CHAT_FEED_LOCK_SHORTCUT).toBe('Ctrl+Alt+Shift+L');

    const sanitized = sanitizeChatFeedPopup({
      width: 100,
      height: 99999,
      fontSize: 100,
      backgroundOpacity: 2,
      contentOpacity: -1,
      borderWidth: 99,
      borderOpacity: 0.4,
      cornerRadius: 100,
      alwaysOnTop: false,
      showTimestamps: false,
      maxMessages: 500,
      shortcut: ' ctrl+alt+n ',
      locked: true,
      lockShortcut: ' ctrl+alt+shift+l '
    });
    expect(sanitized.width).toBe(240);
    expect(sanitized.height).toBe(10000);
    expect(sanitized.fontSize).toBe(28);
    expect(sanitized.backgroundOpacity).toBe(1);
    expect(sanitized.contentOpacity).toBe(0);
    expect(sanitized.borderWidth).toBe(12);
    expect(sanitized.borderOpacity).toBe(0.4);
    expect(sanitized.cornerRadius).toBe(32);
    expect(sanitized.alwaysOnTop).toBe(false);
    expect(sanitized.showTimestamps).toBe(false);
    expect(sanitized.maxMessages).toBe(300);
    expect(normalizeShortcut(sanitized.shortcut, DEFAULT_CHAT_FEED_SHORTCUT)).toBe(
      'Ctrl+Alt+N'
    );
    expect(formatShortcut(sanitized.shortcut, DEFAULT_CHAT_FEED_SHORTCUT)).toBe(
      'Ctrl + Alt + N'
    );
    expect(sanitized.locked).toBe(true);
    expect(normalizeShortcut(sanitized.lockShortcut, DEFAULT_CHAT_FEED_LOCK_SHORTCUT)).toBe(
      'Ctrl+Alt+Shift+L'
    );
    const fallbackLock = sanitizeChatFeedPopup({
      locked: 'yes' as unknown as boolean,
      lockShortcut: '  '
    });
    expect(fallbackLock.locked).toBe(false);
    expect(fallbackLock.lockShortcut).toBe('Ctrl+Alt+Shift+L');
  });

  it('customizes chat feed typography, rows, avatars, content, motion and presets safely', () => {
    expect(DEFAULT_CHAT_FEED_POPUP.fontPreset).toBe('sans');
    expect(DEFAULT_CHAT_FEED_POPUP.messageStyle).toBe('cards');
    expect(DEFAULT_CHAT_FEED_POPUP.showAvatars).toBe(false);
    expect(DEFAULT_CHAT_FEED_POPUP.enterAnimation).toBe('fade');

    const sanitized = sanitizeChatFeedPopup({
      width: 500,
      height: 620,
      shortcut: ' alt+n ',
      alwaysOnTop: false,
      fontPreset: 'nope' as any,
      messageStyle: 'bubbles',
      messageColor: '#abc',
      messageOpacity: 4,
      messageBorderColor: 'bad',
      messageBorderOpacity: -1,
      messageBorderWidth: 99,
      messageCornerRadius: 100,
      messageGap: -5,
      messagePaddingX: 1,
      messagePaddingY: 99,
      highlightEvents: false,
      showAvatars: true,
      avatarDisplayMode: 'initials',
      avatarSize: 999,
      avatarRadius: -4,
      showPlatform: false,
      showChannel: false,
      showRoleTags: false,
      showBadges: true,
      timeFormat: 'weird' as any,
      enterAnimation: 'pop',
      animationDurationMs: 9999,
      backdropBlur: 99,
      chromeOpacity: -2
    });
    expect(sanitized.fontPreset).toBe(DEFAULT_CHAT_FEED_POPUP.fontPreset);
    expect(sanitized.messageStyle).toBe('bubbles');
    expect(sanitized.messageColor).toBe('#abc');
    expect(sanitized.messageOpacity).toBe(1);
    expect(sanitized.messageBorderColor).toBe(DEFAULT_CHAT_FEED_POPUP.messageBorderColor);
    expect(sanitized.messageBorderOpacity).toBe(0);
    expect(sanitized.messageBorderWidth).toBe(8);
    expect(sanitized.messageCornerRadius).toBe(32);
    expect(sanitized.messageGap).toBe(0);
    expect(sanitized.messagePaddingX).toBe(2);
    expect(sanitized.messagePaddingY).toBe(24);
    expect(sanitized.highlightEvents).toBe(false);
    expect(sanitized.showAvatars).toBe(true);
    expect(sanitized.avatarDisplayMode).toBe('initials');
    expect(sanitized.avatarSize).toBe(64);
    expect(sanitized.avatarRadius).toBe(0);
    expect(sanitized.showPlatform).toBe(false);
    expect(sanitized.showChannel).toBe(false);
    expect(sanitized.showRoleTags).toBe(false);
    expect(sanitized.showBadges).toBe(true);
    expect(sanitized.timeFormat).toBe(DEFAULT_CHAT_FEED_POPUP.timeFormat);
    expect(sanitized.enterAnimation).toBe('pop');
    expect(sanitized.animationDurationMs).toBe(1500);
    expect(sanitized.backdropBlur).toBe(40);
    expect(sanitized.chromeOpacity).toBe(0);
    expect(sanitized.width).toBe(500);
    expect(sanitized.height).toBe(620);
    expect(sanitized.shortcut).toBe('alt+n');
    expect(sanitized.alwaysOnTop).toBe(false);

    const nonFinite = sanitizeChatFeedPopup({
      messageOpacity: Number.NaN,
      avatarSize: Infinity,
      enterAnimation: 'fade'
    });
    expect(nonFinite.messageOpacity).toBe(DEFAULT_CHAT_FEED_POPUP.messageOpacity);
    expect(nonFinite.avatarSize).toBe(DEFAULT_CHAT_FEED_POPUP.avatarSize);
    expect(nonFinite.messageStyle).toBe(DEFAULT_CHAT_FEED_POPUP.messageStyle);
    expect(nonFinite.enterAnimation).toBe('fade');

    expect(CHAT_FEED_PRESETS.length).toBeGreaterThanOrEqual(5);
    const neon = CHAT_FEED_PRESETS.find((preset) => preset.id === 'neon-glass')!;
    const applied = applyChatFeedPreset(
      {
        ...DEFAULT_CHAT_FEED_POPUP,
        width: 400,
        height: 700,
        shortcut: 'Alt+X',
        alwaysOnTop: false,
        locked: true,
        lockShortcut: 'Alt+Shift+L'
      },
      neon
    );
    expect(applied.width).toBe(400);
    expect(applied.height).toBe(700);
    expect(applied.shortcut).toBe('Alt+X');
    expect(applied.alwaysOnTop).toBe(false);
    expect(applied.locked).toBe(true);
    expect(applied.lockShortcut).toBe('Alt+Shift+L');
    expect(applied.messageStyle).toBe('glass');
    expect(applied.fontPreset).toBe('rounded');
    expect(applied.showAvatars).toBe(true);
    expect(applied.enterAnimation).toBe('pop');
    expect(applied.backdropBlur).toBe(12);
  });

  it('builds chat feed message style, avatar, animation and light-theme CSS', () => {
    const glassCss = buildChatFeedCss({
      ...DEFAULT_CHAT_FEED_POPUP,
      fontPreset: 'rounded',
      messageStyle: 'glass',
      messageColor: '#112233',
      messageOpacity: 0.2,
      messageBorderColor: '#445566',
      messageBorderOpacity: 0.4,
      messageBorderWidth: 2,
      messageCornerRadius: 16,
      messageGap: 10,
      messagePaddingX: 12,
      messagePaddingY: 7,
      backdropBlur: 12,
      chromeOpacity: 0.4,
      showAvatars: true,
      avatarSize: 26,
      avatarRadius: 10,
      enterAnimation: 'pop',
      animationDurationMs: 320
    });
    expect(glassCss).toContain(
      "font-family: 'Nunito', 'Segoe UI', system-ui, sans-serif;"
    );
    expect(glassCss).toContain('gap: 10px;');
    expect(glassCss).toContain('padding: 7px 12px;');
    expect(glassCss).toContain('border: 2px solid rgba(68, 85, 102, 0.4);');
    expect(glassCss).toContain('border-radius: 16px;');
    expect(glassCss).toContain('backdrop-filter: blur(12px);');
    expect(glassCss).toContain('.feed-avatar');
    expect(glassCss).toContain('width: 26px;');
    expect(glassCss).toContain('border-radius: 10px;');
    expect(glassCss).toContain('.feed-badge');
    expect(glassCss).toContain('@keyframes feed-row-pop');
    expect(glassCss).toContain('animation: feed-row-pop 320ms ease both;');
    expect(glassCss).toContain('prefers-reduced-motion: reduce');
    expect(glassCss).toMatch(/\.chummy-feed-chrome \{[\s\S]*?opacity: 0\.4;/);
    expect(glassCss).toContain('.feed-row.is-event');
    expect(glassCss).toContain('border-left: 3px solid var(--feed-row-accent');
    expect(glassCss).toMatch(
      /body\.feed-locked,\s*body\.feed-locked \* \{[\s\S]*?pointer-events: none !important;/
    );
    expect(glassCss).toMatch(
      /body\.feed-locked \.chummy-feed-chrome \{[\s\S]*?opacity: 0 !important;[\s\S]*?cursor: default;/
    );
    expect(glassCss).toMatch(
      /body\.feed-locked \.chummy-feed-drag,[\s\S]*?cursor: default;/
    );
    expect(glassCss).toMatch(
      /body\.feed-locked \.chummy-feed-actions button \{[\s\S]*?opacity: 0\.55;/
    );
    expect(glassCss).toMatch(
      /body\.chummy-feed-reveal \.chummy-feed-chrome \{[\s\S]*?opacity: 1 !important;/
    );

    const plainLightCss = buildChatFeedCss({
      ...DEFAULT_CHAT_FEED_POPUP,
      backgroundColor: '#f3eee4',
      textColor: '#2b241c',
      messageStyle: 'plain',
      messageBorderWidth: 0,
      highlightEvents: false,
      enterAnimation: 'none'
    });
    expect(plainLightCss).toContain('color-scheme: light;');
    expect(plainLightCss).toContain('border-bottom: 0px solid');
    expect(plainLightCss).not.toContain('.feed-row.is-event');
    expect(plainLightCss).not.toContain('@keyframes feed-row-');
    expect(plainLightCss).not.toContain('backdrop-filter');

    const bubblesCss = buildChatFeedCss({
      ...DEFAULT_CHAT_FEED_POPUP,
      messageStyle: 'bubbles',
      messageCornerRadius: 4
    });
    expect(bubblesCss).toContain('border-radius: 14px;');
    expect(bubblesCss).toContain('box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);');
  });

  it('renders chat feed avatar, badge, timestamp and new-message animation hooks', () => {
    const html = renderChatFeedHtml(
      {
        ...DEFAULT_CHAT_FEED_POPUP,
        showAvatars: true,
        showBadges: true,
        timeFormat: '24h',
        enterAnimation: 'slide-up'
      },
      {
        shell: 'tauri',
        mode: 'selected',
        pinShortcut: 'Ctrl+Alt+M',
        pinLockShortcut: 'Ctrl+Alt+L'
      }
    );
    expect(html).toContain('createAvatarNode');
    expect(html).toContain('initialsFor');
    expect(html).toContain('appendBadgeIcons');
    expect(html).toContain('formatFeedTime');
    expect(html).toContain('seenMessageIds');
    expect(html).toContain('is-new');
    expect(html).toContain('feed-body');
    expect(html).toContain('feed-avatar');
    expect(html).toContain('feed-badge');
    expect(html).toContain('"showAvatars":true');
    expect(html).toContain('"showBadges":true');
    expect(html).toContain('"timeFormat":"24h"');
    expect(html).toContain('"enterAnimation":"slide-up"');
    expect(html).toContain('img.addEventListener(\'error\', showInitials)');
    expect(html).toContain(
      'if (changed && CONFIG.popup && CONFIG.popup.showAvatars) scheduleRender();'
    );
  });

  it('renders chat feed lock chrome, click-through state and toggle hooks', () => {
    const unlocked = renderChatFeedHtml(
      {
        ...DEFAULT_CHAT_FEED_POPUP,
        locked: false,
        lockShortcut: 'Alt+Shift+L'
      },
      {
        shell: 'tauri',
        mode: 'selected',
        pinShortcut: 'Ctrl+Alt+M',
        pinLockShortcut: 'Ctrl+Alt+L'
      }
    );
    expect(unlocked).toContain('data-feed-action="lock"');
    expect(unlocked).toContain('aria-pressed="false"');
    expect(unlocked).toContain('>LOCK</button>');
    expect(unlocked).toContain('title="Drag to move"');
    expect(unlocked).toContain('"feedLockShortcut":"Alt+Shift+L"');
    expect(unlocked).not.toContain(' feed-locked');
    expect(unlocked).toContain("invokeTauri('set_feed_locked'");
    expect(unlocked).toContain('toggleFeedLock');
    expect(unlocked).toContain('feedIsLocked');
    expect(unlocked).toContain('feedShortcutMatches');
    expect(unlocked).toContain('if (event.button !== 0 || feedIsLocked()) return;');
    expect(unlocked).toContain('if (feedIsLocked()) return;');
    expect(unlocked).toContain("fetch('/api/settings'");
    expect(unlocked).toContain('chatFeedPopup: { locked: next }');

    const locked = renderChatFeedHtml(
      {
        ...DEFAULT_CHAT_FEED_POPUP,
        locked: true,
        lockShortcut: 'Alt+Shift+L'
      },
      {
        shell: 'tauri',
        mode: 'selected',
        pinShortcut: 'Ctrl+Alt+M',
        pinLockShortcut: 'Ctrl+Alt+L'
      }
    );
    expect(locked).toContain('chummy-feed-page feed-tauri feed-locked');
    expect(locked).toContain('aria-pressed="true"');
    expect(locked).toContain('>LOCKED</button>');
    expect(locked).toContain('title="Position locked"');
    expect(locked).toContain('CHUMMY FEED');
    expect(locked).toContain('feed-locked');

    const browser = renderChatFeedHtml(
      { ...DEFAULT_CHAT_FEED_POPUP, locked: false },
      {
        shell: 'browser',
        mode: 'selected',
        pinShortcut: 'Ctrl+Alt+M',
        pinLockShortcut: 'Ctrl+Alt+L'
      }
    );
    expect(browser).toContain('chummy-feed-page feed-browser');
    expect(browser).toContain('"feedLockShortcut":"Ctrl+Alt+Shift+L"');
    expect(browser).not.toContain('<button type="button" data-feed-action="lock"');
    expect(browser).toContain('window.addEventListener(\'keydown\'');
    expect(browser).toContain('feedShortcutMatches(event, CONFIG.feedLockShortcut)');
  });

  it('builds feed opacity, border, inset close button and reveal CSS', () => {
    const css = buildChatFeedCss(
      {
        ...DEFAULT_CHAT_FEED_POPUP,
        backgroundOpacity: 0,
        contentOpacity: 0.35,
        borderWidth: 2,
        borderColor: '#22d3ee',
        borderOpacity: 0.5,
        cornerRadius: 14,
        fontSize: 17
      },
      { transparent: true, tauri: true }
    );
    expect(css).toContain('rgba(11, 15, 20, 0)');
    expect(css).toContain('opacity: 0.35;');
    expect(css).toContain('font-size: 17px;');
    expect(css).toContain('border: 2px solid rgba(34, 211, 238, 0.5)');
    expect(css).toContain('border-radius: 14px');
    expect(css).toContain('background-image: none !important');
    expect(css).toMatch(
      /\.chummy-feed-chrome \{[\s\S]*?top: 10px;[\s\S]*?left: 10px;[\s\S]*?right: 10px;[\s\S]*?z-index: 10000;/
    );
    expect(css).toMatch(/body::after \{[\s\S]*?z-index: 9000;[\s\S]*?pointer-events: none;/);
    expect(css).toMatch(/\.chummy-feed-actions \{[\s\S]*?z-index: 10001;/);
    expect(css).toMatch(
      /\.chummy-feed-actions button \{[\s\S]*?min-width: 32px;[\s\S]*?height: 28px;[\s\S]*?pointer-events: auto;/
    );
    expect(css).toMatch(/button\[data-feed-action="close"\] \{[\s\S]*?min-width: 34px;/);
    expect(css).toMatch(/body\.chummy-feed-reveal::before \{[\s\S]*?rgba\(11, 15, 20, 0\.94\)/);
    expect(css).toContain('body.chummy-feed-reveal #chummy-feed');
    expect(css).toContain('body.chummy-feed-reveal .chummy-feed-chrome');
    expect(css).toContain('body:not(.feed-tauri) .chummy-feed-chrome');
  });

  it('serves /feed in browser and Tauri shells with mode filters and chrome', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-feed-'));
    tempDirs.push(dir);
    const hub = makeHub(dir);
    const srv = await createChummyServer({ hub, startPolling: false });
    await new Promise<void>((resolve) => srv.server.listen(0, '127.0.0.1', () => resolve()));
    const address = srv.server.address();
    if (!address || typeof address === 'string') throw new Error('Expected TCP address');
    const base = `http://127.0.0.1:${address.port}`;

    try {
      const browserFeed = await (await fetch(`${base}/feed?mode=live`)).text();
      expect(browserFeed).toContain('<title>Chummy Chat Feed Monitor</title>');
      expect(browserFeed).toContain('id="chummy-feed-css"');
      expect(browserFeed).toContain('"shell":"browser"');
      expect(browserFeed).toContain('"mode":"live"');
      expect(browserFeed).toContain('"pinShortcut":"Ctrl+Alt+M"');
      expect(browserFeed).toContain('"pinLockShortcut":"Ctrl+Alt+L"');
      expect(browserFeed).toContain('"feedShortcut":"Ctrl+Alt+N"');
      expect(browserFeed).toContain('"feedLockShortcut":"Ctrl+Alt+Shift+L"');
      expect(browserFeed).toContain('"locked":false');
      expect(browserFeed).toContain('chummy-feed-page feed-browser');
      expect(browserFeed).not.toContain('id="chummy-feed-chrome"');

      const tauriFeed = await (await fetch(`${base}/feed?shell=tauri&mode=all`)).text();
      expect(tauriFeed).toContain('chummy-feed-page feed-tauri');
      expect(tauriFeed).toContain('id="chummy-feed-chrome"');
      expect(tauriFeed).toContain('data-feed-drag="true"');
      expect(tauriFeed).toContain('data-feed-action="lock"');
      expect(tauriFeed).toContain('>LOCK</button>');
      expect(tauriFeed).toContain('data-feed-action="top"');
      expect(tauriFeed).toContain('data-feed-action="close"');
      expect(tauriFeed).toContain('"mode":"all"');
      expect(tauriFeed).toContain('background-image: none !important');
      expect(tauriFeed).toContain("invokeTauri('close_window')");
      expect(tauriFeed).toContain("invokeTauri('start_dragging')");
      expect(tauriFeed).toContain("invokeTauri('apply_shortcut'");
      expect(tauriFeed).toContain("invokeTauri('set_always_on_top'");
      expect(tauriFeed).toContain("invokeTauri('set_feed_locked'");
      expect(tauriFeed).toContain('toggleFeedLock');
      expect(tauriFeed).toContain('feed-locked');
      expect(tauriFeed).toContain('syncTopButton');
      expect(tauriFeed).toContain("invokeTauri('set_window_size'");
      expect(tauriFeed).toContain('window.chummyFeedReveal');
      expect(tauriFeed).toContain('chummy-feed-reveal');
    } finally {
      await srv.close();
    }
  });

  it('streams feed previews and persists popup settings and CSS', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-feed-'));
    tempDirs.push(dir);
    const hub = makeHub(dir);
    const srv = await createChummyServer({ hub, startPolling: false });
    await new Promise<void>((resolve) => srv.server.listen(0, '127.0.0.1', () => resolve()));
    const address = srv.server.address();
    if (!address || typeof address === 'string') throw new Error('Expected TCP address');
    const base = `http://127.0.0.1:${address.port}`;
    const events: any[] = [];
    const ws = new WebSocket(`ws://127.0.0.1:${address.port}/ws`);
    ws.on('message', (data) => events.push(JSON.parse(data.toString())));

    try {
      await new Promise<void>((resolve, reject) => {
        ws.once('open', () => resolve());
        ws.once('error', reject);
      });
      const snapshot = await waitForEvent(events, (event) => event.type === 'snapshot');
      expect(snapshot.data.settings.chatFeedPopup.fontSize).toBe(DEFAULT_CHAT_FEED_POPUP.fontSize);
      expect(snapshot.feedCss).toContain('Chummy chat feed monitor');
      expect(snapshot.feedCssTransparent).toContain('background-image: none !important');

      const previewResponse = await fetch(`${base}/api/chat-feed-preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatFeedPopup: {
            fontSize: 18,
            backgroundOpacity: 0,
            alwaysOnTop: false,
            accentColor: '#22d3ee',
            messageStyle: 'bubbles',
            showAvatars: true,
            enterAnimation: 'pop',
            locked: true,
            lockShortcut: ' alt+shift+l '
          }
        })
      });
      expect(previewResponse.status).toBe(200);
      const previewEvent = await waitForEvent(events, (event) => event.type === 'feed_preview');
      expect(previewEvent.chatFeedPopup.fontSize).toBe(18);
      expect(previewEvent.chatFeedPopup.backgroundOpacity).toBe(0);
      expect(previewEvent.chatFeedPopup.alwaysOnTop).toBe(false);
      expect(previewEvent.chatFeedPopup.locked).toBe(true);
      expect(previewEvent.chatFeedPopup.lockShortcut).toBe('alt+shift+l');
      expect(previewEvent.feedCss).toContain('font-size: 18px');
      expect(previewEvent.feedCss).toContain('rgba(11, 15, 20, 0)');
      expect(previewEvent.feedCss).toContain('@keyframes feed-row-pop');
      expect(previewEvent.feedCss).toContain('.feed-avatar');
      expect(previewEvent.feedCss).toContain('body.feed-locked');
      expect(previewEvent.feedCssTransparent).toContain('background-image: none !important');
      expect(previewEvent.feedCssTransparent).toContain('body.feed-locked');

      const stateWhilePreview = await (await fetch(`${base}/api/state`)).json();
      expect(stateWhilePreview.settings.chatFeedPopup.fontSize).toBe(DEFAULT_CHAT_FEED_POPUP.fontSize);
      expect(stateWhilePreview.settings.chatFeedPopup.alwaysOnTop).toBe(true);
      expect(stateWhilePreview.settings.chatFeedPopup.locked).toBe(false);
      expect(stateWhilePreview.settings.chatFeedPopup.messageStyle).toBe(
        DEFAULT_CHAT_FEED_POPUP.messageStyle
      );

      const revertResponse = await fetch(`${base}/api/chat-feed-preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatFeedPopup: null })
      });
      expect(revertResponse.status).toBe(200);
      const reverted = await waitForEvent(
        events,
        (event) =>
          event.type === 'feed_preview' &&
          event.chatFeedPopup.fontSize === DEFAULT_CHAT_FEED_POPUP.fontSize
      );
      expect(reverted.chatFeedPopup.alwaysOnTop).toBe(true);
      expect(reverted.chatFeedPopup.locked).toBe(false);

      const saveResponse = await fetch(`${base}/api/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatFeedPopup: {
            ...DEFAULT_CHAT_FEED_POPUP,
            width: 420,
            height: 560,
            fontSize: 16,
            shortcut: 'alt+n',
            alwaysOnTop: false,
            locked: true,
            lockShortcut: 'alt+shift+l',
            messageStyle: 'plain',
            showPlatform: false,
            chromeOpacity: 0.3
          }
        })
      });
      expect(saveResponse.status).toBe(200);
      const savedEvent = await waitForEvent(
        events,
        (event) => event.type === 'settings_update' && event.feedCss
      );
      expect(savedEvent.settings.chatFeedPopup.width).toBe(420);
      expect(savedEvent.settings.chatFeedPopup.height).toBe(560);
      expect(savedEvent.settings.chatFeedPopup.fontSize).toBe(16);
      expect(savedEvent.settings.chatFeedPopup.shortcut).toBe('alt+n');
      expect(savedEvent.settings.chatFeedPopup.alwaysOnTop).toBe(false);
      expect(savedEvent.settings.chatFeedPopup.locked).toBe(true);
      expect(savedEvent.settings.chatFeedPopup.lockShortcut).toBe('alt+shift+l');
      expect(savedEvent.settings.chatFeedPopup.messageStyle).toBe('plain');
      expect(savedEvent.settings.chatFeedPopup.showPlatform).toBe(false);
      expect(savedEvent.settings.chatFeedPopup.chromeOpacity).toBe(0.3);
      expect(savedEvent.feedCss).toContain('font-size: 16px');
      expect(savedEvent.feedCss).toContain('border-bottom: 1px solid');
      expect(savedEvent.feedCss).toMatch(/\.chummy-feed-chrome \{[\s\S]*?opacity: 0\.3;/);
      expect(savedEvent.feedCss).toContain('body.feed-locked');
      expect(savedEvent.feedCssTransparent).toContain('background-image: none !important');
      const updatedFeed = await (await fetch(`${base}/feed?shell=tauri`)).text();
      expect(updatedFeed).toContain('"shortcut":"alt+n"');
      expect(updatedFeed).toContain('"locked":true');
      expect(updatedFeed).toContain('"lockShortcut":"alt+shift+l"');
      expect(updatedFeed).toContain('feed-locked');
      expect(updatedFeed).toContain('>LOCKED</button>');
      expect(updatedFeed).toContain('Position locked');
      expect(updatedFeed).toContain('Always on top: off');
    } finally {
      ws.close();
      await srv.close();
    }
  });

  it('wires controller commands, tray, settings UI and capabilities for the popup', async () => {
    const root = process.cwd();
    const capabilities = JSON.parse(
      await fs.readFile(path.join(root, 'src-tauri/capabilities/default.json'), 'utf8')
    );
    expect(capabilities.windows).toContain('feed');
    expect(capabilities.permissions).toContain('allow-open-chat-feed');
    expect(capabilities.permissions).toContain('allow-summon-chat-feed');
    expect(capabilities.permissions).toContain('allow-set-always-on-top');
    expect(capabilities.permissions).toContain('allow-set-feed-locked');
    expect(capabilities.remote.urls).toContain('http://127.0.0.1:*/*');

    const openFeedPermission = await fs.readFile(
      path.join(root, 'src-tauri/permissions/autogenerated/open_chat_feed.toml'),
      'utf8'
    );
    expect(openFeedPermission).toContain('allow-open-chat-feed');
    expect(openFeedPermission).toContain('open_chat_feed');
    const summonFeedPermission = await fs.readFile(
      path.join(root, 'src-tauri/permissions/autogenerated/summon_chat_feed.toml'),
      'utf8'
    );
    expect(summonFeedPermission).toContain('allow-summon-chat-feed');
    expect(summonFeedPermission).toContain('summon_chat_feed');

    const alwaysOnTopPermission = await fs.readFile(
      path.join(root, 'src-tauri/permissions/autogenerated/set_always_on_top.toml'),
      'utf8'
    );
    expect(alwaysOnTopPermission).toContain('allow-set-always-on-top');
    expect(alwaysOnTopPermission).toContain('set_always_on_top');
    const feedLockPermission = await fs.readFile(
      path.join(root, 'src-tauri/permissions/autogenerated/set_feed_locked.toml'),
      'utf8'
    );
    expect(feedLockPermission).toContain('allow-set-feed-locked');
    expect(feedLockPermission).toContain('set_feed_locked');

    const buildRs = await fs.readFile(path.join(root, 'src-tauri/build.rs'), 'utf8');
    expect(buildRs).toContain('open_chat_feed');
    expect(buildRs).toContain('summon_chat_feed');
    expect(buildRs).toContain('set_always_on_top');
    expect(buildRs).toContain('set_feed_locked');

    const main = await fs.readFile(path.join(root, 'src-tauri/src/main.rs'), 'utf8');
    expect(main).toContain('DEFAULT_CHAT_FEED_SHORTCUT');
    expect(main).toContain('Ctrl+Alt+N');
    expect(main).toContain('DEFAULT_CHAT_FEED_LOCK_SHORTCUT');
    expect(main).toContain('Ctrl+Alt+Shift+L');
    expect(main).toContain('ensure_feed_window');
    expect(main).toContain('summon_chat_feed_window');
    expect(main).toContain('reveal_feed_window');
    expect(main).toContain('chummyFeedReveal');
    expect(main).toContain('feed-webview');
    expect(main).toContain('register_pin_shortcuts');
    expect(main).toContain('feed_shortcut');
    expect(main).toContain('feed_lock_shortcut');
    expect(main).toContain('set_always_on_top');
    expect(main).toContain('set_feed_locked');
    expect(main).toContain('FeedLockState');
    expect(main).toContain('apply_feed_lock_state');
    expect(main).toContain('toggle_feed_lock_global');
    expect(main).toContain('actions.feed_lock');
    expect(main).toContain('"open_feed"');
    expect(main).toContain('"find_feed"');

    const controllerHtml = await fs.readFile(
      path.join(root, 'src-tauri/frontend/index.html'),
      'utf8'
    );
    expect(controllerHtml).toContain('openChatFeed');
    expect(controllerHtml).toContain('findChatFeed');
    expect(controllerHtml).toContain('feedShortcutLabel');
    expect(controllerHtml).toContain('Ctrl+Alt+N');
    expect(controllerHtml).toContain('feedLockShortcutLabel');
    expect(controllerHtml).toContain('feedLockShortcut');
    expect(controllerHtml).toContain('Ctrl+Alt+Shift+L');
    expect(controllerHtml).toContain('open_chat_feed');
    expect(controllerHtml).toContain('summon_chat_feed');

    const settingsModal = await fs.readFile(
      path.join(root, 'src/client/components/SettingsModal.tsx'),
      'utf8'
    );
    expect(settingsModal).toContain('Floating chat feed monitor');
    expect(settingsModal).toContain('chatFeedPopup');
    expect(settingsModal).toContain('chatFeedPopup.locked');
    expect(settingsModal).toContain('onPreviewChatFeed');
    expect(settingsModal).toContain('contentOpacity');
    expect(settingsModal).toContain('Reset chat feed popup');
    expect(settingsModal).toContain('CHAT_FEED_PRESETS');
    expect(settingsModal).toContain('applyChatFeedPreset');
    expect(settingsModal).toContain('messageStyle');
    expect(settingsModal).toContain('fontPreset');
    expect(settingsModal).toContain('showAvatars');
    expect(settingsModal).toContain('enterAnimation');
    expect(settingsModal).toContain('backdropBlur');
    expect(settingsModal).toContain('DEFAULT_CHAT_FEED_LOCK_SHORTCUT');
    expect(settingsModal).toContain('feed-lock');

    const appSource = await fs.readFile(path.join(root, 'src/client/App.tsx'), 'utf8');
    expect(appSource).toContain('DEFAULT_CHAT_FEED_POPUP');
    expect(appSource).toContain('handlePreviewChatFeed');
    expect(appSource).toContain('/api/chat-feed-preview');
    expect(appSource).toContain('DEFAULT_CHAT_FEED_LOCK_SHORTCUT');
    expect(appSource).toContain('feedLockShortcut');
    expect(appSource).toContain('toggleFeedLock');
  });

  it('wires Find Pinned Chat into the controller, tray, permissions, shortcuts and dashboard', async () => {
    const root = process.cwd();
    const capabilities = JSON.parse(
      await fs.readFile(path.join(root, 'src-tauri/capabilities/default.json'), 'utf8')
    );
    expect(capabilities.windows).toContain('pin');
    expect(capabilities.permissions).toContain('allow-summon-pin');
    expect(capabilities.permissions).toContain('allow-find-pinned');

    const summonPinPermission = await fs.readFile(
      path.join(root, 'src-tauri/permissions/autogenerated/summon_pin.toml'),
      'utf8'
    );
    expect(summonPinPermission).toContain('allow-summon-pin');
    expect(summonPinPermission).toContain('summon_pin');
    const findPinnedPermission = await fs.readFile(
      path.join(root, 'src-tauri/permissions/autogenerated/find_pinned.toml'),
      'utf8'
    );
    expect(findPinnedPermission).toContain('allow-find-pinned');
    expect(findPinnedPermission).toContain('find_pinned');

    const buildRs = await fs.readFile(path.join(root, 'src-tauri/build.rs'), 'utf8');
    expect(buildRs).toContain('summon_pin');
    expect(buildRs).toContain('find_pinned');

    const main = await fs.readFile(path.join(root, 'src-tauri/src/main.rs'), 'utf8');
    expect(main).toContain('DEFAULT_PIN_FIND_SHORTCUT');
    expect(main).toContain('find_shortcut');
    expect(main).toContain('findShortcut');
    expect(main).toContain('PinShortcutActions');
    expect(main).toContain('actions.find_pin');
    expect(main).toContain('actions.find_feed');
    expect(main).toContain('summon_pin_window');
    expect(main).toContain('reveal_pin_window');
    expect(main).toContain('chummyPinReveal');
    expect(main).toContain('"find_pin"');
    expect(main).toContain('summon_pin');
    expect(main).toContain('find_pinned');

    const controllerHtml = await fs.readFile(
      path.join(root, 'src-tauri/frontend/index.html'),
      'utf8'
    );
    expect(controllerHtml).toContain('findPin');
    expect(controllerHtml).toContain('findPinShortcutLabel');
    expect(controllerHtml).toContain('Find Pinned Chat');
    expect(controllerHtml).toContain('summon_pin');
    expect(controllerHtml).toContain('findShortcut: findShortcutValue');

    const overlaySource = await fs.readFile(
      path.join(root, 'src/server/overlayHtml.ts'),
      'utf8'
    );
    expect(overlaySource).toContain('window.chummyPinReveal');
    expect(overlaySource).toContain('chummy-pin-reveal');
    expect(overlaySource).toContain('chummy_pin_reveal');
    expect(overlaySource).toContain('CONFIG.pinFindShortcut');
    expect(overlaySource).toContain('findShortcut: CONFIG.pinFindShortcut');

    const feedSource = await fs.readFile(path.join(root, 'src/server/chatFeedHtml.ts'), 'utf8');
    expect(feedSource).toContain('pinFindShortcut');
    expect(feedSource).toContain('pinFindUsesFeedShortcut');
    expect(feedSource).toContain('findShortcut: CONFIG.pinFindShortcut');

    const settingsModal = await fs.readFile(
      path.join(root, 'src/client/components/SettingsModal.tsx'),
      'utf8'
    );
    expect(settingsModal).toContain('Find / highlight pinned chat shortcut');
    expect(settingsModal).toContain('Use Chat feed find shortcut');
    expect(settingsModal).toContain('findUsesFeedShortcut');
    expect(settingsModal).toContain('findShortcut');
    expect(settingsModal).toContain('resolvePinFindShortcut');

    const appSource = await fs.readFile(path.join(root, 'src/client/App.tsx'), 'utf8');
    expect(appSource).toContain('resolvePinFindShortcut');
    expect(appSource).toContain('findPinnedChat');
    expect(appSource).toContain('pinFindShortcut');

    const hookSource = await fs.readFile(
      path.join(root, 'src/client/hooks/usePinnedChatWindow.ts'),
      'utf8'
    );
    expect(hookSource).toContain('chummyPinReveal');
    expect(hookSource).toContain('/pin?shell=browser&reveal=1');
    expect(hookSource).toContain('chummy_pin_reveal');
    expect(hookSource).toContain('const find =');
  });
});

describe('Control deck launcher and Tauri companion config', () => {
  it('keeps launcher, bat wrappers and Tauri build configuration wired', async () => {
    const root = process.cwd();
    const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
    expect(pkg.scripts['desktop:build']).toContain('build-desktop');
    expect(pkg.scripts['desktop:bundle']).toContain('--bundle');
    expect(pkg.scripts.pin).toContain('--pin');

    const launcher = await fs.readFile(path.join(root, 'scripts/launcher.mjs'), 'utf8');
    expect(launcher).toContain('MULTI-CHAT CONTROL DECK');
    expect(launcher).toContain('stagedDesktopBinary');
    expect(launcher).toContain('launchControllerInstance');
    expect(launcher).toContain('--doctor');
    for (const bat of [
      'start-chummy.bat',
      'start-chummy-lan.bat',
      'start-chummy-pin.bat',
      'start-chummy-menu.bat'
    ]) {
      expect(await fs.readFile(path.join(root, bat), 'utf8')).toContain('scripts\\launcher.mjs');
    }

    const tauri = JSON.parse(
      await fs.readFile(path.join(root, 'src-tauri/tauri.conf.json'), 'utf8')
    );
    expect(tauri.productName).toBe('Chummy');
    expect(tauri.app.windows).toEqual([]);
    const capabilities = JSON.parse(
      await fs.readFile(path.join(root, 'src-tauri/capabilities/default.json'), 'utf8')
    );
    expect(capabilities.permissions).toContain('core:window:allow-start-dragging');
    expect(capabilities.permissions).toContain('allow-start-dragging');
    expect(capabilities.permissions).toContain('allow-start-resize-dragging');
    expect(capabilities.permissions).toContain('allow-set-pin-locked');
    expect(capabilities.permissions).toContain('allow-controller-status');
    expect(capabilities.permissions).toContain('allow-open-pinned');
    expect(capabilities.remote.urls).toContain('http://127.0.0.1:*/*');

    const resizePermission = await fs.readFile(
      path.join(root, 'src-tauri/permissions/autogenerated/start_resize_dragging.toml'),
      'utf8'
    );
    expect(resizePermission).toContain('allow-start-resize-dragging');
    expect(resizePermission).toContain('start_resize_dragging');
    const lockPermission = await fs.readFile(
      path.join(root, 'src-tauri/permissions/autogenerated/set_pin_locked.toml'),
      'utf8'
    );
    expect(lockPermission).toContain('allow-set-pin-locked');
    expect(lockPermission).toContain('set_pin_locked');

    const main = await fs.readFile(path.join(root, 'src-tauri/src/main.rs'), 'utf8');
    expect(main).toContain('always_on_top(true)');
    expect(main).toContain('transparent(true)');
    expect(main).toContain('decorations(false)');
    expect(main).toContain('.data_directory');
    expect(main).toContain('set_window_size');
    expect(main).toContain('controller_status');
    expect(main).toContain('TrayIconBuilder');
    expect(main).toContain('promote_tray_icon');
    expect(main).toContain('IsPromoted');
    expect(main).toContain('schedule_tray_promotion');
    expect(main).toContain('include_image!');
    expect(main).toContain('start_dragging');
    expect(main).toContain('start_resize_dragging');
    expect(main).toContain('set_pin_locked');
    expect(main).toContain('ResizeDirection');
    expect(main).toContain('set_resizable');
    expect(main).toContain('set_ignore_cursor_events');
    expect(main).toContain('apply_pin_lock_state');
    expect(main).toContain('PinLockState');
    expect(main).toContain('lock_shortcut');
    expect(main).toContain('toggle_pin_lock_global');
    expect(main).toContain('start_server_inner');

    const cargoToml = await fs.readFile(path.join(root, 'src-tauri/Cargo.toml'), 'utf8');
    expect(cargoToml).toContain('tauri-runtime');
    expect(cargoToml).toContain('winreg');
    expect(main).toContain('NotifyIconSettings');

    const buildRs = await fs.readFile(path.join(root, 'src-tauri/build.rs'), 'utf8');
    expect(buildRs).toContain('AppManifest');
    expect(buildRs).toContain('start_dragging');
    expect(buildRs).toContain('start_resize_dragging');
    expect(buildRs).toContain('set_pin_locked');

    const controllerHtml = await fs.readFile(
      path.join(root, 'src-tauri/frontend/index.html'),
      'utf8'
    );
    expect(controllerHtml).toContain('Chummy Controller');
    expect(controllerHtml).toContain('controller_status');
    expect(controllerHtml).toContain('lockShortcutLabel');
    expect(controllerHtml).toContain('lockShortcut');

    const overlaySource = await fs.readFile(
      path.join(root, 'src/server/overlayHtml.ts'),
      'utf8'
    );
    expect(overlaySource).toContain("invokeTauri('start_dragging')");
    expect(overlaySource).toContain("invokeTauri('start_resize_dragging'");
    expect(overlaySource).toContain("invokeTauri('set_pin_locked'");
    expect(overlaySource).toContain('data-pin-drag="true"');
    expect(overlaySource).toContain('data-pin-resize="NorthWest"');
    expect(overlaySource).toContain('data-pin-resize="SouthEast"');
    expect(overlaySource).toContain('data-pin-action="toggle-lock"');
    expect(overlaySource).toContain('pinLockShortcut');
    expect(overlaySource).toContain('togglePinLock');
    expect(overlaySource).toContain('pinIsLocked');
    expect(overlaySource).toContain('feedLockShortcut');
    expect(overlaySource).toContain('DEFAULT_CHAT_FEED_LOCK_SHORTCUT');
    const feedSource = await fs.readFile(path.join(root, 'src/server/chatFeedHtml.ts'), 'utf8');
    expect(feedSource).toContain('set_feed_locked');
    expect(feedSource).toContain('toggleFeedLock');
    expect(feedSource).toContain('feedIsLocked');
    expect(feedSource).toContain('feedShortcutMatches');
    expect(feedSource).toContain('data-feed-action="lock"');
    expect(feedSource).toContain('feed-locked');

    const settingsModal = await fs.readFile(
      path.join(root, 'src/client/components/SettingsModal.tsx'),
      'utf8'
    );
    expect(settingsModal).toContain('Lock / unlock shortcut');
    expect(settingsModal).toContain('DEFAULT_PIN_LOCK_SHORTCUT');
    expect(settingsModal).toContain('recordingTarget');
    expect(settingsModal).toContain('Window border thickness');
    expect(settingsModal).toContain('borderWidth');
    expect(settingsModal).toContain('Window border opacity');
    expect(settingsModal).toContain('Window corner radius');
    expect(settingsModal).toContain('borderColor');
    expect(settingsModal).toContain('Chat content opacity');
    expect(settingsModal).toContain('chatContentOpacity');
    const appSource = await fs.readFile(path.join(root, 'src/client/App.tsx'), 'utf8');
    expect(appSource).toContain('pinLockShortcut');
    expect(appSource).toContain('togglePinLock');
  });
});
