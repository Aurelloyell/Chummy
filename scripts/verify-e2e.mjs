import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

async function waitForHealth(baseUrl, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // Retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Timed out waiting for Chummy production server health check');
}

async function main() {
  const port = 4951;
  const baseUrl = `http://127.0.0.1:${port}`;
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-e2e-'));

  const child = spawn(process.execPath, [path.resolve(process.cwd(), 'dist/server/server/index.js')], {
    cwd: tempDir,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let stderr = '';
  child.stderr.on('data', (d) => {
    stderr += d.toString();
  });

  try {
    await waitForHealth(baseUrl);

    // 1. Verify dashboard HTML serves cleanly
    const dashRes = await fetch(baseUrl);
    if (dashRes.status !== 200) {
      throw new Error(`Dashboard returned HTTP ${dashRes.status}`);
    }
    const dashHtml = await dashRes.text();
    if (!dashHtml.includes('Chummy')) {
      throw new Error('Dashboard HTML missing Chummy title');
    }

    // 2. Verify /overlay serves cleanly and respects OBS query params
    const overlayRes = await fetch(`${baseUrl}/overlay?mode=selected&direction=top`);
    if (overlayRes.status !== 200) {
      throw new Error(`Overlay returned HTTP ${overlayRes.status}`);
    }
    const overlayHtml = await overlayRes.text();
    if (!overlayHtml.includes('class="chummy-overlay"') || !overlayHtml.includes('data-direction="top"')) {
      throw new Error('Overlay HTML missing expected OBS selectors');
    }
    if (!overlayHtml.includes('M4.3 2 2 6.5')) {
      throw new Error('Overlay HTML missing Twitch platform logo');
    }
    if (/tiktok/i.test(overlayHtml)) {
      throw new Error('Disabled TikTok should not appear in overlay HTML');
    }

    // 3. Connect WS and verify test message delivery + settings custom CSS update
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const events = [];
    await new Promise((resolve, reject) => {
      ws.on('open', resolve);
      ws.on('error', reject);
    });
    ws.on('message', (raw) => events.push(JSON.parse(raw.toString())));

    const cssRes = await fetch(`${baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        overlay: {
          direction: 'bottom',
          maxMessages: 50,
          fadeSeconds: 0,
          showPlatformBadge: true,
          showChannelTag: true,
          showBadges: true,
          showTimestamps: false,
          showAvatars: false,
          customCss: '.chummy-message { border-color: #f59e0b; }'
        }
      })
    });
    if (cssRes.status !== 200) throw new Error('Failed to update overlay custom CSS');

    const msgRes = await fetch(`${baseUrl}/api/test-message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform: 'twitch', author: 'E2EUser', text: 'E2E Overlay Check' })
    });
    if (msgRes.status !== 201) throw new Error('Failed to send test message');

    const disabledTiktokRes = await fetch(`${baseUrl}/api/test-message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform: 'tiktok', author: 'E2ETikTok', text: 'Should be rejected' })
    });
    if (disabledTiktokRes.status !== 400) {
      throw new Error(`Expected disabled TikTok test message to return 400, got ${disabledTiktokRes.status}`);
    }

    const burstRes = await fetch(`${baseUrl}/api/test-burst`, { method: 'POST' });
    if (burstRes.status !== 201) throw new Error('Failed to send sample burst');

    await new Promise((r) => setTimeout(r, 150));
    ws.close();

    if (!events.some((e) => e.type === 'chat_message' && e.message.rawText === 'E2E Overlay Check')) {
      throw new Error('Did not observe test chat_message over WebSocket');
    }
    if (events.some((e) => e.type === 'chat_message' && e.message.platform === 'tiktok')) {
      throw new Error('Disabled TikTok test message should not be broadcast');
    }

    console.log('E2E_OK');
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 300));
    await fs.rm(tempDir, { recursive: true, force: true });
    if (stderr.trim()) {
      console.error('Server stderr:', stderr);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
