import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { ChatHub } from '../src/server/chatHub.js';
import { ConfigStore, DEFAULT_SETTINGS } from '../src/server/configStore.js';
import { createChummyServer } from '../src/server/index.js';
import { renderOverlayHtml } from '../src/server/overlayHtml.js';

function extractFunction(source: string, name: string): string {
  const start = source.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`Missing function ${name}`);
  let depth = 0;
  let opened = false;
  for (let i = start; i < source.length; i += 1) {
    if (source[i] === '{') {
      depth += 1;
      opened = true;
    } else if (source[i] === '}') {
      depth -= 1;
      if (opened && depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Unclosed function ${name}`);
}

function buildKey() {
  return {
    id: 'tw-test',
    platform: 'twitch',
    handleOrLogin: 'AwRellu',
    enabled: true,
    selected: false,
    liveState: { isLive: false }
  };
}

describe('HTTP API, WebSocket broadcast, and OBS /overlay', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((d) => fs.rm(d, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it('includes Twitch test messages in selected mode even when the Twitch channel is unselected', () => {
    const overlay = structuredClone(DEFAULT_SETTINGS.overlay);
    const html = renderOverlayHtml(overlay, { channelsFilter: null, mode: 'selected' });
    const configMatch = html.match(/const CONFIG = (\{.*\});\r?\n\s*const root =/);
    expect(configMatch).toBeTruthy();
    const config = JSON.parse(configMatch![1]);
    const helperNames = [
      'normalizeChatterName',
      'findCustomUserRule',
      'detectRoleFlags',
      'roleKeyForBadge',
      'shouldIncludeMessage'
    ];
    const source = helperNames.map((name) => extractFunction(html, name)).join('\n');
    const factory = new Function(
      'CONFIG',
      'channelMap',
      `${source}\nreturn shouldIncludeMessage;`
    ) as (
      config: Record<string, unknown>,
      channels: Map<string, ReturnType<typeof buildKey>>
    ) => (msg: Record<string, unknown>) => boolean;
    const channel = buildKey();
    const channels = new Map([[channel.id, channel]]);
    const shouldInclude = factory(config, channels);
    const testMessage = {
      id: 'test:tw123',
      channelId: channel.id,
      platform: 'twitch',
      author: 'KappaTester',
      rawText: 'Hello Twitch Overlay!',
      badges: [{ role: 'moderator', label: 'Moderator' }]
    };
    expect(shouldInclude(testMessage)).toBe(true);
    expect(shouldInclude({ ...testMessage, id: 'live-msg-1' })).toBe(false);

    const filtered = factory({ ...config, channelsFilter: ['some-other-channel'] }, channels);
    expect(filtered(testMessage)).toBe(false);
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
