import { describe, expect, it } from 'vitest';
import {
  buildYouTubeLiveUrl,
  buildYouTubeStreamsUrl,
  parseChannelInput
} from '../src/server/channelParser.js';
import {
  isAllowedFetchUrl,
  sanitizeCustomCss,
  sanitizeImageUrl
} from '../src/server/security.js';

describe('parseChannelInput', () => {
  it('parses YouTube @handles and URLs without sign-in', () => {
    expect(parseChannelInput('@LofiGirl')).toEqual({
      platform: 'youtube',
      kind: 'handle',
      handleOrLogin: '@LofiGirl',
      pinnedVideoId: null,
      displayName: '@LofiGirl'
    });

    expect(parseChannelInput('https://www.youtube.com/@SecondYouTube/live')).toMatchObject({
      platform: 'youtube',
      kind: 'handle',
      handleOrLogin: '@SecondYouTube',
      pinnedVideoId: null
    });

    expect(parseChannelInput('https://www.youtube.com/channel/UCUCSJ4gkG7b3z8k_0s8c8_w')).toMatchObject({
      platform: 'youtube',
      kind: 'channel_id',
      handleOrLogin: 'UCUCSJ4gkG7b3z8k_0s8c8_w'
    });

    expect(parseChannelInput('https://www.youtube.com/watch?v=4t4AQ15yj1M')).toMatchObject({
      platform: 'youtube',
      kind: 'video_id',
      handleOrLogin: '4t4AQ15yj1M',
      pinnedVideoId: '4t4AQ15yj1M'
    });

    expect(parseChannelInput('https://youtu.be/4t4AQ15yj1M')).toMatchObject({
      platform: 'youtube',
      kind: 'video_id',
      pinnedVideoId: '4t4AQ15yj1M'
    });
  });

  it('parses Twitch logins and URLs', () => {
    expect(parseChannelInput('Shroud')).toEqual({
      platform: 'twitch',
      kind: 'twitch_login',
      handleOrLogin: 'shroud',
      pinnedVideoId: null,
      displayName: 'shroud'
    });

    expect(parseChannelInput('https://www.twitch.tv/lofi_girl')).toEqual({
      platform: 'twitch',
      kind: 'twitch_login',
      handleOrLogin: 'lofi_girl',
      pinnedVideoId: null,
      displayName: 'lofi_girl'
    });
  });

  it('rejects Kick URLs and platform hints now that Kick is disabled', () => {
    expect(() => parseChannelInput('https://kick.com/xqc')).toThrow();
    expect(() => parseChannelInput('https://www.kick.com/trainwreckstv/chat')).toThrow();
    expect(() => parseChannelInput('KickStreamer', 'kick' as never)).toThrow();
  });

  it('rejects TikTok URLs and platform hints now that TikTok is disabled', () => {
    expect(() => parseChannelInput('https://www.tiktok.com/@uyen.ii/live')).toThrow();
    expect(() => parseChannelInput('uyen.ii', 'tiktok' as never)).toThrow();
  });

  it('respects YouTube platform hint for bare handles', () => {
    expect(parseChannelInput('MySecondYT', 'youtube')).toMatchObject({
      platform: 'youtube',
      kind: 'handle',
      handleOrLogin: '@MySecondYT'
    });
  });

  it('rejects unsupported hosts and empty inputs', () => {
    expect(() => parseChannelInput('')).toThrow();
    expect(() => parseChannelInput('https://example.com/user')).toThrow();
  });

  it('builds valid YouTube live and streams URLs', () => {
    expect(buildYouTubeLiveUrl('@LofiGirl', null)).toBe('https://www.youtube.com/@LofiGirl/live');
    expect(buildYouTubeLiveUrl('@LofiGirl', '4t4AQ15yj1M')).toBe(
      'https://www.youtube.com/watch?v=4t4AQ15yj1M'
    );
    expect(buildYouTubeStreamsUrl('@LofiGirl')).toBe('https://www.youtube.com/@LofiGirl/streams');
  });
});

describe('security helpers', () => {
  it('allows only supported platform HTTPS fetch URLs', () => {
    expect(isAllowedFetchUrl('https://www.youtube.com/@LofiGirl/live')).toBe(true);
    expect(isAllowedFetchUrl('https://gql.twitch.tv/gql')).toBe(true);
    expect(isAllowedFetchUrl('https://www.tiktok.com/api-live/user/room/?aid=1988')).toBe(false);
    expect(isAllowedFetchUrl('https://kick.com/api/v2/channels/xqc')).toBe(false);
    expect(isAllowedFetchUrl('https://web.kick.com/api/v1/realtime/connection')).toBe(false);
    expect(isAllowedFetchUrl('http://127.0.0.1:8080/internal')).toBe(false);
    expect(isAllowedFetchUrl('https://169.254.169.254/latest/meta-data')).toBe(false);
  });

  it('filters image URLs and escapes closing style tags in CSS', () => {
    expect(sanitizeImageUrl('https://yt4.ggpht.com/abc=s32')).toBe('https://yt4.ggpht.com/abc=s32');
    expect(sanitizeImageUrl('https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/1.0')).toBeTruthy();
    expect(sanitizeImageUrl('https://files.kick.com/emotes/123/fullsize')).toBeUndefined();
    expect(
      sanitizeImageUrl('https://p16-webcast.tiktokcdn.com/webcast-va/badge.png')
    ).toBeUndefined();
    expect(sanitizeImageUrl('javascript:alert(1)')).toBeUndefined();
    expect(sanitizeImageUrl('https://evil.example/a.png')).toBeUndefined();
    expect(sanitizeCustomCss('body{}</style><script>alert(1)</script>')).not.toContain('</style>');
  });
});
