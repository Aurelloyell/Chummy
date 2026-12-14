import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Express } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { ChatHub } from './chatHub.js';
import { ConfigStore } from './configStore.js';
import { OverlayQueryOptions, renderOverlayHtml } from './overlayHtml.js';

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
    try {
      const updated = await hub.updateChannel(req.params.id, req.body ?? {});
      res.json({ channel: updated });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update channel.';
      res.status(404).json({ error: message });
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
    try {
      const settings = await hub.updateSettings(req.body ?? {});
      res.json({ settings });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid settings.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/test-message', (req, res) => {
    const message = hub.pushSyntheticMessage(req.body ?? {});
    res.status(201).json({ message });
  });

  app.post('/api/test-burst', (_req, res) => {
    const messages = hub.pushSampleBurst();
    res.status(201).json({ messages });
  });

  app.post('/api/messages/clear', (_req, res) => {
    hub.clearMessages();
    res.json({ ok: true });
  });

  app.get('/overlay', (req, res) => {
    const q = req.query;
    const channelsParam = typeof q.channels === 'string' && q.channels.trim()
      ? q.channels.split(',').map((s) => s.trim()).filter(Boolean)
      : null;

    const modeParam = q.mode === 'live' || q.mode === 'all' ? q.mode : 'selected';
    const queryOpts: OverlayQueryOptions = {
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

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderOverlayHtml(hub.getSettings().overlay, queryOpts));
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
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (socket) => {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'snapshot', data: hub.getSnapshot() }));
    }
  });

  const unsubscribe = hub.subscribe((event) => {
    const payload = JSON.stringify(event);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  });

  return {
    app,
    server,
    wss,
    hub,
    close: async () => {
      unsubscribe();
      hub.stop();
      await hub.persistNow();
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
    .then(({ server, close }) => {
      server.listen(port, host, () => {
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
