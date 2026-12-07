import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ChannelWorkerLike, ChatHub, WorkerFactory } from '../src/server/chatHub.js';
import { ConfigStore } from '../src/server/configStore.js';
import { ChannelConfig, ChannelLiveState, ChatMessage } from '../src/shared/types.js';

interface MockWorkerControl {
  channel: ChannelConfig;
  setLive: (live: boolean, title?: string) => void;
  emitChat: (author: string, text: string) => void;
  syncedConnected: boolean;
}

describe('ChatHub multi-YouTube + Twitch orchestration', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((d) => fs.rm(d, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  function createMockHub(storePath: string) {
    const controls = new Map<string, MockWorkerControl>();

    const factory: WorkerFactory = (channel, callbacks) => {
      const control: MockWorkerControl = {
        channel,
        syncedConnected: false,
        setLive: (live, title) => {
          callbacks.onLiveState(channel.id, {
            status: live ? 'live' : 'offline',
            isLive: live,
            videoId: live ? `${channel.id}-vid` : null,
            streamTitle: live ? title || 'Live Broadcast' : null,
            activeStreams: live
              ? [{ videoId: `${channel.id}-vid`, title: title || 'Live Broadcast', viewerCount: 55, isLive: true }]
              : [],
            lastCheckedAt: new Date().toISOString()
          });
        },
        emitChat: (author, text) => {
          const msg: ChatMessage = {
            id: `${channel.id}-${Math.random().toString(36).slice(2)}`,
            channelId: channel.id,
            channelLabel: control.channel.displayName,
            channelColor: control.channel.accentColor,
            platform: control.channel.platform,
            eventType: 'chat',
            author,
            authorColor: '#F59E0B',
            badges: [],
            segments: [{ type: 'text', text }],
            rawText: text,
            timestamp: Date.now()
          };
          callbacks.onMessages([msg]);
        }
      };
      controls.set(channel.id, control);

      const worker: ChannelWorkerLike = {
        updateChannel(c) {
          control.channel = c;
        },
        async checkLiveStatus(): Promise<ChannelLiveState> {
          return control.channel.liveState;
        },
        stop() {
          control.syncedConnected = false;
        },
        sync(c) {
          control.channel = c;
          const shouldConnect =
            c.enabled && (c.liveState.isLive || (c.selected && c.connectWhenOffline && c.platform === 'twitch'));
          control.syncedConnected = shouldConnect;
          callbacks.onLiveState(c.id, { chatConnected: shouldConnect });
        }
      };
      return worker;
    };

    const store = new ConfigStore(storePath);
    const hub = new ChatHub(store, factory);
    return { hub, controls };
  }

  it('supports multiple YouTube channels simultaneously, auto-selects live channels, and handles ON/OFF toggles', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-hub-'));
    tempDirs.push(dir);
    const configPath = path.join(dir, 'config.json');

    const { hub, controls } = createMockHub(configPath);
    await hub.init(false);

    // Add TWO different YouTube channels + ONE Twitch channel without sign-in
    const yt1 = await hub.addChannel('@YouTubeMain', { skipInitialCheck: true });
    const yt2 = await hub.addChannel('@YouTubeAlt', { skipInitialCheck: true });
    const tw1 = await hub.addChannel('twitch_one', { skipInitialCheck: true });

    expect(hub.getChannels()).toHaveLength(3);
    expect(yt1.selected).toBe(false);
    expect(yt2.selected).toBe(false);

    // YouTube Alt goes live first -> auto-detected and auto-selected!
    controls.get(yt2.id)!.setLive(true, 'Alt Channel Live');
    expect(hub.getChannel(yt2.id)!.selected).toBe(true);
    expect(controls.get(yt2.id)!.syncedConnected).toBe(true);

    // YouTube Main ALSO goes live at the same time -> both combined!
    controls.get(yt1.id)!.setLive(true, 'Main Channel Live');
    expect(hub.getChannel(yt1.id)!.selected).toBe(true);
    expect(controls.get(yt1.id)!.syncedConnected).toBe(true);

    // Twitch channel is offline, but user manually selects it to read offline chat!
    await hub.updateChannel(tw1.id, { selected: true });
    expect(hub.getChannel(tw1.id)!.selected).toBe(true);
    expect(controls.get(tw1.id)!.syncedConnected).toBe(true);

    // Combined chat receives messages from BOTH YouTube accounts and Twitch
    controls.get(yt1.id)!.emitChat('FanA', 'Hi Main YT');
    controls.get(yt2.id)!.emitChat('FanB', 'Hi Alt YT');
    controls.get(tw1.id)!.emitChat('FanC', 'Hi Offline Twitch');
    expect(hub.getMessages().map((m) => m.rawText)).toEqual([
      'Hi Main YT',
      'Hi Alt YT',
      'Hi Offline Twitch'
    ]);

    // Toggle YouTube Alt OFF -> disconnects worker and ignores further messages
    await hub.updateChannel(yt2.id, { enabled: false });
    expect(controls.get(yt2.id)!.syncedConnected).toBe(false);
    controls.get(yt2.id)!.emitChat('FanB', 'Should be ignored');
    expect(hub.getMessages()).toHaveLength(3);

    // Toggle YouTube Alt back ON -> reconnects
    await hub.updateChannel(yt2.id, { enabled: true });
    expect(controls.get(yt2.id)!.syncedConnected).toBe(true);

    // Persist and reload from disk
    await hub.persistNow();
    hub.stop();

    const { hub: reloaded } = createMockHub(configPath);
    await reloaded.init(false);
    expect(reloaded.getChannels()).toHaveLength(3);
    expect(reloaded.getChannel(yt2.id)?.enabled).toBe(true);
    reloaded.stop();
  });
});
