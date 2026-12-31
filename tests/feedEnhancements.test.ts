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
  APPEARANCE_EXPORT_FORMAT,
  APPEARANCE_EXPORT_VERSION,
  CHAT_FEED_APPEARANCE_KEYS,
  PINNED_APPEARANCE_KEYS,
  applyImportedAppearance,
  buildAppearanceExport,
  parseAppearanceExport,
  serializeAppearanceExport
} from '../src/shared/appearanceExport.js';
import {
  CHAT_FEED_OPACITY_STEPS,
  DEFAULT_CHAT_FEED_POPUP,
  DEFAULT_PINNED_CHAT,
  MAX_CHAT_FEED_KEYWORDS,
  MAX_CHAT_FEED_PROFILES,
  cycleFeedOpacity,
  sanitizeChatFeedMode,
  sanitizeChatFeedPopup,
  sanitizeChatFeedProfile,
  sanitizeChatFeedProfiles,
  sanitizeKeywordList
} from '../src/shared/appearancePresets.js';
import {
  feedMessageText,
  feedMessageVisible,
  hasFeedMention,
  matchFeedKeywords
} from '../src/shared/chatFeedFilters.js';
import {
  buildChatFeedCss,
  buildChatFeedProfileCssMap
} from '../src/shared/chatFeedTheme.js';
import {
  DEFAULT_CHAT_FEED_GHOST_SHORTCUT,
  DEFAULT_CHAT_FEED_OPACITY_SHORTCUT,
  eventMatchesShortcut,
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

describe('Chat feed keyword filters and mentions-only view', () => {
  it('extracts feed text from rawText with a plain-text segment fallback', () => {
    expect(feedMessageText({ rawText: '  hello @host  ' })).toBe('  hello @host  ');
    expect(
      feedMessageText({
        rawText: '',
        segments: [
          { type: 'text', text: 'hello ' },
          { type: 'emote', text: 'ignored' },
          { type: 'text', text: '@host' }
        ]
      })
    ).toBe('hello @host');
    expect(feedMessageText({})).toBe('');
  });

  it('matches authors, @mentions and plain keywords case-insensitively', () => {
    expect(matchFeedKeywords({ rawText: 'hi there' }, [])).toEqual({
      matched: false,
      mention: false,
      terms: []
    });

    const authorMatch = matchFeedKeywords(
      { author: 'Host', rawText: 'hello everyone' },
      ['@host']
    );
    expect(authorMatch).toEqual({ matched: true, mention: true, terms: ['host'] });

    const mentionMatch = matchFeedKeywords(
      { author: 'viewer', rawText: 'hey @Moderator look' },
      ['moderator']
    );
    expect(mentionMatch.mention).toBe(true);
    expect(mentionMatch.matched).toBe(true);
    expect(mentionMatch.terms).toEqual(['moderator']);

    const plainMatch = matchFeedKeywords(
      { author: 'viewer', rawText: 'did you see the RAID tonight' },
      ['raid', 'other']
    );
    expect(plainMatch).toEqual({ matched: true, mention: false, terms: ['raid'] });
  });

  it('detects @mentions with a minimum handle length and word boundary', () => {
    expect(hasFeedMention({ rawText: 'hello @abc there' })).toBe(true);
    expect(hasFeedMention({ rawText: '@xyz' })).toBe(true);
    expect(hasFeedMention({ rawText: 'hello @a' })).toBe(false);
    expect(hasFeedMention({ rawText: 'mail@example.com' })).toBe(false);
    expect(hasFeedMention({ segments: [{ type: 'text', text: 'ping @viewer' }] })).toBe(true);
  });

  it('filters messages by keyword match and mentions-only mode', () => {
    const plain = { author: 'alice', rawText: 'just chatting about raid' };
    const mention = { author: 'bob', rawText: 'hey @mods check this' };
    const authorOnly = { author: 'host', rawText: 'welcome in' };
    const noKeywords = { author: 'carol', rawText: 'message with no mentions' };

    expect(feedMessageVisible(plain, [], false, false)).toBe(true);
    expect(feedMessageVisible(noKeywords, [], false, true)).toBe(false);
    expect(feedMessageVisible(mention, [], false, true)).toBe(true);
    expect(feedMessageVisible(plain, ['raid'], false, false)).toBe(true);
    expect(feedMessageVisible(plain, ['raid'], true, false)).toBe(true);
    expect(feedMessageVisible(noKeywords, ['raid'], true, false)).toBe(false);
    expect(feedMessageVisible(mention, ['mods'], true, true)).toBe(true);
    expect(feedMessageVisible(plain, ['raid'], false, true)).toBe(false);
    expect(feedMessageVisible(authorOnly, ['host'], true, true)).toBe(true);
  });

  it('sanitizes keyword lists from text and arrays with dedupe and limits', () => {
    expect(sanitizeKeywordList('@Raid, raid\n  !host  \n\n@Mods')).toEqual([
      'Raid',
      '!host',
      'Mods'
    ]);
    expect(sanitizeKeywordList(['  spaced   out  ', '@@user', 42, 'USER', 'user'])).toEqual([
      'spaced out',
      'user'
    ]);
    expect(sanitizeKeywordList('x'.repeat(80))[0]).toHaveLength(48);
    const many = Array.from({ length: 60 }, (_, index) => `term-${index}`);
    expect(sanitizeKeywordList(many)).toHaveLength(MAX_CHAT_FEED_KEYWORDS);
  });

  it('sanitizes keyword, filter and mentions-only settings with defaults', () => {
    expect(DEFAULT_CHAT_FEED_POPUP.keywords).toEqual([]);
    expect(DEFAULT_CHAT_FEED_POPUP.keywordFilterEnabled).toBe(false);
    expect(DEFAULT_CHAT_FEED_POPUP.mentionsOnly).toBe(false);
    const sanitized = sanitizeChatFeedPopup({
      keywords: ['@Raid', 'raid', 'host'],
      keywordFilterEnabled: true,
      mentionsOnly: true
    });
    expect(sanitized.keywords).toEqual(['Raid', 'host']);
    expect(sanitized.keywordFilterEnabled).toBe(true);
    expect(sanitized.mentionsOnly).toBe(true);
    expect(sanitizeChatFeedPopup({ keywordFilterEnabled: 'yes' as any }).keywordFilterEnabled).toBe(
      false
    );
  });
});

describe('Chat feed profiles and split layout', () => {
  it('sanitizes feed profiles with defaults, deduped ids and bounded channels', () => {
    const fallback = sanitizeChatFeedProfile({});
    expect(fallback).not.toBeNull();
    expect(fallback!.id).toBe('feed-1');
    expect(fallback!.name).toBe('Feed 1');
    expect(fallback!.mode).toBe('selected');
    expect(fallback!.channels).toEqual([]);
    expect(fallback!.settings).toEqual(DEFAULT_CHAT_FEED_POPUP);

    const custom = sanitizeChatFeedProfile(
      {
        id: 'bad id!',
        name: '  YouTube Only  ',
        mode: 'live',
        channels: [' yt-1 ', 'yt-1', '', 'tw-2'],
        settings: { fontSize: 20, layout: 'split', ghostMode: true, keywords: ['@host'] }
      },
      2
    );
    expect(custom).not.toBeNull();
    expect(custom!.id).toBe('feed-3');
    expect(custom!.name).toBe('YouTube Only');
    expect(custom!.mode).toBe('live');
    expect(custom!.channels).toEqual(['yt-1', 'tw-2']);
    expect(custom!.settings.fontSize).toBe(20);
    expect(custom!.settings.layout).toBe('split');
    expect(custom!.settings.ghostMode).toBe(true);
    expect(custom!.settings.keywords).toEqual(['host']);

    expect(sanitizeChatFeedMode('all')).toBe('all');
    expect(sanitizeChatFeedMode('live')).toBe('live');
    expect(sanitizeChatFeedMode('nope')).toBe('selected');
  });

  it('deduplicates profile ids and caps the profile count', () => {
    const profiles = sanitizeChatFeedProfiles([
      { id: 'main', name: 'One' },
      { id: 'main', name: 'Two' },
      { id: 'main', name: 'Three' }
    ]);
    expect(profiles.map((profile) => profile.id)).toEqual(['main', 'main-2', 'main-3']);

    const many = Array.from({ length: MAX_CHAT_FEED_PROFILES + 5 }, (_, index) => ({
      id: `p${index}`,
      name: `Profile ${index}`
    }));
    const sanitized = sanitizeChatFeedProfiles(many);
    expect(sanitized).toHaveLength(MAX_CHAT_FEED_PROFILES);
  });

  it('cycles feed opacity through the 100/75/50/25 steps and wraps', () => {
    expect(CHAT_FEED_OPACITY_STEPS).toEqual([1, 0.75, 0.5, 0.25]);
    let settings = sanitizeChatFeedPopup(DEFAULT_CHAT_FEED_POPUP);
    const seen: number[] = [];
    for (let index = 0; index < 4; index += 1) {
      settings = cycleFeedOpacity(settings);
      seen.push(settings.contentOpacity);
      expect(settings.backgroundOpacity).toBe(settings.contentOpacity);
    }
    expect(seen).toEqual([0.75, 0.5, 0.25, 1]);
    const recovered = cycleFeedOpacity(
      sanitizeChatFeedPopup({ ...DEFAULT_CHAT_FEED_POPUP, contentOpacity: Number.NaN })
    );
    expect(recovered.contentOpacity).toBe(0.75);
  });

  it('defaults opacity and ghost shortcuts and persists ghost/layout settings', () => {
    expect(DEFAULT_CHAT_FEED_OPACITY_SHORTCUT).toBe('Ctrl+Alt+O');
    expect(DEFAULT_CHAT_FEED_GHOST_SHORTCUT).toBe('Ctrl+Alt+G');
    expect(normalizeShortcut('', DEFAULT_CHAT_FEED_OPACITY_SHORTCUT)).toBe('Ctrl+Alt+O');
    expect(
      eventMatchesShortcut(
        { key: 'g', ctrlKey: true, altKey: true, shiftKey: false, metaKey: false } as any,
        DEFAULT_CHAT_FEED_GHOST_SHORTCUT
      )
    ).toBe(true);

    const sanitized = sanitizeChatFeedPopup({
      ...DEFAULT_CHAT_FEED_POPUP,
      layout: 'split',
      ghostMode: true,
      opacityShortcut: ' alt+o ',
      ghostShortcut: ' alt+g '
    });
    expect(sanitized.layout).toBe('split');
    expect(sanitized.ghostMode).toBe(true);
    expect(sanitized.opacityShortcut).toBe('alt+o');
    expect(sanitized.ghostShortcut).toBe('alt+g');
    expect(sanitizeChatFeedPopup({ layout: 'invalid' as any }).layout).toBe('combined');
  });

  it('builds keyword, split column and ghost CSS without breaking lock styles', () => {
    const css = buildChatFeedCss(
      sanitizeChatFeedPopup({
        ...DEFAULT_CHAT_FEED_POPUP,
        layout: 'split',
        ghostMode: true,
        backdropBlur: 12,
        keywords: ['raid']
      })
    );
    expect(css).toContain('.feed-keyword');
    expect(css).toContain('.feed-row.is-keyword');
    expect(css).toContain('.feed-row.is-mention');
    expect(css).toContain('.feed-split');
    expect(css).toContain('.feed-column-list');
    expect(css).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)');
    expect(css).toContain('body.feed-ghost');
    expect(css).toContain('opacity: 0.58');
    expect(css).toMatch(/body\.feed-ghost:hover #chummy-feed \{\s*opacity: 0\.96;/);
    expect(css).toContain('backdrop-filter: none !important');
    expect(css).toContain('body.feed-locked');

    const profileCss = buildChatFeedProfileCssMap([
      {
        id: 'yt',
        name: 'YouTube Only',
        mode: 'live',
        channels: ['yt-1'],
        settings: sanitizeChatFeedPopup({ ...DEFAULT_CHAT_FEED_POPUP, fontSize: 21 })
      }
    ]);
    expect(Object.keys(profileCss)).toEqual(['yt']);
    expect(profileCss.yt).toContain('font-size: 21px');
    const opaqueProfileCss = buildChatFeedProfileCssMap(
      [
        {
          id: 'tw',
          name: 'Twitch',
          mode: 'selected',
          channels: [],
          settings: sanitizeChatFeedPopup(DEFAULT_CHAT_FEED_POPUP)
        }
      ],
      { transparent: true, tauri: true }
    );
    expect(opaqueProfileCss.tw).toContain('background-image: none !important');
  });

  it('renders split, ghost, keyword and profile hooks in /feed HTML', () => {
    const split = renderChatFeedHtml(
      sanitizeChatFeedPopup({
        ...DEFAULT_CHAT_FEED_POPUP,
        layout: 'split',
        ghostMode: true,
        keywords: ['raid', '@host'],
        keywordFilterEnabled: true,
        mentionsOnly: false
      }),
      {
        shell: 'tauri',
        mode: 'live',
        profileId: 'yt',
        profileName: 'YouTube Only',
        channelsFilter: ['yt-1'],
        pinShortcut: 'Ctrl+Alt+M',
        pinLockShortcut: 'Ctrl+Alt+L'
      }
    );
    expect(split).toContain('feed-ghost');
    expect(split).toContain('feed-locked');
    expect(split).toContain('id="chummy-feed" class="chummy-feed is-split"');
    expect(split).toContain('"layout":"split"');
    expect(split).toContain('"profileId":"yt"');
    expect(split).toContain('"profileName":"YouTube Only"');
    expect(split).toContain('"channelsFilter":["yt-1"]');
    expect(split).toContain('"mode":"live"');
    expect(split).toContain('"feedOpacityShortcut":"Ctrl+Alt+O"');
    expect(split).toContain('"feedGhostShortcut":"Ctrl+Alt+G"');
    expect(split).toContain('.feed-column-list');
    expect(split).toContain('feed-column-empty');
    expect(split).toContain('YouTube');
    expect(split).toContain('Twitch');
    expect(split).toContain('feed-keyword');
    expect(split).toContain('is-keyword');
    expect(split).toContain('is-mention');
    expect(split).toContain('window.chummyFeedCycleOpacity = cycleFeedOpacity');
    expect(split).toContain('window.chummyFeedToggleGhost = toggleFeedGhost');
    expect(split).toContain("'/api/feed-profiles/' + encodeURIComponent(CONFIG.profileId)");
    expect(split).toContain('if (CONFIG.shell !== \'tauri\' || CONFIG.profileId) return;');
    expect(split).toContain('String(evt.profileId || \'\') === String(CONFIG.profileId || \'\')');
    expect(split).toContain('persistFeedLock');
    expect(split).toContain('body.feed-locked');
    expect(split).toContain('feedShortcutMatches(event, CONFIG.feedOpacityShortcut)');
    expect(split).toContain('feedShortcutMatches(event, CONFIG.feedGhostShortcut)');
  });
});

describe('Feed profile API, previews and appearance JSON', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => fs.rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  async function startServer(hub: ChatHub) {
    const srv = await createChummyServer({ hub, startPolling: false });
    await new Promise<void>((resolve) => srv.server.listen(0, '127.0.0.1', () => resolve()));
    const address = srv.server.address();
    if (!address || typeof address === 'string') throw new Error('Expected TCP address');
    return { srv, port: address.port, base: `http://127.0.0.1:${address.port}` };
  }

  it('persists feed profiles, serves profile feeds, and previews only the matching profile', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-enhance-'));
    tempDirs.push(dir);
    const hub = makeHub(dir);
    const { srv, port, base } = await startServer(hub);
    const events: any[] = [];
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    ws.on('message', (data) => events.push(JSON.parse(data.toString())));

    try {
      await new Promise<void>((resolve, reject) => {
        ws.once('open', () => resolve());
        ws.once('error', reject);
      });
      await waitForEvent(events, (event) => event.type === 'snapshot');
      await hub.updateSettings({
        chatFeedProfiles: [
          {
            id: 'yt',
            name: 'YouTube Only',
            mode: 'live',
            channels: ['yt-1'],
            settings: {
              ...DEFAULT_CHAT_FEED_POPUP,
              fontSize: 17,
              layout: 'split',
              ghostMode: true,
              keywords: ['@host', 'raid'],
              keywordFilterEnabled: true
            }
          }
        ]
      });
      const profileEvent = await waitForEvent(
        events,
        (event) => event.type === 'settings_update' && event.settings.chatFeedProfiles?.length === 1
      );
      expect(profileEvent.settings.chatFeedProfiles[0].id).toBe('yt');
      expect(profileEvent.feedProfileCss.yt).toContain('font-size: 17px');
      expect(profileEvent.feedProfileCssTransparent.yt).toContain(
        'background-image: none !important'
      );
      // The snapshot also carries profile CSS maps for reconnecting windows.
      const snapshotEvent = events.find((event) => event.type === 'snapshot');
      expect(snapshotEvent).toHaveProperty('feedProfileCss');

      const profileFeed = await fetch(`${base}/feed?profile=yt`).then((res) => res.text());
      expect(profileFeed).toContain('"profileId":"yt"');
      expect(profileFeed).toContain('"profileName":"YouTube Only"');
      expect(profileFeed).toContain('"mode":"live"');
      expect(profileFeed).toContain('"channelsFilter":["yt-1"]');
      expect(profileFeed).toContain('"fontSize":17');
      expect(profileFeed).toContain('"layout":"split"');
      expect(profileFeed).toContain('feed-ghost');
      expect(profileFeed).toContain('is-split');
      expect(profileFeed).toContain('"keywords":["host","raid"]');
      expect(profileFeed).toContain('"keywordFilterEnabled":true');

      const overrideFeed = await fetch(
        `${base}/feed?profile=yt&mode=all&channels=one,two`
      ).then((res) => res.text());
      expect(overrideFeed).toContain('"mode":"all"');
      expect(overrideFeed).toContain('"channelsFilter":["one","two"]');

      const missing = await fetch(`${base}/feed?profile=missing`);
      expect(missing.status).toBe(404);
      expect(await missing.text()).toContain('Feed profile not found.');
      const defaultProfile = await fetch(`${base}/feed?profile=default`);
      expect(defaultProfile.status).toBe(200);

      const patchResponse = await fetch(`${base}/api/feed-profiles/yt`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Selected Only',
          mode: 'selected',
          channels: ['yt-1', 'tw-2'],
          settings: { layout: 'combined', fontSize: 19, ghostMode: false }
        })
      });
      expect(patchResponse.status).toBe(200);
      const patched = await patchResponse.json();
      expect(patched.profile.id).toBe('yt');
      expect(patched.profile.name).toBe('Selected Only');
      expect(patched.profile.mode).toBe('selected');
      expect(patched.profile.channels).toEqual(['yt-1', 'tw-2']);
      expect(patched.profile.settings.fontSize).toBe(19);
      expect(patched.profile.settings.layout).toBe('combined');
      expect(patched.settings.chatFeedProfiles[0].name).toBe('Selected Only');

      const updatedEvent = await waitForEvent(
        events,
        (event) => event.type === 'settings_update' && event.settings.chatFeedProfiles[0].name === 'Selected Only'
      );
      expect(updatedEvent.feedProfileCss.yt).toContain('font-size: 19px');

      const missingPatch = await fetch(`${base}/api/feed-profiles/missing`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Nope' })
      });
      expect(missingPatch.status).toBe(404);
      const badPatch = await fetch(`${base}/api/feed-profiles/yt`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([])
      });
      expect(badPatch.status).toBe(400);

      const preview = await fetch(`${base}/api/chat-feed-preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId: 'yt',
          chatFeedPopup: { fontSize: 23, accentColor: '#22d3ee', ghostMode: true }
        })
      });
      expect(preview.status).toBe(200);
      const previewEvent = await waitForEvent(
        events,
        (event) => event.type === 'feed_preview' && event.profileId === 'yt'
      );
      expect(previewEvent.chatFeedPopup.fontSize).toBe(23);
      expect(previewEvent.chatFeedPopup.accentColor).toBe('#22d3ee');
      expect(previewEvent.chatFeedPopup.ghostMode).toBe(true);
      expect(previewEvent.chatFeedPopup.name).toBeUndefined();
      expect(previewEvent.feedCss).toContain('font-size: 23px');
      expect(events.find((event) => event.type === 'feed_preview' && !event.profileId)).toBeUndefined();

      const stateAfterPreview = await fetch(`${base}/api/state`).then((res) => res.json());
      expect(stateAfterPreview.settings.chatFeedProfiles[0].settings.fontSize).toBe(19);
      expect(stateAfterPreview.settings.chatFeedPopup.fontSize).toBe(DEFAULT_CHAT_FEED_POPUP.fontSize);

      const missingPreview = await fetch(`${base}/api/chat-feed-preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: 'missing', chatFeedPopup: { fontSize: 21 } })
      });
      expect(missingPreview.status).toBe(404);

      const revert = await fetch(`${base}/api/chat-feed-preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: 'yt', chatFeedPopup: null })
      });
      expect(revert.status).toBe(200);
      const reverted = await revert.json();
      expect(reverted.chatFeedPopup.fontSize).toBe(19);
      expect(reverted.chatFeedPopup.accentColor).toBe(DEFAULT_CHAT_FEED_POPUP.accentColor);

      const persisted = await fetch(`${base}/api/state`).then((res) => res.json());
      expect(persisted.settings.chatFeedProfiles[0].settings.layout).toBe('combined');
    } finally {
      ws.close();
      await srv.close();
    }
  });

  it('sanitizes, exports and imports appearance JSON without leaking protected fields', async () => {
    const pinned: any = {
      ...DEFAULT_PINNED_CHAT,
      backgroundColor: '#123456',
      fontSize: 18,
      shortcut: 'Ctrl+Alt+M',
      lockShortcut: 'Ctrl+Alt+L',
      findShortcut: 'Ctrl+Alt+P',
      findUsesFeedShortcut: true,
      locked: true
    };
    const feed: any = {
      ...DEFAULT_CHAT_FEED_POPUP,
      backgroundColor: '#654321',
      fontSize: 16,
      shortcut: 'Alt+N',
      lockShortcut: 'Alt+Shift+L',
      opacityShortcut: 'Alt+O',
      ghostShortcut: 'Alt+G',
      locked: true,
      alwaysOnTop: false,
      ghostMode: true,
      keywords: ['secret'],
      keywordFilterEnabled: true,
      mentionsOnly: true
    };
    const exported = buildAppearanceExport(pinned, feed, '2026-01-01T00:00:00.000Z');
    expect(exported.format).toBe(APPEARANCE_EXPORT_FORMAT);
    expect(exported.version).toBe(APPEARANCE_EXPORT_VERSION);
    expect(exported.exportedAt).toBe('2026-01-01T00:00:00.000Z');
    expect(exported.pinnedChat.backgroundColor).toBe('#123456');
    expect(exported.chatFeedPopup.backgroundColor).toBe('#654321');
    for (const key of ['shortcut', 'lockShortcut', 'findShortcut', 'findUsesFeedShortcut', 'locked']) {
      expect(exported.pinnedChat).not.toHaveProperty(key);
    }
    for (const key of [
      'shortcut',
      'lockShortcut',
      'opacityShortcut',
      'ghostShortcut',
      'locked',
      'alwaysOnTop',
      'ghostMode',
      'keywords',
      'keywordFilterEnabled',
      'mentionsOnly'
    ]) {
      expect(exported.chatFeedPopup).not.toHaveProperty(key);
    }
    expect(Object.keys(exported.pinnedChat).sort()).toEqual([...PINNED_APPEARANCE_KEYS].sort());
    expect(Object.keys(exported.chatFeedPopup).sort()).toEqual(
      [...CHAT_FEED_APPEARANCE_KEYS].sort()
    );

    const serialized = serializeAppearanceExport(pinned, feed, '2026-01-01T00:00:00.000Z');
    expect(serialized.endsWith('\n')).toBe(true);
    const parsed = parseAppearanceExport(serialized);
    expect(parsed.pinnedChat?.backgroundColor).toBe('#123456');
    expect(parsed.chatFeedPopup?.fontSize).toBe(16);

    const malicious = parseAppearanceExport({
      format: APPEARANCE_EXPORT_FORMAT,
      version: APPEARANCE_EXPORT_VERSION,
      pinnedChat: {
        fontSize: 999,
        backgroundColor: 'not-a-color',
        shortcut: 'Alt+Z',
        locked: true
      },
      chatFeedPopup: {
        fontSize: 2,
        alwaysOnTop: true,
        locked: true,
        ghostMode: true,
        keywords: ['leak'],
        opacityShortcut: 'Alt+Q',
        layout: 'split'
      }
    });
    expect(malicious.pinnedChat?.fontSize).toBe(28);
    expect(malicious.pinnedChat?.backgroundColor).toBe(DEFAULT_PINNED_CHAT.backgroundColor);
    expect(malicious.pinnedChat).not.toHaveProperty('shortcut');
    expect(malicious.pinnedChat).not.toHaveProperty('locked');
    expect(malicious.chatFeedPopup?.fontSize).toBe(9);
    expect(malicious.chatFeedPopup).not.toHaveProperty('alwaysOnTop');
    expect(malicious.chatFeedPopup).not.toHaveProperty('locked');
    expect(malicious.chatFeedPopup).not.toHaveProperty('ghostMode');
    expect(malicious.chatFeedPopup).not.toHaveProperty('keywords');
    expect(malicious.chatFeedPopup).not.toHaveProperty('opacityShortcut');
    expect(malicious.chatFeedPopup?.layout).toBe('split');

    const applied = applyImportedAppearance(
      pinned,
      feed,
      { pinnedChat: { backgroundColor: '#abcdef', locked: true as any }, chatFeedPopup: { accentColor: '#ff00aa' } }
    );
    expect(applied.pinnedChat.backgroundColor).toBe('#abcdef');
    expect(applied.pinnedChat.shortcut).toBe('Ctrl+Alt+M');
    expect(applied.pinnedChat.locked).toBe(true);
    expect(applied.chatFeedPopup.accentColor).toBe('#ff00aa');
    expect(applied.chatFeedPopup.shortcut).toBe('Alt+N');
    expect(applied.chatFeedPopup.ghostMode).toBe(true);
    expect(applied.chatFeedPopup.keywords).toEqual(['secret']);
    expect(applied.chatFeedPopup.alwaysOnTop).toBe(false);

    expect(() => parseAppearanceExport('')).toThrow('empty');
    expect(() => parseAppearanceExport('{bad json')).toThrow('not valid JSON');
    expect(() => parseAppearanceExport('[]')).toThrow('JSON object');
    expect(() => parseAppearanceExport({ format: 'other', pinnedChat: {} })).toThrow('format');
    expect(() =>
      parseAppearanceExport({ format: APPEARANCE_EXPORT_FORMAT, version: 2, pinnedChat: {} })
    ).toThrow('version');
    expect(() =>
      parseAppearanceExport({ format: APPEARANCE_EXPORT_FORMAT, version: 1 })
    ).toThrow('no pinned chat or chat feed theme');

    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-enhance-'));
    tempDirs.push(dir);
    const hub = makeHub(dir);
    const { srv, base } = await startServer(hub);
    try {
      const setup = await fetch(`${base}/api/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinnedChat: pinned, chatFeedPopup: feed })
      });
      expect(setup.status).toBe(200);
      const exportResponse = await fetch(`${base}/api/appearance/export`);
      expect(exportResponse.status).toBe(200);
      expect(exportResponse.headers.get('content-disposition')).toContain(
        'chummy-appearance.json'
      );
      const exportBody = await exportResponse.json();
      expect(exportBody.format).toBe(APPEARANCE_EXPORT_FORMAT);
      expect(exportBody.version).toBe(APPEARANCE_EXPORT_VERSION);
      expect(exportBody.pinnedChat.backgroundColor).toBe('#123456');
      expect(exportBody.pinnedChat).not.toHaveProperty('shortcut');
      expect(exportBody.chatFeedPopup).not.toHaveProperty('keywords');
      expect(exportBody.chatFeedPopup).not.toHaveProperty('alwaysOnTop');

      const importResponse = await fetch(`${base}/api/appearance/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appearance: {
            format: APPEARANCE_EXPORT_FORMAT,
            version: APPEARANCE_EXPORT_VERSION,
            pinnedChat: { backgroundColor: '#0f0f0f', shortcut: 'Alt+X' },
            chatFeedPopup: { accentColor: '#00ffaa', ghostMode: false, locked: false }
          }
        })
      });
      expect(importResponse.status).toBe(200);
      const imported = await importResponse.json();
      expect(imported.ok).toBe(true);
      expect(imported.imported).toEqual({ pinnedChat: true, chatFeedPopup: true });
      expect(imported.settings.pinnedChat.backgroundColor).toBe('#0f0f0f');
      expect(imported.settings.pinnedChat.shortcut).toBe('Ctrl+Alt+M');
      expect(imported.settings.pinnedChat.locked).toBe(true);
      expect(imported.settings.chatFeedPopup.accentColor).toBe('#00ffaa');
      expect(imported.settings.chatFeedPopup.shortcut).toBe('Alt+N');
      expect(imported.settings.chatFeedPopup.ghostMode).toBe(true);
      expect(imported.settings.chatFeedPopup.keywords).toEqual(['secret']);
      expect(imported.settings.chatFeedPopup.alwaysOnTop).toBe(false);

      const invalidImport = await fetch(`${base}/api/appearance/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appearance: '{bad json' })
      });
      expect(invalidImport.status).toBe(400);
    } finally {
      await srv.close();
    }
  });

  it('persists chat feed mode and profiles through the config store and settings API', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-enhance-'));
    tempDirs.push(dir);
    const hub = makeHub(dir);
    await hub.init(false);
    const updated = await hub.updateSettings({
      chatFeedMode: 'all',
      chatFeedProfiles: [
        { id: 'a', name: 'Alpha', mode: 'live', channels: ['yt-1'], settings: { fontSize: 18 } },
        { id: 'a', name: 'Duplicate', mode: 'bad' as any, channels: ['yt-1', 'yt-1'] }
      ] as any
    });
    expect(updated.chatFeedMode).toBe('all');
    expect(updated.chatFeedProfiles.map((profile) => profile.id)).toEqual(['a', 'a-2']);
    expect(updated.chatFeedProfiles[1].mode).toBe('selected');
    expect(updated.chatFeedProfiles[1].channels).toEqual(['yt-1']);
    expect(updated.chatFeedProfiles[0].settings.fontSize).toBe(18);
    await hub.persistNow();

    const reloaded = await new ConfigStore(path.join(dir, 'config.json')).load();
    expect(reloaded.settings.chatFeedMode).toBe('all');
    expect(reloaded.settings.chatFeedProfiles.map((profile) => profile.id)).toEqual(['a', 'a-2']);
    const { srv, base } = await startServer(hub);
    try {
      const state = await fetch(`${base}/api/state`).then((res) => res.json());
      expect(state.settings.chatFeedMode).toBe('all');
      const feedHtml = await fetch(`${base}/feed`).then((res) => res.text());
      expect(feedHtml).toContain('"mode":"all"');
      expect(feedHtml).toContain('"profileId":""');
      expect(feedHtml).toContain('"profileName":"Default feed"');
    } finally {
      await srv.close();
    }
  });
});

describe('Feed enhancement UI and Tauri wiring', () => {
  it('wires settings controls, dashboard shortcuts and profile opening', async () => {
    const root = process.cwd();
    const settingsModal = await fs.readFile(
      path.join(root, 'src/client/components/SettingsModal.tsx'),
      'utf8'
    );
    const app = await fs.readFile(path.join(root, 'src/client/App.tsx'), 'utf8');
    const styles = await fs.readFile(path.join(root, 'src/client/styles.css'), 'utf8');

    for (const label of [
      'Keywords, mentions &amp; filters',
      'Layout &amp; ghost mode',
      'Cycle opacity shortcut',
      'Toggle ghost mode shortcut',
      'Appearance presets (JSON)',
      'Feed windows &amp; profiles',
      'Profile name',
      'Open feed',
      'Split YouTube / Twitch columns',
      'Ghost mode'
    ]) {
      expect(settingsModal).toContain(label);
    }
    expect(settingsModal).toContain('sanitizeKeywordList');
    expect(settingsModal).toContain('sanitizeChatFeedProfiles');
    expect(settingsModal).toContain('/api/appearance/export');
    expect(settingsModal).toContain('/api/appearance/import');
    expect(settingsModal).toContain('onOpenFeedProfile');
    expect(settingsModal).toContain('onPreviewChatFeed(normalizeFeedPopup(chatFeedPopup), profileId)');
    expect(settingsModal).toContain('chummy-appearance.json');

    expect(app).toContain('DEFAULT_CHAT_FEED_OPACITY_SHORTCUT');
    expect(app).toContain('DEFAULT_CHAT_FEED_GHOST_SHORTCUT');
    expect(app).toContain('cycleFeedOpacity');
    expect(app).toContain("invoke('open_chat_feed_profile'");
    expect(app).toContain('/feed${query}');
    expect(app).toContain('/api/chat-feed-preview');
    expect(app).toContain('feedOpacityShortcut');
    expect(app).toContain('feedGhostShortcut');
    expect(app).toContain('onApplyImportedSettings');

    expect(styles).toContain('.feed-profile-list');
    expect(styles).toContain('.feed-profile-card');
    expect(styles).toContain('.feed-keyword-input');
  });

  it('wires Tauri profile windows, per-window locks, hotkeys and controller UI', async () => {
    const root = process.cwd();
    const rust = await fs.readFile(path.join(root, 'src-tauri/src/main.rs'), 'utf8');
    const buildRs = await fs.readFile(path.join(root, 'src-tauri/build.rs'), 'utf8');
    const controller = await fs.readFile(
      path.join(root, 'src-tauri/frontend/index.html'),
      'utf8'
    );
    const capabilities = JSON.parse(
      await fs.readFile(path.join(root, 'src-tauri/capabilities/default.json'), 'utf8')
    );

    expect(rust).toContain('DEFAULT_CHAT_FEED_OPACITY_SHORTCUT');
    expect(rust).toContain('DEFAULT_CHAT_FEED_GHOST_SHORTCUT');
    expect(rust).toContain('fn is_feed_window_label');
    expect(rust).toContain('fn feed_profile_slug');
    expect(rust).toContain('format!("feed-{id}")');
    expect(rust).toContain('async fn open_chat_feed_profile');
    expect(rust).toContain('async fn summon_chat_feed_profile');
    expect(rust).toContain('format!("&profile={id}")');
    expect(rust).toContain('feed-webview-{id}');
    expect(rust).toMatch(/struct FeedLockState \{\s*locked: Mutex<HashMap<String, bool>>/);
    expect(rust).toContain('set_feed_window_locked');
    expect(rust).toContain('feed_window_locked');
    expect(rust).toContain('apply_feed_lock_state');
    expect(rust).toMatch(
      /fn toggle_feed_lock_global[\s\S]*?app\s*\.webview_windows\(\)[\s\S]*?is_feed_window_label\(label\)[\s\S]*?\/api\/feed-profiles\/\{profile_id\}[\s\S]*?set_feed_window_locked\(&app, &label, next\)/
    );
    expect(rust).toContain('cycle_feed_opacity_global');
    expect(rust).toContain('toggle_feed_ghost_global');
    expect(rust).toContain('window.chummyFeedCycleOpacity && window.chummyFeedCycleOpacity();');
    expect(rust).toContain('window.chummyFeedToggleGhost && window.chummyFeedToggleGhost();');
    expect(rust).toContain('feed_opacity_shortcut');
    expect(rust).toContain('feed_ghost_shortcut');
    expect(rust).toContain('chatFeedProfiles');
    expect(rust).toContain('"feedProfiles": feed_profiles');
    expect(rust).toContain('"opacityShortcut"');
    expect(rust).toContain('"ghostShortcut"');
    expect(rust).toContain('http_patch_json');

    for (const command of ['open_chat_feed_profile', 'summon_chat_feed_profile']) {
      expect(buildRs).toContain(`"${command}"`);
      const permission = await fs.readFile(
        path.join(root, 'src-tauri/permissions/autogenerated', `${command}.toml`),
        'utf8'
      );
      expect(permission).toContain(`allow-${command.replace(/_/g, '-')}`);
    }
    expect(capabilities.windows).toContain('feed-*');
    expect(capabilities.permissions).toContain('allow-open-chat-feed-profile');
    expect(capabilities.permissions).toContain('allow-summon-chat-feed-profile');

    expect(controller).toContain("runAction('open_chat_feed_profile'");
    expect(controller).toContain('feedProfiles');
    expect(controller).toContain('feedProfilesCard');
    expect(controller).toContain('data-profile-id');
    expect(controller).toContain('profileId: profile.id');
    expect(controller).toContain('feedOpacityShortcut');
    expect(controller).toContain('feedGhostShortcut');
    expect(controller).toContain('feedOpacityShortcutLabel');
    expect(controller).toContain('feedGhostShortcutLabel');
    expect(controller).not.toContain('\ufffd');
  });
});
