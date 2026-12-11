import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ChatHub } from '../src/server/chatHub.js';
import { ConfigStore } from '../src/server/configStore.js';
import { createChummyServer } from '../src/server/index.js';
import {
  applyThirdPartyEmotes,
  parseBttvEmotes,
  parseFfzEmotes,
  parseSevenTvEmoteSet
} from '../src/server/thirdPartyEmotes.js';
import { compileOverlayDesignCss } from '../src/shared/overlayCssCompiler.js';
import {
  DEFAULT_OVERLAY_DESIGN,
  DEFAULT_ROLE_STYLES
} from '../src/shared/overlayPresets.js';
import { sanitizeSvgMarkup, svgToCssDataUri } from '../src/shared/svgSanitizer.js';

describe('SVG Sanitizer & Vector Data URI', () => {
  it('strips scripts, event handlers, and foreignObject while preserving safe vector geometry', () => {
    const dirty =
      '<svg viewBox="0 0 24 24" onload="alert(1)"><script>alert(2)</script><foreignObject><div>x</div></foreignObject><path d="M0 0L24 24" stroke="currentColor" onclick="evil()"/></svg>';
    const clean = sanitizeSvgMarkup(dirty, '#f59e0b');
    expect(clean).not.toContain('script');
    expect(clean).not.toContain('onload');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('foreignObject');
    expect(clean).toContain('stroke="#f59e0b"');
    expect(svgToCssDataUri(dirty, '#f59e0b')).toContain('data:image/svg+xml,');
  });

  it('rejects non-SVG input cleanly', () => {
    expect(sanitizeSvgMarkup('<div>not svg</div>')).toBe('');
  });
});

describe('Overlay CSS Compiler (Bubble Designer + Vector Placement)', () => {
  it('compiles speech bubble tails, asymmetric radii, split-pill layout, gradients, and vector placement', () => {
    const css = compileOverlayDesignCss({
      ...DEFAULT_OVERLAY_DESIGN,
      themeId: 'vtuber-pastel',
      anim: {
        ...DEFAULT_OVERLAY_DESIGN.anim,
        inAnimation: 'pop',
        inDurationMs: 220
      },
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'split-pill',
        fillMode: 'gradient',
        bgColor: '#1f2937',
        gradientColorEnd: '#0f172a',
        gradientAngle: 120,
        backdropBlur: 8,
        radiusTopLeft: 4,
        radiusTopRight: 18,
        radiusBottomRight: 18,
        radiusBottomLeft: 18,
        tailPosition: 'left-bottom',
        tailSize: 12
      },
      vector: {
        ...DEFAULT_OVERLAY_DESIGN.vector,
        enabled: true,
        presetId: 'crown-badge',
        target: 'message',
        anchor: 'top-right',
        condition: 'youtube',
        color: '#f59e0b',
        size: 28,
        offsetX: -8,
        offsetY: -10,
        rotation: 15,
        opacity: 0.9
      }
    });

    expect(css).toContain('border-radius: 4px 18px 18px 18px;');
    expect(css).toContain('linear-gradient(120deg,');
    expect(css).toContain('backdrop-filter: blur(8px);');
    expect(css).toContain('.chummy-message::before');
    expect(css).toContain('clip-path: polygon(100% 0, 0 100%, 100% 100%);');
    expect(css).toContain('.chummy-message[data-platform="youtube"]::after');
    expect(css).toContain('data:image/svg+xml,');
    expect(css).toContain('rotate(15deg)');
    expect(css).toContain('@keyframes chummy-in-pop');
  });

  it('places overlay-frame vectors on .chummy-overlay::before without colliding with bubble tails', () => {
    const css = compileOverlayDesignCss({
      ...DEFAULT_OVERLAY_DESIGN,
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        tailPosition: 'top-left'
      },
      vector: {
        ...DEFAULT_OVERLAY_DESIGN.vector,
        enabled: true,
        presetId: 'corner-bracket',
        target: 'overlay',
        anchor: 'bottom-left'
      }
    });

    expect(css).toContain('.chummy-message::before');
    expect(css).toContain('.chummy-overlay::before');
  });

  it('compiles custom In/Out animations, easings, stagger delay, and highlight effects', () => {
    const css = compileOverlayDesignCss({
      ...DEFAULT_OVERLAY_DESIGN,
      anim: {
        inAnimation: 'zoom-blur',
        inDurationMs: 360,
        inDistancePx: 28,
        inEasing: 'spring',
        outAnimation: 'blur-out',
        outDurationMs: 440,
        outDistancePx: 24,
        outEasing: 'snappy',
        staggerMs: 60,
        highlightEffect: 'shimmer-sweep',
        smoothExitCollapse: true
      }
    });

    expect(css).toContain('chummy-in-zoom-blur 360ms cubic-bezier(0.34, 1.56, 0.64, 1)');
    expect(css).toContain('--chummy-stagger-index, 0) * 60ms');
    expect(css).toContain('.chummy-message.is-exiting');
    expect(css).toContain('chummy-out-blur-out 440ms cubic-bezier(0.16, 1, 0.3, 1) forwards');
    expect(css).toContain('max-height: 0;');
    expect(css).toContain('.chummy-fx-layer::before');
    expect(css).toContain('@keyframes chummy-fx-shimmer');
  });

  it('compiles advanced highlight options and per-role visibility/style rules', () => {
    const css = compileOverlayDesignCss({
      ...DEFAULT_OVERLAY_DESIGN,
      highlight: {
        effect: 'rainbow-edge',
        repeatCount: '2',
        durationMs: 1400,
        intensity: 0.9,
        tintBubble: true,
        tintOpacity: 0.25,
        badgeStyle: 'glow'
      },
      roles: {
        ...DEFAULT_ROLE_STYLES,
        broadcaster: {
          ...DEFAULT_ROLE_STYLES.broadcaster,
          visible: true,
          showRoleTag: true,
          overrideNameColor: true,
          nameColor: '#fbbf24',
          overrideBorder: true,
          borderColor: '#f59e0b',
          borderWidth: 3,
          scale: 1.15
        },
        viewer: {
          ...DEFAULT_ROLE_STYLES.viewer,
          visible: false
        }
      }
    });

    expect(css).toContain('@keyframes chummy-fx-rainbow');
    expect(css).toContain('1400ms linear 2');
    expect(css).toContain('.chummy-message[data-is-broadcaster="true"]');
    expect(css).toContain('border: 3px solid #f59e0b;');
    expect(css).toContain('.chummy-message[data-role="viewer"] { display: none !important; }');
  });
});

describe('Third-party Twitch Emotes (7TV / BTTV / FFZ)', () => {
  it('parses 7TV, BTTV, FFZ payloads and replaces matching emote tokens in chat segments', () => {
    const sevenTv = parseSevenTvEmoteSet({
      emotes: [
        {
          name: 'catJAM',
          data: { host: { url: '//cdn.7tv.app/emote/abc', files: [{ name: '2x.webp' }] } }
        }
      ]
    });
    const bttv = parseBttvEmotes([{ id: 'bttv1', code: 'KEKW' }]);
    const ffz = parseFfzEmotes({
      sets: {
        '1': { emoticons: [{ name: 'PogU', urls: { '2': '//cdn.frankerfacez.com/emote/99/2' } }] }
      }
    });

    const combined = new Map([...ffz, ...bttv, ...sevenTv]);
    const out = applyThirdPartyEmotes(
      [{ type: 'text', text: 'hello catJAM KEKW PogU world' }],
      combined
    );

    expect(out.filter((s) => s.type === 'emote').map((s) => s.name)).toEqual([
      'catJAM',
      'KEKW',
      'PogU'
    ]);
  });
});

describe('Overhauled /overlay design persistence & sample burst API', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((d) => fs.rm(d, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it('persists Bubble/Vector design settings and renders them into /overlay', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-design-'));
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

      const patchRes = await fetch(`${baseUrl}/api/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          overlay: {
            direction: 'bottom',
            maxMessages: 30,
            fadeSeconds: 12,
            showPlatformBadge: true,
            showChannelTag: true,
            showBadges: true,
            showTimestamps: false,
            showAvatars: true,
            avatarSize: 28,
            avatarRadius: 8,
            design: {
              ...DEFAULT_OVERLAY_DESIGN,
              themeId: 'bubbles',
              anim: {
                ...DEFAULT_OVERLAY_DESIGN.anim,
                inAnimation: 'bounce',
                outAnimation: 'slide-right',
                outDurationMs: 380
              },
              bubble: {
                ...DEFAULT_OVERLAY_DESIGN.bubble,
                tailPosition: 'left-bottom',
                tailSize: 11
              },
              vector: {
                ...DEFAULT_OVERLAY_DESIGN.vector,
                enabled: true,
                presetId: 'wing-crest',
                target: 'message'
              },
              filters: {
                hideBots: true,
                botNames: 'nightbot',
                hideCommands: true,
                enableThirdPartyEmotes: true
              }
            },
            customCss: '.chummy-author { letter-spacing: 0.02em; }'
          }
        })
      });
      expect(patchRes.status).toBe(200);

      const burstRes = await fetch(`${baseUrl}/api/test-burst`, { method: 'POST' });
      expect(burstRes.status).toBe(201);
      const burstJson = (await burstRes.json()) as { messages: any[] };
      expect(burstJson.messages.length).toBeGreaterThanOrEqual(5);

      const overlayHtml = await (await fetch(`${baseUrl}/overlay`)).text();
      expect(overlayHtml).toContain('.chummy-message::before');
      expect(overlayHtml).toContain('.chummy-message::after');
      expect(overlayHtml).toContain('data:image/svg+xml,');
      expect(overlayHtml).toContain('"hideBots":true');
      expect(overlayHtml).toContain('"hideCommands":true');
      expect(overlayHtml).toContain('"fadeSeconds":12');
      expect(overlayHtml).toContain('"outAnimation":"slide-right"');
      expect(overlayHtml).toContain('.chummy-message.is-exiting');
      expect(overlayHtml).toContain('chummy-avatar-fallback');
      expect(overlayHtml).toContain('chummy-fx-layer');
      expect(overlayHtml).toContain('data-is-broadcaster');
      expect(overlayHtml).toContain('.chummy-author { letter-spacing: 0.02em; }');
    } finally {
      await srv.close();
    }
  });
});
