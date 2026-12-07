import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ChatHub } from '../dist/server/server/chatHub.js';
import { ConfigStore } from '../dist/server/server/configStore.js';

async function main() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-live-'));
  const store = new ConfigStore(path.join(dir, 'config.json'));
  const hub = new ChatHub(store);
  await hub.init(false);

  try {
    // Connect TWO 24/7 YouTube channels simultaneously without any sign-in
    const yt1 = await hub.addChannel('@LofiGirl');
    const yt2 = await hub.addChannel('@NASA');
    // Connect a Twitch channel without any sign-in
    const tw1 = await hub.addChannel('lofi_girl');

    console.log('YT1:', yt1.displayName, yt1.liveState.status, 'selected:', yt1.selected);
    console.log('YT2:', yt2.displayName, yt2.liveState.status, 'selected:', yt2.selected);
    console.log('TW1:', tw1.displayName, tw1.liveState.status, 'checked:', Boolean(tw1.liveState.lastCheckedAt));

    if (!yt1.liveState.isLive) {
      throw new Error('Expected @LofiGirl to be detected live without sign-in');
    }
    if (!yt1.selected) {
      throw new Error('Expected @LofiGirl to be auto-selected when live');
    }
    if (!tw1.liveState.lastCheckedAt || tw1.liveState.status === 'error') {
      throw new Error(`Expected Twitch check to succeed without sign-in, got ${tw1.liveState.lastError}`);
    }

    // Wait up to 6s to confirm real live YouTube chat messages arrive cleanly
    const deadline = Date.now() + 6000;
    while (Date.now() < deadline && hub.getMessages().length === 0) {
      await new Promise((r) => setTimeout(r, 400));
    }
    const latestYt1 = hub.getChannel(yt1.id);
    if (!latestYt1?.liveState.chatConnected) {
      throw new Error('Expected YouTube chat loop to be connected');
    }
    if (hub.getMessages().length === 0) {
      throw new Error('Expected at least 1 real YouTube live chat message from @LofiGirl');
    }

    console.log('Received real live messages:', hub.getMessages().length);
    console.log('Sample:', hub.getMessages()[0].channelLabel, hub.getMessages()[0].author, hub.getMessages()[0].rawText);
    console.log('LIVE_CONNECTORS_OK');
  } finally {
    hub.stop();
    await fs.rm(dir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
