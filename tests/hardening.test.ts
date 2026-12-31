import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatHub, WorkerFactory } from '../src/server/chatHub.js';
import { renderChatFeedHtml } from '../src/server/chatFeedHtml.js';
import { ConfigStore, DEFAULT_SETTINGS, mergeAppSettings } from '../src/server/configStore.js';
import { fetchWithTimeout } from '../src/server/http.js';
import { createChummyServer } from '../src/server/index.js';
import { renderOverlayHtml } from '../src/server/overlayHtml.js';
import {
  DEFAULT_CHAT_FEED_POPUP,
  DEFAULT_PINNED_CHAT
} from '../src/shared/appearancePresets.js';
import { ChannelConfig, ChatMessage, ServerWsEvent } from '../src/shared/types.js';

function createMockHub(filePath: string) {
  const factory: WorkerFactory = (channel) => ({
    updateChannel() {},
    async checkLiveStatus() {
      return channel.liveState;
    },
    stop() {},
    sync() {}
  });
  return new ChatHub(new ConfigStore(filePath), factory);
}

describe('App hardening and data integrity', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((d) => fs.rm(d, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  async function makeTempDir(): Promise<string> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-hardening-'));
    tempDirs.push(dir);
    return dir;
  }

  it('sanitizes malformed persisted settings instead of passing NaN or invalid fields through', () => {
    const settings = mergeAppSettings({
      autoDetectEnabled: 'no',
      pollIntervalSeconds: Number.NaN,
      autoSelectOnLive: 0,
      autoDeselectOnOffline: 'yes',
      maxBufferMessages: Number.POSITIVE_INFINITY,
      hubUi: 'broken',
      hubTheme: null,
      pinnedChat: { ...DEFAULT_PINNED_CHAT, width: Number.NaN, backgroundOpacity: 4 },
      chatFeedPopup: { ...DEFAULT_CHAT_FEED_POPUP, maxMessages: 9999, shortcut: '  Alt+N  ' },
      overlay: {
        direction: 'sideways',
        maxMessages: Number.NaN,
        fadeSeconds: Number.POSITIVE_INFINITY,
        showAvatars: 'yes',
        badgeDisplayMode: 'wat',
        avatarDisplayMode: 'wat',
        avatarSize: Number.NaN,
        avatarRadius: -50,
        customCss: 'a{}</style><script>alert(1)</script>',
        platformBadgeStyle: 'custom',
        platformBadgeCustomYouTube: 'javascript:alert(1)',
        platformBadgeCustomKick: 'https://cdn.example.com/kick.png',
        unknownLegacyField: true
      }
    } as any);

    expect(settings.autoDetectEnabled).toBe(true);
    expect(settings.pollIntervalSeconds).toBe(DEFAULT_SETTINGS.pollIntervalSeconds);
    expect(settings.autoSelectOnLive).toBe(true);
    expect(settings.autoDeselectOnOffline).toBe(false);
    expect(settings.maxBufferMessages).toBe(DEFAULT_SETTINGS.maxBufferMessages);
    expect(settings.hubUi).toBe('choom');
    expect(settings.hubTheme).toEqual(DEFAULT_SETTINGS.hubTheme);
    expect(settings.pinnedChat.width).toBe(DEFAULT_PINNED_CHAT.width);
    expect(settings.pinnedChat.backgroundOpacity).toBe(1);
    expect(settings.chatFeedPopup.maxMessages).toBe(300);
    expect(settings.chatFeedPopup.shortcut).toBe('Alt+N');
    expect(settings.overlay.direction).toBe('bottom');
    expect(settings.overlay.maxMessages).toBe(DEFAULT_SETTINGS.overlay.maxMessages);
    expect(settings.overlay.fadeSeconds).toBe(0);
    expect(settings.overlay.showAvatars).toBe(false);
    expect(settings.overlay.badgeDisplayMode).toBe('auto');
    expect(settings.overlay.avatarDisplayMode).toBe('image');
    expect(settings.overlay.avatarSize).toBe(DEFAULT_SETTINGS.overlay.avatarSize);
    expect(settings.overlay.avatarRadius).toBe(0);
    expect(settings.overlay.customCss).not.toContain('</style>');
    expect(settings.overlay.platformBadgeCustomYouTube).toBe('');
    expect('platformBadgeCustomKick' in settings.overlay).toBe(false);
    expect('unknownLegacyField' in settings.overlay).toBe(false);

    const clamped = mergeAppSettings({ pollIntervalSeconds: 0, maxBufferMessages: 99_999 });
    expect(clamped.pollIntervalSeconds).toBe(10);
    expect(clamped.maxBufferMessages).toBe(1000);
  });

  it('keeps finite settings when a live patch contains NaN or Infinity', async () => {
    const dir = await makeTempDir();
    const hub = createMockHub(path.join(dir, 'config.json'));
    await hub.init(false);

    const first = await hub.updateSettings({
      pollIntervalSeconds: 45,
      maxBufferMessages: 120
    });
    expect(first.pollIntervalSeconds).toBe(45);
    expect(first.maxBufferMessages).toBe(120);

    const second = await hub.updateSettings({
      pollIntervalSeconds: Number.NaN,
      maxBufferMessages: Number.POSITIVE_INFINITY
    } as any);
    expect(second.pollIntervalSeconds).toBe(45);
    expect(second.maxBufferMessages).toBe(120);
    expect(JSON.stringify(second)).not.toContain('null,"maxBufferMessages"');

    const third = await hub.updateSettings({
      pollIntervalSeconds: 1,
      maxBufferMessages: 50_000
    } as any);
    expect(third.pollIntervalSeconds).toBe(10);
    expect(third.maxBufferMessages).toBe(1000);
    hub.stop();
  });

  it('backs up corrupt config files, survives BOM configs, and writes concurrent saves safely', async () => {
    const dir = await makeTempDir();
    const configPath = path.join(dir, 'config.json');
    const corrupt = '{"channels":[';
    await fs.writeFile(configPath, corrupt, 'utf8');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const store = new ConfigStore(configPath);
    const fallback = await store.load();
    warn.mockRestore();

    expect(fallback.channels).toEqual([]);
    expect(fallback.settings).toEqual(DEFAULT_SETTINGS);
    const files = await fs.readdir(dir);
    const backup = files.find(
      (name) => name.startsWith('config.json.corrupt-') && name.endsWith('.bak')
    );
    expect(backup).toBeTruthy();
    expect(await fs.readFile(path.join(dir, backup!), 'utf8')).toBe(corrupt);

    const valid = {
      channels: [
        null,
        { id: 'bad-kick', platform: 'kick', handleOrLogin: 'xqc' },
        {
          id: 'yt-keep',
          platform: 'youtube',
          handleOrLogin: '@Keep',
          accentColor: 'not-a-color',
          enabled: 'yes'
        }
      ],
      settings: {
        pollIntervalSeconds: 999,
        maxBufferMessages: -5,
        overlay: {
          customCss: 'x{}</style><script>alert(1)</script>',
          avatarSize: Number.NaN,
          direction: 'top'
        }
      }
    };
    await fs.writeFile(configPath, `\uFEFF${JSON.stringify(valid)}`, 'utf8');
    const loaded = await store.load();
    expect(loaded.channels).toHaveLength(1);
    expect(loaded.channels[0]).toMatchObject({
      id: 'yt-keep',
      platform: 'youtube',
      input: '@Keep',
      displayName: '@Keep',
      enabled: true,
      selected: false,
      connectWhenOffline: false,
      pinnedVideoId: null
    });
    expect(loaded.channels[0].accentColor).toMatch(/^#[0-9a-f]{6}$/i);
    expect(loaded.settings.pollIntervalSeconds).toBe(300);
    expect(loaded.settings.maxBufferMessages).toBe(50);
    expect(loaded.settings.overlay.direction).toBe('top');
    expect(loaded.settings.overlay.customCss).not.toContain('</style>');

    await Promise.all(
      [0, 1, 2, 3, 4].map((i) =>
        store.save({
          channels: [],
          settings: mergeAppSettings({ pollIntervalSeconds: 10 + i })
        })
      )
    );
    const saved = await store.load();
    expect(saved.settings.pollIntervalSeconds).toBeGreaterThanOrEqual(10);
    expect(saved.settings.pollIntervalSeconds).toBeLessThanOrEqual(14);
    const leftovers = (await fs.readdir(dir)).filter((name) => name.endsWith('.tmp'));
    expect(leftovers).toEqual([]);
  });

  it('rejects invalid channel patches and ignores fields outside the channel patch allowlist', async () => {
    const dir = await makeTempDir();
    const hub = createMockHub(path.join(dir, 'config.json'));
    await hub.init(false);
    const channel = await hub.addChannel('@PatchGuard', { skipInitialCheck: true });

    const updated = await hub.updateChannel(channel.id, {
      platform: 'kick',
      id: 'evil-id',
      handleOrLogin: 'evil',
      liveState: { isLive: true },
      enabled: true,
      accentColor: '#ABCDEF'
    } as any);
    expect(updated.platform).toBe('youtube');
    expect(updated.id).toBe(channel.id);
    expect(updated.handleOrLogin).toBe('@PatchGuard');
    expect(updated.liveState.isLive).toBe(false);
    expect(updated.accentColor).toBe('#abcdef');
    expect((updated as any).evil).toBeUndefined();

    await expect(hub.updateChannel(channel.id, { enabled: 'yes' } as any)).rejects.toThrow(
      /boolean/
    );
    await expect(
      hub.updateChannel(channel.id, { pinnedVideoId: 'javascript:alert(1)' } as any)
    ).rejects.toThrow(/pinnedVideoId/);
    await expect(hub.updateChannel(channel.id, { accentColor: 'red' } as any)).rejects.toThrow(
      /hex/
    );
    await expect(hub.updateChannel(channel.id, { displayName: '   ' } as any)).rejects.toThrow(
      /displayName/
    );
    await expect(hub.updateChannel(channel.id, [] as any)).rejects.toThrow(/object/);
    await expect(hub.updateChannel('missing', { enabled: false })).rejects.toThrow(/not found/i);
    hub.stop();
  });

  it('returns 404 for missing channels, 400 for invalid patches, and preserves platform through the API', async () => {
    const dir = await makeTempDir();
    const hub = createMockHub(path.join(dir, 'config.json'));
    await hub.init(false);
    const srv = await createChummyServer({ hub, startPolling: false });
    await new Promise<void>((resolve) => srv.server.listen(0, '127.0.0.1', () => resolve()));
    const address = srv.server.address();
    if (!address || typeof address === 'string') throw new Error('Expected TCP address');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const createRes = await fetch(`${baseUrl}/api/channels`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: '@ApiGuard', enabled: false, selected: true })
      });
      expect(createRes.status).toBe(201);
      const created = (await createRes.json()).channel as ChannelConfig;

      const missingRes = await fetch(`${baseUrl}/api/channels/does-not-exist`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: false })
      });
      expect(missingRes.status).toBe(404);

      const invalidRes = await fetch(`${baseUrl}/api/channels/${created.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: 'false' })
      });
      expect(invalidRes.status).toBe(400);

      const injectionRes = await fetch(`${baseUrl}/api/channels/${created.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform: 'kick', selected: false })
      });
      expect(injectionRes.status).toBe(200);
      const injectionBody = await injectionRes.json();
      expect(injectionBody.channel.platform).toBe('youtube');
      expect(injectionBody.channel.selected).toBe(false);

      const badSettingsRes = await fetch(`${baseUrl}/api/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([])
      });
      expect(badSettingsRes.status).toBe(400);
    } finally {
      await srv.close();
    }
  });

  it('propagates author-id deletions to WebSocket clients, overlays, and the chat feed popup', async () => {
    const dir = await makeTempDir();
    let callbacks: Parameters<WorkerFactory>[1] | null = null;
    const hub = new ChatHub(new ConfigStore(path.join(dir, 'config.json')), (channel, cb) => {
      callbacks = cb;
      return {
        updateChannel() {},
        async checkLiveStatus() {
          return channel.liveState;
        },
        stop() {},
        sync() {}
      };
    });
    await hub.init(false);
    const channel = await hub.addChannel('@DeleteAuthor', { skipInitialCheck: true });
    const events: ServerWsEvent[] = [];
    hub.subscribe((event) => events.push(event));

    const base: ChatMessage = {
      id: 'yt:bad-1',
      channelId: channel.id,
      channelLabel: channel.displayName,
      channelColor: channel.accentColor,
      platform: 'youtube',
      eventType: 'chat',
      author: 'Troll',
      authorId: 'UC-troll',
      authorColor: '#ffffff',
      badges: [],
      segments: [{ type: 'text', text: 'removed message' }],
      rawText: 'removed message',
      timestamp: Date.now()
    };
    callbacks!.onMessages([
      base,
      { ...base, id: 'yt:good-1', author: 'Nice', authorId: 'UC-nice', rawText: 'kept' }
    ]);
    expect(hub.getMessages()).toHaveLength(2);

    callbacks!.onDelete({ channelId: channel.id, authorId: 'UC-troll' });
    expect(hub.getMessages().map((m) => m.id)).toEqual(['yt:good-1']);
    const deletion = events.find((event) => event.type === 'chat_delete');
    expect(deletion).toMatchObject({
      type: 'chat_delete',
      channelId: channel.id,
      authorId: 'UC-troll'
    });

    const overlayHtml = renderOverlayHtml(hub.getSettings().overlay, {
      channelsFilter: null,
      mode: 'all'
    });
    expect(overlayHtml).toContain('evt.authorId && m.authorId');
    expect(overlayHtml).toContain('evt.authorId && nodeAuthorId');
    const feedHtml = renderChatFeedHtml(DEFAULT_CHAT_FEED_POPUP, {
      shell: 'browser',
      pinShortcut: 'Ctrl+Alt+M',
      pinLockShortcut: 'Ctrl+Alt+L'
    });
    expect(feedHtml).toContain('evt.authorId && msg.authorId');
    const appSource = await fs.readFile(
      path.resolve(process.cwd(), 'src/client/App.tsx'),
      'utf8'
    );
    expect(appSource).toContain('parsed.authorId &&');
    expect(appSource).toContain('m.authorId === parsed.authorId');
    hub.stop();
  });

  it('bounds hung fetches with a timeout and propagates caller aborts', async () => {
    const sockets = new Set<import('node:net').Socket>();
    const server = http.createServer((_req, _res) => {
      // Intentionally never respond.
    });
    server.on('connection', (socket) => {
      sockets.add(socket);
      socket.on('close', () => sockets.delete(socket));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected TCP address');
    const url = `http://127.0.0.1:${address.port}/hang`;

    try {
      await expect(fetchWithTimeout(url, {}, 60)).rejects.toThrow(/timed out after 60ms/i);

      const controller = new AbortController();
      const pending = fetchWithTimeout(url, {}, 5000, controller.signal);
      setTimeout(() => controller.abort(new Error('caller cancelled')), 30);
      await expect(pending).rejects.toThrow();

      const ytSource = await fs.readFile(
        path.resolve(process.cwd(), 'src/server/youtubeMonitor.ts'),
        'utf8'
      );
      const twSource = await fs.readFile(
        path.resolve(process.cwd(), 'src/server/twitchMonitor.ts'),
        'utf8'
      );
      expect(ytSource).toContain("from './http.js'");
      expect(twSource).toContain("from './http.js'");
      expect(ytSource).not.toMatch(/\bfetch\(/);
      expect(twSource).not.toMatch(/\bfetch\(/);
    } finally {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('keeps Settings drafts intact during external updates and suppresses global shortcuts under the modal', async () => {
    const modalSource = await fs.readFile(
      path.resolve(process.cwd(), 'src/client/components/SettingsModal.tsx'),
      'utf8'
    );
    expect(modalSource).toContain('wasOpenRef');
    expect(modalSource).toMatch(/if \(open && !wasOpenRef\.current\)/);
    expect(modalSource).not.toMatch(/if \(!open\) return;\s*\n\s*setAutoDetectEnabled/);

    const appSource = await fs.readFile(
      path.resolve(process.cwd(), 'src/client/App.tsx'),
      'utf8'
    );
    expect(appSource).toContain(
      'if (settingsOpen || event.defaultPrevented || event.repeat) return;'
    );
    expect(appSource).toMatch(/togglePinLock,\s*findPinnedChat,\s*settingsOpen\s*\]\);/);
  });
});
