import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { ChatHub } from '../src/server/chatHub.js';
import { ConfigStore } from '../src/server/configStore.js';
import { createChummyServer } from '../src/server/index.js';

describe('HTTP API, WebSocket broadcast, and OBS /overlay', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((d) => fs.rm(d, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it('serves /overlay with OBS CSS selectors, escapes style breakouts, and streams WS messages', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-srv-'));
    tempDirs.push(dir);

    const store = new ConfigStore(path.join(dir, 'config.json'));
    const hub = new ChatHub(store, (ch) => ({
      updateChannel() {},
      async checkLiveStatus() {
        return ch.liveState;
      },
      stop() {},
      sync() {}
    }));

    const srv = await createChummyServer({ hub, startPolling: false });
    await new Promise<void>((resolve) => srv.server.listen(0, '127.0.0.1', () => resolve()));

    try {
      const addr = srv.server.address();
      if (!addr || typeof addr === 'string') throw new Error('Expected TCP address');
      const baseUrl = `http://127.0.0.1:${addr.port}`;

      // 1. Update overlay CSS with an attempted </style> injection + custom OBS style
      const patchRes = await fetch(`${baseUrl}/api/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          overlay: {
            direction: 'top',
            maxMessages: 40,
            fadeSeconds: 0,
            showPlatformBadge: true,
            showChannelTag: true,
            showBadges: true,
            showTimestamps: false,
            showAvatars: false,
            customCss: '.chummy-message { border-radius: 14px; } </style><script>alert(1)</script>'
          }
        })
      });
      expect(patchRes.status).toBe(200);

      // 2. Fetch /overlay and verify OBS classes + escaped style tag
      const overlayRes = await fetch(`${baseUrl}/overlay?mode=selected`);
      expect(overlayRes.status).toBe(200);
      const html = await overlayRes.text();
      expect(html).toContain('class="chummy-overlay"');
      expect(html).toContain('data-direction="top"');
      expect(html).toContain('color-scheme: dark');
      expect(html).toContain('.chummy-message { border-radius: 14px; }');
      expect(html).not.toContain('</style><script>alert(1)</script>');

      // 3. Connect WS client and trigger test message
      const wsEvents: any[] = [];
      const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/ws`);
      ws.on('message', (data) => {
        wsEvents.push(JSON.parse(data.toString()));
      });
      await new Promise<void>((resolve, reject) => {
        ws.on('open', () => resolve());
        ws.on('error', reject);
      });

      const testRes = await fetch(`${baseUrl}/api/test-message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: 'youtube',
          author: 'OverlayVerifier',
          text: 'Hello OBS!'
        })
      });
      expect(testRes.status).toBe(201);

      const kickTestRes = await fetch(`${baseUrl}/api/test-message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: 'kick',
          author: 'UnsupportedViewer',
          text: 'Should be rejected'
        })
      });
      expect(kickTestRes.status).toBe(400);

      await fetch(`${baseUrl}/api/channels`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: '@SampleYT', selected: true })
      });
      const twTestRes = await fetch(`${baseUrl}/api/test-message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: 'twitch',
          author: 'KappaTester',
          text: 'Hello Twitch Overlay!'
        })
      });
      expect(twTestRes.status).toBe(201);
      const twPayload = await twTestRes.json();
      expect(twPayload.message.platform).toBe('twitch');

      await new Promise((r) => setTimeout(r, 100));
      ws.close();

      expect(wsEvents.some((e) => e.type === 'snapshot')).toBe(true);
      expect(
        wsEvents.some(
          (e) => e.type === 'chat_message' && e.message.rawText === 'Hello OBS!'
        )
      ).toBe(true);
    } finally {
      await srv.close();
    }
  });
});
