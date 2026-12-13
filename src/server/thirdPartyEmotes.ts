import { ChatSegment } from '../shared/types.js';
import { isAllowedFetchUrl, sanitizeImageUrl } from './security.js';

export type EmoteMap = Map<string, string>;

export function parseSevenTvEmoteSet(payload: any): EmoteMap {
  const map: EmoteMap = new Map();
  const emotes: any[] = payload?.emotes || payload?.emote_set?.emotes || [];
  if (!Array.isArray(emotes)) return map;

  for (const e of emotes) {
    const name = e?.name;
    const hostUrl = e?.data?.host?.url;
    if (typeof name !== 'string' || typeof hostUrl !== 'string') continue;
    const normalizedBase = hostUrl.startsWith('//') ? `https:${hostUrl}` : hostUrl;
    const files: any[] = e?.data?.host?.files || [];
    const preferred =
      files.find((f) => f?.name === '2x.webp') ||
      files.find((f) => f?.name === '1x.webp') ||
      files.find((f) => f?.name === '2x.png') ||
      files[0];
    const fileName = preferred?.name || '1x.webp';
    const safe = sanitizeImageUrl(`${normalizedBase}/${fileName}`);
    if (safe) map.set(name, safe);
  }
  return map;
}

export function parseBttvEmotes(payload: any): EmoteMap {
  const map: EmoteMap = new Map();
  const list: any[] = Array.isArray(payload)
    ? payload
    : [...(payload?.channelEmotes || []), ...(payload?.sharedEmotes || [])];

  for (const e of list) {
    if (typeof e?.code !== 'string' || typeof e?.id !== 'string') continue;
    const safe = sanitizeImageUrl(`https://cdn.betterttv.net/emote/${encodeURIComponent(e.id)}/2x`);
    if (safe) map.set(e.code, safe);
  }
  return map;
}

export function parseFfzEmotes(payload: any): EmoteMap {
  const map: EmoteMap = new Map();
  const sets = payload?.sets;
  if (!sets || typeof sets !== 'object') return map;

  for (const setObj of Object.values(sets) as any[]) {
    const emoticons: any[] = setObj?.emoticons || [];
    for (const e of emoticons) {
      if (typeof e?.name !== 'string' || !e?.urls) continue;
      const rawUrl = e.urls['2'] || e.urls['1'] || Object.values(e.urls)[0];
      if (typeof rawUrl !== 'string') continue;
      const normalized = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl;
      const safe = sanitizeImageUrl(normalized);
      if (safe) map.set(e.name, safe);
    }
  }
  return map;
}

export function applyThirdPartyEmotes(segments: ChatSegment[], emotes: EmoteMap): ChatSegment[] {
  if (emotes.size === 0) return segments;
  const out: ChatSegment[] = [];

  for (const seg of segments) {
    if (seg.type !== 'text') {
      out.push(seg);
      continue;
    }

    const tokens = seg.text.split(/(\s+)/);
    let textBuffer = '';

    for (const tok of tokens) {
      if (!tok) continue;
      if (/^\s+$/.test(tok)) {
        textBuffer += tok;
        continue;
      }

      const url = emotes.get(tok);
      if (url) {
        if (textBuffer) {
          out.push({ type: 'text', text: textBuffer });
          textBuffer = '';
        }
        out.push({ type: 'emote', name: tok, url });
      } else {
        textBuffer += tok;
      }
    }

    if (textBuffer) {
      out.push({ type: 'text', text: textBuffer });
    }
  }

  return out;
}

async function fetchJsonSafe(url: string): Promise<any | null> {
  if (!isAllowedFetchUrl(url)) return null;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Chummy/1.0' },
      signal: AbortSignal.timeout(4500)
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export class ThirdPartyEmoteCache {
  private globalEmotes: EmoteMap = new Map();
  private globalLoaded = false;
  private globalLoading: Promise<void> | null = null;
  private channelEmotes = new Map<string, EmoteMap>();

  public async ensureGlobalLoaded(): Promise<EmoteMap> {
    if (this.globalLoaded) return this.globalEmotes;
    if (this.globalLoading) {
      await this.globalLoading;
      return this.globalEmotes;
    }

    this.globalLoading = (async () => {
      const [sevenTv, bttv, ffz] = await Promise.all([
        fetchJsonSafe('https://7tv.io/v3/emote-sets/global'),
        fetchJsonSafe('https://api.betterttv.net/3/cached/emotes/global'),
        fetchJsonSafe('https://api.frankerfacez.com/v1/set/global')
      ]);

      const merged: EmoteMap = new Map();
      for (const [k, v] of parseFfzEmotes(ffz)) merged.set(k, v);
      for (const [k, v] of parseBttvEmotes(bttv)) merged.set(k, v);
      for (const [k, v] of parseSevenTvEmoteSet(sevenTv)) merged.set(k, v);
      this.globalEmotes = merged;
      this.globalLoaded = true;
    })();

    await this.globalLoading;
    return this.globalEmotes;
  }

  public async loadChannelEmotes(twitchUserId: string): Promise<EmoteMap> {
    if (!/^\d+$/.test(twitchUserId)) {
      return await this.ensureGlobalLoaded();
    }
    const existing = this.channelEmotes.get(twitchUserId);
    if (existing) return existing;

    const [globals, sevenTv, bttv, ffz] = await Promise.all([
      this.ensureGlobalLoaded(),
      fetchJsonSafe(`https://7tv.io/v3/users/twitch/${twitchUserId}`),
      fetchJsonSafe(`https://api.betterttv.net/3/cached/users/twitch/${twitchUserId}`),
      fetchJsonSafe(`https://api.frankerfacez.com/v1/room/id/${twitchUserId}`)
    ]);

    const merged: EmoteMap = new Map(globals);
    for (const [k, v] of parseFfzEmotes(ffz)) merged.set(k, v);
    for (const [k, v] of parseBttvEmotes(bttv)) merged.set(k, v);
    for (const [k, v] of parseSevenTvEmoteSet(sevenTv)) merged.set(k, v);
    this.channelEmotes.set(twitchUserId, merged);
    return merged;
  }

  public getEmotesForUser(twitchUserId: string | null): EmoteMap {
    if (twitchUserId && this.channelEmotes.has(twitchUserId)) {
      return this.channelEmotes.get(twitchUserId)!;
    }
    return this.globalEmotes;
  }
}
