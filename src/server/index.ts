import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Express } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { ChatHub } from './chatHub.js';
import { ConfigStore } from './configStore.js';
import { renderChatFeedHtml } from './chatFeedHtml.js';
import { OverlayQueryOptions, renderOverlayHtml } from './overlayHtml.js';
import {
  buildChatFeedCss,
  buildChatFeedProfileCssMap
} from '../shared/chatFeedTheme.js';
import { buildPinnedChatCss } from '../shared/pinnedChatTheme.js';
import { resolvePinFindShortcut } from '../shared/shortcuts.js';
import { ChatFeedMode, ChatFeedProfile } from '../shared/types.js';
import {
  applyImportedAppearance,
  buildAppearanceExport,
  parseAppearanceExport
} from '../shared/appearanceExport.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface CreatedServer {
  app: Express;
  server: http.Server;
  wss: WebSocketServer;
  hub: ChatHub;
  close: () => Promise<void>;
}

export async function createChummyServer(options?: {
  dataFilePath?: string;
  staticDir?: string;
  hub?: ChatHub;
  startPolling?: boolean;
}): Promise<CreatedServer> {
  const dataFilePath =
    options?.dataFilePath ?? path.resolve(process.cwd(), 'data', 'chummy-config.json');
  const store = new ConfigStore(dataFilePath);
  const hub = options?.hub ?? new ChatHub(store);
  await hub.init(options?.startPolling ?? true);

  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, channels: hub.getChannels().length });
  });

  app.get('/api/state', (_req, res) => {
    res.json(hub.getSnapshot());
  });

  app.post('/api/channels', async (req, res) => {
    try {
      const { input, platformHint, displayName, enabled, selected, connectWhenOffline } = req.body ?? {};
      if (typeof input !== 'string') {
        res.status(400).json({ error: 'Channel input string is required.' });
        return;
      }
      const created = await hub.addChannel(input, {
        platformHint,
        displayName,
        enabled,
        selected,
        connectWhenOffline
      });
      res.status(201).json({ channel: created });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to add channel.';
      res.status(400).json({ error: message });
    }
  });

  app.patch('/api/channels/:id', async (req, res) => {
    const existing = hub.getChannel(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Channel not found.' });
      return;
    }
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Channel update must be a JSON object.' });
      return;
    }
    try {
      const updated = await hub.updateChannel(req.params.id, body);
      res.json({ channel: updated });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update channel.';
      res.status(400).json({ error: message });
    }
  });

  app.delete('/api/channels/:id', async (req, res) => {
    try {
      await hub.removeChannel(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Channel not found.';
      res.status(404).json({ error: message });
    }
  });

  app.post('/api/channels/:id/check', async (req, res) => {
    try {
      const channel = await hub.checkChannelNow(req.params.id);
      res.json({ channel });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Channel not found.';
      res.status(404).json({ error: message });
    }
  });

  app.post('/api/channels/scan', async (_req, res) => {
    await hub.pollAllEnabled();
    res.json({ channels: hub.getChannels() });
  });

  app.post('/api/channels/select-live', (_req, res) => {
    const channels = hub.selectAllLive();
    res.json({ channels });
  });

  app.patch('/api/settings', async (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Settings update must be a JSON object.' });
      return;
    }
    try {
      const settings = await hub.updateSettings(body);
      res.json({ settings });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid settings.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/pinned-preview', (req, res) => {
    try {
      const draft = req.body?.pinnedChat;
      const pinnedChat = hub.previewPinnedChat(
        draft && typeof draft === 'object' && !Array.isArray(draft) ? draft : null
      );
      res.json({ pinnedChat });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid pinned chat preview.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/chat-feed-preview', (req, res) => {
    try {
      const draft = req.body?.chatFeedPopup;
      const profileId =
        typeof req.body?.profileId === 'string' && req.body.profileId.trim()
          ? req.body.profileId.trim()
          : undefined;
      const chatFeedPopup = hub.previewChatFeedPopup(
        draft && typeof draft === 'object' && !Array.isArray(draft) ? draft : null,
        profileId
      );
      res.json({ chatFeedPopup });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid chat feed preview.';
      res.status(message === 'Feed profile not found.' ? 404 : 400).json({ error: message });
    }
  });

  app.patch('/api/feed-profiles/:id', async (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Feed profile update must be a JSON object.' });
      return;
    }
    try {
      const profile = await hub.updateFeedProfile(req.params.id, body);
      res.json({ profile, settings: hub.getSettings() });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update feed profile.';
      res.status(message === 'Feed profile not found.' ? 404 : 400).json({ error: message });
    }
  });

  app.get('/api/appearance/export', (_req, res) => {
    const settings = hub.getSettings();
    const payload = buildAppearanceExport(settings.pinnedChat, settings.chatFeedPopup);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="chummy-appearance.json"');
    res.send(`${JSON.stringify(payload, null, 2)}\n`);
  });

  app.post('/api/appearance/import', async (req, res) => {
    try {
      const raw =
        req.body && typeof req.body === 'object' && !Array.isArray(req.body) && 'appearance' in req.body
          ? req.body.appearance
          : req.body;
      const imported = parseAppearanceExport(raw);
      const settings = hub.getSettings();
      const next = applyImportedAppearance(
        settings.pinnedChat,
        settings.chatFeedPopup,
        imported
      );
      const updated = await hub.updateSettings({
        pinnedChat: next.pinnedChat,
        chatFeedPopup: next.chatFeedPopup
      });
      res.json({
        ok: true,
        settings: updated,
        imported: {
          pinnedChat: Boolean(imported.pinnedChat),
          chatFeedPopup: Boolean(imported.chatFeedPopup)
        }
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid appearance preset.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/test-message', (req, res) => {
    try {
      const message = hub.pushSyntheticMessage(req.body ?? {});
      res.status(201).json({ message });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid test message.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/test-burst', (_req, res) => {
    const messages = hub.pushSampleBurst();
    res.status(201).json({ messages });
  });

  app.post('/api/messages/clear', (_req, res) => {
    hub.clearMessages();
    res.json({ ok: true });
  });

  function overlayQueryFromRequest(q: Record<string, any>): OverlayQueryOptions {
    const channelsParam = typeof q.channels === 'string' && q.channels.trim()
      ? q.channels.split(',').map((s) => s.trim()).filter(Boolean)
      : null;

    const modeParam = q.mode === 'live' || q.mode === 'all' ? q.mode : 'selected';
    return {
      channelsFilter: channelsParam,
      mode: modeParam,
      direction: q.direction === 'top' ? 'top' : q.direction === 'bottom' ? 'bottom' : undefined,
      maxMessages: q.max ? Math.max(1, Math.min(200, Number(q.max) || 50)) : undefined,
      fadeSeconds: q.fade ? Math.max(0, Math.min(600, Number(q.fade) || 0)) : undefined,
      showPlatformBadge: q.hidePlatform === '1' ? false : q.showPlatform === '1' ? true : undefined,
      platformBadgeStyle:
        q.platformBadgeStyle === 'logo' || q.badgeStyle === 'logo'
          ? 'logo'
          : q.platformBadgeStyle === 'custom' || q.badgeStyle === 'custom'
            ? 'custom'
            : q.platformBadgeStyle === 'text' || q.badgeStyle === 'text'
              ? 'text'
              : undefined,
      showChannelTag: q.hideChannel === '1' ? false : q.showChannel === '1' ? true : undefined,
      showBadges: q.hideBadges === '1' ? false : q.showBadges === '1' ? true : undefined,
      showTimestamps: q.showTime === '1' ? true : q.showTime === '0' ? false : undefined,
      showAvatars: q.showAvatars === '1' ? true : q.showAvatars === '0' ? false : undefined
    };
  }

  app.get('/overlay', (req, res) => {
    const queryOpts = overlayQueryFromRequest(req.query as Record<string, any>);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderOverlayHtml(hub.getSettings().overlay, queryOpts));
  });

  app.get('/pin', (req, res) => {
    const q = req.query as Record<string, any>;
    const queryOpts = overlayQueryFromRequest(q);
    queryOpts.direction = q.direction === 'top' ? 'top' : 'bottom';
    const settings = hub.getSettings();
    const shell = q.shell === 'tauri' ? 'tauri' : 'browser';
    const transparent = shell === 'tauri';
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(
      renderOverlayHtml(settings.overlay, queryOpts, {
        pinned: {
          settings: settings.pinnedChat,
          css: buildPinnedChatCss(settings.pinnedChat, {
            transparent,
            tauri: transparent
          }),
          shell,
          feedShortcut: settings.chatFeedPopup.shortcut,
          feedLockShortcut: settings.chatFeedPopup.lockShortcut
        }
      })
    );
  });

  app.get('/feed', (req, res) => {
    const q = req.query as Record<string, any>;
    const shell = q.shell === 'tauri' ? 'tauri' : 'browser';
    const settings = hub.getSettings();
    const profileId =
      typeof q.profile === 'string' && q.profile.trim() ? q.profile.trim() : '';
    const profile: ChatFeedProfile | undefined =
      profileId && profileId !== 'default'
        ? settings.chatFeedProfiles.find((entry) => entry.id === profileId)
        : undefined;
    if (profileId && profileId !== 'default' && !profile) {
      res.status(404).type('text/plain').send('Feed profile not found.');
      return;
    }
    const queryMode =
      q.mode === 'selected' || q.mode === 'all' || q.mode === 'live'
        ? (q.mode as ChatFeedMode)
        : null;
    const mode: ChatFeedMode =
      queryMode ?? (profile ? profile.mode : settings.chatFeedMode);
    const channelsParam =
      typeof q.channels === 'string' && q.channels.trim()
        ? q.channels
            .split(',')
            .map((entry: string) => entry.trim())
            .filter(Boolean)
        : null;
    const channelsFilter = channelsParam ?? (profile ? profile.channels : []);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(
      renderChatFeedHtml(profile ? profile.settings : settings.chatFeedPopup, {
        shell,
        mode,
        modeFromQuery: Boolean(queryMode),
        channelsFromQuery: Boolean(channelsParam),
        profileId: profile ? profile.id : '',
        profileName: profile ? profile.name : 'Default feed',
        channelsFilter,
        pinShortcut: settings.pinnedChat.shortcut,
        pinLockShortcut: settings.pinnedChat.lockShortcut,
        pinFindShortcut: resolvePinFindShortcut(
          settings.pinnedChat,
          settings.chatFeedPopup.shortcut
        ),
        pinFindUsesFeedShortcut: settings.pinnedChat.findUsesFeedShortcut
      })
    );
  });

  const compiledStatic = path.resolve(__dirname, '..', '..', 'client');
  const cwdStatic = path.resolve(process.cwd(), 'dist', 'client');
  const staticDir = options?.staticDir ?? (compiledStatic.includes(`${path.sep}dist${path.sep}`) ? compiledStatic : cwdStatic);
  app.use(express.static(staticDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path === '/overlay' || req.path === '/ws') {
      next();
      return;
    }
    res.sendFile(path.join(staticDir, 'index.html'), (err) => {
      if (err) {
        res.status(404).send('Chummy client build not found. Run npm run build first.');
      }
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });
  type ManagedSocket = WebSocket & { isAlive?: boolean };
  const MAX_BUFFERED_DROPPABLE = 512 * 1024;
  const MAX_BUFFERED_HARD = 2 * 1024 * 1024;

  wss.on('connection', (socket) => {
    const managed = socket as ManagedSocket;
    managed.isAlive = true;
    managed.on('pong', () => {
      managed.isAlive = true;
    });
    managed.on('error', () => {
      try {
        managed.terminate();
      } catch {
        // Socket already closed.
      }
    });
    const snapshotSettings = hub.getSettings();
    sendJson(
      socket,
      JSON.stringify({
        type: 'snapshot',
        data: hub.getSnapshot(),
        pinCss: buildPinnedChatCss(snapshotSettings.pinnedChat),
        pinCssTransparent: buildPinnedChatCss(snapshotSettings.pinnedChat, {
          transparent: true,
          tauri: true
        }),
        feedCss: buildChatFeedCss(snapshotSettings.chatFeedPopup),
        feedCssTransparent: buildChatFeedCss(snapshotSettings.chatFeedPopup, {
          transparent: true,
          tauri: true
        }),
        feedProfileCss: buildChatFeedProfileCssMap(snapshotSettings.chatFeedProfiles),
        feedProfileCssTransparent: buildChatFeedProfileCssMap(
          snapshotSettings.chatFeedProfiles,
          { transparent: true, tauri: true }
        )
      })
    );
  });

  function sendJson(client: WebSocket, payload: string, droppable = false): void {
    if (client.readyState !== WebSocket.OPEN) return;
    const socket = client as ManagedSocket;
    if (socket.bufferedAmount > MAX_BUFFERED_HARD) {
      try {
        socket.terminate();
      } catch {
        // Socket already closed.
      }
      return;
    }
    // High-frequency chat frames are allowed to be dropped for a slow client
    // rather than letting the server's outgoing queue grow without bound.
    if (droppable && socket.bufferedAmount > MAX_BUFFERED_DROPPABLE) return;
    socket.send(payload, (err) => {
      if (!err) return;
      try {
        socket.terminate();
      } catch {
        // Socket already closed.
      }
    });
  }

  // Detect half-open / abandoned sockets (OBS source restarts, sleeping tabs)
  // so they do not linger in wss.clients forever.
  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      const socket = client as ManagedSocket;
      if (socket.isAlive === false) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      try {
        socket.ping();
      } catch {
        socket.terminate();
      }
    }
  }, 30000);
  heartbeat.unref?.();

  const unsubscribe = hub.subscribe((event) => {
    const payload = JSON.stringify(event);
    const droppable = event.type === 'chat_message' || event.type === 'chat_avatar';
    for (const client of wss.clients) {
      sendJson(client, payload, droppable);
    }
  });

  return {
    app,
    server,
    wss,
    hub,
    close: async () => {
      unsubscribe();
      clearInterval(heartbeat);
      hub.stop();
      await hub.persistNow();
      for (const client of wss.clients) {
        try {
          client.terminate();
        } catch {
          // Socket already closed.
        }
      }
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  };
}

const isEntryPoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntryPoint) {
  const port = Number(process.env.PORT || 4848);
  const host = process.env.HOST || '127.0.0.1';
  createChummyServer()
    .then(({ server, wss, close }) => {
      let listening = false;
      let handledStartError = false;
      const handleStartError = (err: NodeJS.ErrnoException) => {
        if (listening || handledStartError) return;
        handledStartError = true;
        if (err.code === 'EADDRINUSE') {
          console.error(`Chummy cannot start because port ${port} is already in use.`);
          console.error(
            `If Chummy is already running, use that window or open http://127.0.0.1:${port}. Close the existing Chummy window before starting a new copy.`
          );
        } else if (err.code === 'EACCES') {
          console.error(`Chummy cannot use port ${port} (permission denied). Try another PORT or run as administrator.`);
        } else {
          console.error(`Chummy server failed to start: ${err.message}`);
        }
        process.exit(1);
      };
      // ws re-emits HTTP server listen errors on the WebSocketServer, so both
      // need a listener to avoid Node's unhandled 'error' stack trace.
      server.on('error', handleStartError);
      wss.on('error', handleStartError);
      server.listen(port, host, () => {
        listening = true;
        console.log(`Chummy server listening on http://${host}:${port}`);
        if (host === '0.0.0.0') {
          const nets = os.networkInterfaces();
          for (const entries of Object.values(nets)) {
            for (const net of entries || []) {
              if (net.family === 'IPv4' && !net.internal) {
                console.log(`LAN Dashboard: http://${net.address}:${port}`);
                console.log(`LAN OBS URL:   http://${net.address}:${port}/overlay`);
              }
            }
          }
        } else {
          console.log(`OBS Browser Source URL: http://${host}:${port}/overlay`);
        }
      });

      const shutdown = () => {
        void close().then(() => process.exit(0));
      };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((err) => {
      console.error('Failed to start Chummy server:', err);
      process.exit(1);
    });
}
