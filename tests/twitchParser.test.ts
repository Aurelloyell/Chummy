import { describe, expect, it } from 'vitest';
import {
  parseTwitchBroadcastBadges,
  parseTwitchGlobalBadges,
  parseTwitchGqlResponse,
  parseTwitchHtmlFallback,
  parseTwitchIrcLine
} from '../src/server/twitchMonitor.js';

describe('Twitch status and IRC parsers', () => {
  it('parses Twitch GQL live and offline responses', () => {
    const live = parseTwitchGqlResponse({
      data: {
        user: {
          id: '123',
          login: 'streamer',
          displayName: 'Streamer',
          profileImageURL: 'https://static-cdn.jtvnw.net/avatar.png',
          stream: {
            id: '999',
            title: 'Coding Live',
            viewersCount: 420,
            game: { name: 'Software and Game Development' }
          }
        }
      }
    });

    expect(live.exists).toBe(true);
    expect(live.isLive).toBe(true);
    expect(live.viewerCount).toBe(420);
    expect(live.streamTitle).toBe('Coding Live | Software and Game Development');

    const offline = parseTwitchGqlResponse({
      data: { user: { id: '123', login: 'streamer', displayName: 'Streamer', stream: null } }
    });
    expect(offline.exists).toBe(true);
    expect(offline.isLive).toBe(false);
  });

  it('parses Twitch HTML fallback', () => {
    const parsed = parseTwitchHtmlFallback(
      `<html><head><meta property="og:description" content="My Stream" /></head><body>${'x'.repeat(600)}"isLiveBroadcast":true</body></html>`
    );
    expect(parsed.exists).toBe(true);
    expect(parsed.isLive).toBe(true);
    expect(parsed.streamTitle).toBe('My Stream');
  });

  it('parses Twitch IRC PRIVMSG with badges, emotes, astral emoji offsets, bits, and deletions', () => {
    const channel = { id: 'tw-1', displayName: 'streamer', accentColor: '#7C3AED' };

    // "🔥 Kappa hello" -> 🔥 is 1 code point (0), space (1), Kappa (2-6)
    const priv = parseTwitchIrcLine(
      '@badge-info=;badges=moderator/1,subscriber/12;color=#1E90FF;display-name=ModUser;emotes=25:2-6;id=msg-42;tmi-sent-ts=1700000001000 :moduser!moduser@moduser.tmi.twitch.tv PRIVMSG #streamer :🔥 Kappa hello',
      channel
    );

    expect(priv?.type).toBe('message');
    if (priv?.type === 'message') {
      expect(priv.message.id).toBe('tw:msg-42');
      expect(priv.message.author).toBe('ModUser');
      expect(priv.message.badges.map((b) => b.role)).toEqual(['moderator', 'subscriber']);
      expect(priv.message.segments).toEqual([
        { type: 'text', text: '🔥 ' },
        {
          type: 'emote',
          name: 'Kappa',
          url: 'https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/1.0'
        },
        { type: 'text', text: ' hello' }
      ]);
    }

    const cheer = parseTwitchIrcLine(
      '@bits=500;display-name=CheerFan;id=msg-99 :cheerfan!c@c.tmi.twitch.tv PRIVMSG #streamer :Cheer500 hype',
      channel
    );
    expect(cheer?.type).toBe('message');
    if (cheer?.type === 'message') {
      expect(cheer.message.eventType).toBe('cheer');
      expect(cheer.message.highlightAmount).toBe('500 Bits');
    }

    const del = parseTwitchIrcLine(
      '@target-msg-id=msg-42 :tmi.twitch.tv CLEARMSG #streamer :bad',
      channel
    );
    expect(del).toEqual({
      type: 'delete_message',
      messageId: 'tw:msg-42',
      channelId: 'tw-1'
    });

    const ping = parseTwitchIrcLine('PING :tmi.twitch.tv', channel);
    expect(ping).toEqual({ type: 'ping', payload: ':tmi.twitch.tv' });
  });

  it('parses channel badge artwork and uses it for IRC badge versions', () => {
    const images = parseTwitchBroadcastBadges({
      data: {
        user: {
          broadcastBadges: [
            {
              id: 'sub-3000',
              setID: 'subscriber',
              version: '3000',
              imageURL: 'https://static-cdn.jtvnw.net/badges/v1/aaa/1',
              title: 'Subscriber'
            },
            {
              id: 'sub-3006',
              setID: 'subscriber',
              version: '3006',
              imageURL: 'https://static-cdn.jtvnw.net/badges/v1/bbb/1',
              title: '6-Month Subscriber'
            },
            {
              setID: 'subscriber',
              version: '3006',
              imageURL: 'https://evil.example/badge.png'
            }
          ]
        }
      }
    });

    expect(images.get('subscriber/3000')).toBe(
      'https://static-cdn.jtvnw.net/badges/v1/aaa/1'
    );
    expect(images.get('subscriber/3006')).toBe(
      'https://static-cdn.jtvnw.net/badges/v1/bbb/1'
    );
    expect(images.get('subscriber')).toBe('https://static-cdn.jtvnw.net/badges/v1/aaa/1');

    const channel = { id: 'tw-1', displayName: 'streamer', accentColor: '#7C3AED' };
    const message = parseTwitchIrcLine(
      '@badges=moderator/1,subscriber/3006;display-name=SubFan;id=msg-7 :subfan!s@s.tmi.twitch.tv PRIVMSG #streamer :hello',
      channel,
      undefined,
      images
    );

    expect(message?.type).toBe('message');
    if (message?.type === 'message') {
      expect(message.message.badges[1]).toMatchObject({
        role: 'subscriber',
        iconUrl: 'https://static-cdn.jtvnw.net/badges/v1/bbb/1'
      });
      expect(message.message.badges[0].iconUrl).toContain('data:image/svg+xml');
    }
  });

  it('parses global badge artwork and rejects untrusted image hosts', () => {
    const images = parseTwitchGlobalBadges([
      {
        set_id: 'moderator',
        versions: [
          {
            id: '1',
            image_url_1x: 'https://static-cdn.jtvnw.net/badges/v1/mod/1',
            image_url_2x: 'https://static-cdn.jtvnw.net/badges/v1/mod/2'
          }
        ]
      },
      {
        set_id: 'vip',
        versions: [
          { id: '1', image_url_1x: 'https://evil.example/badge.png' }
        ]
      },
      {
        set_id: 'staff',
        versions: [
          { id: '1', image_url_1x: 'https://static-cdn.jtvnw.net/badges/v1/staff/1' }
        ]
      }
    ]);

    expect(images.get('moderator/1')).toBe(
      'https://static-cdn.jtvnw.net/badges/v1/mod/1'
    );
    expect(images.get('moderator')).toBe(
      'https://static-cdn.jtvnw.net/badges/v1/mod/1'
    );
    expect(images.has('vip/1')).toBe(false);
    expect(images.get('staff/1')).toBe(
      'https://static-cdn.jtvnw.net/badges/v1/staff/1'
    );

    const channel = { id: 'tw-1', displayName: 'streamer', accentColor: '#7C3AED' };
    const message = parseTwitchIrcLine(
      '@badges=moderator/1,subscriber/9;display-name=ModFan;id=msg-8 :modfan!m@s.tmi.twitch.tv PRIVMSG #streamer :hello',
      channel,
      undefined,
      images
    );
    expect(message?.type).toBe('message');
    if (message?.type === 'message') {
      expect(message.message.badges[0].iconUrl).toBe(
        'https://static-cdn.jtvnw.net/badges/v1/mod/1'
      );
      expect(message.message.badges[1].iconUrl).toContain('data:image/svg+xml');
    }
  });
});
