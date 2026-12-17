import { Platform } from '../shared/types.js';
import { isSupportedPlatform } from '../shared/platforms.js';

export interface ParsedChannelInput {
  platform: Platform;
  kind: 'handle' | 'channel_id' | 'video_id' | 'custom_path' | 'twitch_login';
  handleOrLogin: string;
  pinnedVideoId: string | null;
  displayName: string;
}

const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_CHANNEL_ID_RE = /^UC[a-zA-Z0-9_-]{20,24}$/;
const YOUTUBE_HANDLE_RE = /^@[a-zA-Z0-9._-]{2,40}$/;
const TWITCH_LOGIN_RE = /^[a-zA-Z0-9_]{2,25}$/;

export function parseChannelInput(rawInput: string, platformHint?: Platform): ParsedChannelInput {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Channel name or URL is required.');
  }
  if (platformHint !== undefined && !isSupportedPlatform(platformHint)) {
    throw new Error('Unsupported platform. Choose YouTube or Twitch.');
  }

  // Handle URLs directly
  if (
    /^https?:\/\//i.test(trimmed) ||
    /^(?:www\.|m\.)?(?:youtube\.com|youtu\.be|twitch\.tv)\//i.test(trimmed)
  ) {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    let url: URL;
    try {
      url = new URL(normalized);
    } catch {
      throw new Error('Invalid channel URL.');
    }

    const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    const parts = url.pathname.split('/').filter(Boolean);

    if (host === 'youtu.be') {
      const vid = parts[0] || '';
      if (!YOUTUBE_VIDEO_ID_RE.test(vid)) {
        throw new Error('Invalid youtu.be video ID.');
      }
      return {
        platform: 'youtube',
        kind: 'video_id',
        handleOrLogin: vid,
        pinnedVideoId: vid,
        displayName: `YouTube (${vid})`
      };
    }

    if (host === 'youtube.com') {
      if (url.pathname === '/watch') {
        const vid = url.searchParams.get('v') || '';
        if (!YOUTUBE_VIDEO_ID_RE.test(vid)) {
          throw new Error('Invalid YouTube watch video ID.');
        }
        return {
          platform: 'youtube',
          kind: 'video_id',
          handleOrLogin: vid,
          pinnedVideoId: vid,
          displayName: `YouTube (${vid})`
        };
      }

      if (parts[0] === 'live' && parts[1] && YOUTUBE_VIDEO_ID_RE.test(parts[1])) {
        return {
          platform: 'youtube',
          kind: 'video_id',
          handleOrLogin: parts[1],
          pinnedVideoId: parts[1],
          displayName: `YouTube (${parts[1]})`
        };
      }

      if (parts[0] === 'channel' && parts[1] && YOUTUBE_CHANNEL_ID_RE.test(parts[1])) {
        return {
          platform: 'youtube',
          kind: 'channel_id',
          handleOrLogin: parts[1],
          pinnedVideoId: null,
          displayName: parts[1]
        };
      }

      if (parts[0] && parts[0].startsWith('@') && YOUTUBE_HANDLE_RE.test(parts[0])) {
        return {
          platform: 'youtube',
          kind: 'handle',
          handleOrLogin: parts[0],
          pinnedVideoId: null,
          displayName: parts[0]
        };
      }

      if ((parts[0] === 'c' || parts[0] === 'user') && parts[1]) {
        const slug = parts[1].replace(/[^a-zA-Z0-9._-]/g, '');
        if (!slug) throw new Error('Invalid YouTube channel path.');
        return {
          platform: 'youtube',
          kind: 'custom_path',
          handleOrLogin: `${parts[0]}/${slug}`,
          pinnedVideoId: null,
          displayName: slug
        };
      }

      throw new Error('Unsupported YouTube URL. Use @handle, /channel/UC..., or /watch?v=...');
    }

    if (host === 'twitch.tv') {
      const login = (parts[0] || '').toLowerCase();
      if (!TWITCH_LOGIN_RE.test(login)) {
        throw new Error('Invalid Twitch channel name in URL.');
      }
      return {
        platform: 'twitch',
        kind: 'twitch_login',
        handleOrLogin: login,
        pinnedVideoId: null,
        displayName: login
      };
    }

    throw new Error('Only YouTube and Twitch channels are supported.');
  }

  // Handle explicit platform hints for bare identifiers
  if (trimmed.startsWith('@')) {
    if (!YOUTUBE_HANDLE_RE.test(trimmed)) {
      throw new Error('Invalid YouTube @handle format.');
    }
    return {
      platform: 'youtube',
      kind: 'handle',
      handleOrLogin: trimmed,
      pinnedVideoId: null,
      displayName: trimmed
    };
  }

  if (YOUTUBE_CHANNEL_ID_RE.test(trimmed)) {
    return {
      platform: 'youtube',
      kind: 'channel_id',
      handleOrLogin: trimmed,
      pinnedVideoId: null,
      displayName: trimmed
    };
  }

  if (platformHint === 'youtube') {
    if (YOUTUBE_VIDEO_ID_RE.test(trimmed) && !TWITCH_LOGIN_RE.test(trimmed)) {
      return {
        platform: 'youtube',
        kind: 'video_id',
        handleOrLogin: trimmed,
        pinnedVideoId: trimmed,
        displayName: `YouTube (${trimmed})`
      };
    }
    const withAt = `@${trimmed.replace(/^@/, '')}`;
    if (!YOUTUBE_HANDLE_RE.test(withAt)) {
      throw new Error('Invalid YouTube handle.');
    }
    return {
      platform: 'youtube',
      kind: 'handle',
      handleOrLogin: withAt,
      pinnedVideoId: null,
      displayName: withAt
    };
  }

  // Default bare name or twitch hint
  const login = trimmed.toLowerCase();
  if (!TWITCH_LOGIN_RE.test(login)) {
    throw new Error('Invalid channel name. Use a @YouTubeHandle, URL, or Twitch username.');
  }
  return {
    platform: 'twitch',
    kind: 'twitch_login',
    handleOrLogin: login,
    pinnedVideoId: null,
    displayName: login
  };
}

export function buildYouTubeLiveUrl(handleOrLogin: string, pinnedVideoId: string | null): string {
  if (pinnedVideoId && YOUTUBE_VIDEO_ID_RE.test(pinnedVideoId)) {
    return `https://www.youtube.com/watch?v=${pinnedVideoId}`;
  }
  if (YOUTUBE_VIDEO_ID_RE.test(handleOrLogin) && !handleOrLogin.startsWith('UC') && !handleOrLogin.startsWith('@')) {
    return `https://www.youtube.com/watch?v=${handleOrLogin}`;
  }
  if (YOUTUBE_CHANNEL_ID_RE.test(handleOrLogin)) {
    return `https://www.youtube.com/channel/${handleOrLogin}/live`;
  }
  if (handleOrLogin.startsWith('@')) {
    return `https://www.youtube.com/${handleOrLogin}/live`;
  }
  if (handleOrLogin.startsWith('c/') || handleOrLogin.startsWith('user/')) {
    return `https://www.youtube.com/${handleOrLogin}/live`;
  }
  return `https://www.youtube.com/@${handleOrLogin.replace(/^@/, '')}/live`;
}

export function buildYouTubeStreamsUrl(handleOrLogin: string): string | null {
  if (YOUTUBE_CHANNEL_ID_RE.test(handleOrLogin)) {
    return `https://www.youtube.com/channel/${handleOrLogin}/streams`;
  }
  if (handleOrLogin.startsWith('@')) {
    return `https://www.youtube.com/${handleOrLogin}/streams`;
  }
  if (handleOrLogin.startsWith('c/') || handleOrLogin.startsWith('user/')) {
    return `https://www.youtube.com/${handleOrLogin}/streams`;
  }
  return null;
}
