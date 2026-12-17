import { describe, expect, it } from 'vitest';
import { parseTwitchChannelBadges } from '../src/server/twitchMonitor.js';
import { sanitizeHubUi } from '../src/shared/appearancePresets.js';
import {
  buildOverlayPresetFile,
  parseOverlayPresetFile
} from '../src/client/components/overlay/overlayPresetFile.js';
import { compileOverlayDesignCss } from '../src/shared/overlayCssCompiler.js';
import { DEFAULT_OVERLAY_DESIGN } from '../src/shared/overlayPresets.js';
import { sanitizeOverlayDesign, sanitizeVectors } from '../src/shared/overlaySanitize.js';
import { VectorLayerConfig } from '../src/shared/types.js';

describe('Overlay customization sanitizer', () => {
  it('clamps paint, pill, stripe, and vector fields', () => {
    const raw: any = {
      ...DEFAULT_OVERLAY_DESIGN,
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        fillMode: 'rainbow' as const,
        bgOpacity: 4,
        gradientAngle: 999,
        fillAnimated: true,
        fillAnimationSpeed: 0,
        borderMode: 'gradient' as const,
        borderColor: 'not-a-color',
        borderColor2: '#ABCDEF',
        borderColor3: '#123456',
        borderWidth: 99,
        borderOpacity: -1,
        borderAnimated: true,
        borderAnimationSpeed: 999,
        accentStripeMode: 'rainbow' as const,
        accentStripeWidth: 999,
        accentStripeColor2: '#00ff00',
        accentStripeAnimated: true,
        accentStripeAnimationSpeed: -5,
        metaBubbleRadiusTopLeft: -10,
        metaBubbleRadiusTopRight: 45,
        metaBubbleRadiusBottomRight: 1200,
        metaBubbleRadiusBottomLeft: 7,
        metaBubbleLayer: 'behind' as const
      },
      vectors: [
        {
          ...DEFAULT_OVERLAY_DESIGN.vector,
          id: 'star@bad!',
          enabled: true,
          presetId: 'crown-badge',
          target: 'overlay' as const,
          anchor: 'bottom-right' as const,
          colorLoopEnabled: true,
          colorLoopSpeed: 99,
          size: 999
        },
        {
          ...DEFAULT_OVERLAY_DESIGN.vector,
          id: 'second',
          presetId: 'not-a-preset',
          target: 'nope',
          anchor: 'nope'
        }
      ]
    };

    const design = sanitizeOverlayDesign(raw);
    expect(design.bubble.fillMode).toBe('rainbow');
    expect(design.bubble.bgOpacity).toBe(1);
    expect(design.bubble.gradientAngle).toBe(360);
    expect(design.bubble.fillAnimationSpeed).toBe(1);
    expect(design.bubble.borderMode).toBe('gradient');
    expect(design.bubble.borderColor).toBe(DEFAULT_OVERLAY_DESIGN.bubble.borderColor);
    expect(design.bubble.borderColor2).toBe('#abcdef');
    expect(design.bubble.borderWidth).toBe(12);
    expect(design.bubble.borderOpacity).toBe(0);
    expect(design.bubble.borderAnimationSpeed).toBe(60);
    expect(design.bubble.accentStripeWidth).toBe(24);
    expect(design.bubble.accentStripeAnimationSpeed).toBe(1);
    expect(design.bubble.metaBubbleRadiusTopLeft).toBe(0);
    expect(design.bubble.metaBubbleRadiusTopRight).toBe(45);
    expect(design.bubble.metaBubbleRadiusBottomRight).toBe(999);
    expect(design.bubble.metaBubbleRadiusBottomLeft).toBe(7);
    expect(design.bubble.metaBubbleLayer).toBe('behind');

    expect(design.vectors).toHaveLength(2);
    expect(design.vectors[0].id).toBe('starbad');
    expect(design.vectors[0].colorLoopEnabled).toBe(true);
    expect(design.vectors[0].colorLoopSpeed).toBe(60);
    expect(design.vectors[0].size).toBe(200);
    expect(design.vectors[1].presetId).toBe(DEFAULT_OVERLAY_DESIGN.vector.presetId);
    expect(design.vectors[1].target).toBe('message');
    expect(design.vectors[1].anchor).toBe(DEFAULT_OVERLAY_DESIGN.vector.anchor);
  });

  it('caps the vector list at eight entries and ignores non-arrays', () => {
    const many = Array.from({ length: 12 }, (_, index) => ({
      ...DEFAULT_OVERLAY_DESIGN.vector,
      id: `v${index}`,
      presetId: 'paw-print'
    }));
    expect(sanitizeVectors(many)).toHaveLength(8);
    expect(sanitizeVectors('nope')).toEqual([]);
  });
});

describe('Overlay CSS compiler customization layers', () => {
  it('compiles animated gradient fill, gradient border ring, and rainbow stripe', () => {
    const css = compileOverlayDesignCss({
      ...DEFAULT_OVERLAY_DESIGN,
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        fillMode: 'gradient',
        bgColor: '#112233',
        gradientColorMid: '#445566',
        gradientColorEnd: '#778899',
        fillAnimated: true,
        fillAnimationSpeed: 6,
        gradientAngle: 90,
        borderMode: 'gradient',
        borderColor: '#ff0000',
        borderColor2: '#00ff00',
        borderColor3: '#0000ff',
        borderWidth: 3,
        borderAnimated: true,
        borderAnimationSpeed: 4,
        accentStripeMode: 'rainbow',
        accentStripeWidth: 6
      }
    });

    expect(css).toContain('background: linear-gradient(90deg, rgba(17, 34, 51, 0.86), rgba(68, 85, 102, 0.86), rgba(119, 136, 153, 0.86));');
    expect(css).toContain('.chummy-message .chummy-fill-layer');
    expect(css).toContain('chummy-fill-flow 6s linear infinite');
    expect(css).toContain('background: transparent !important;');
    expect(css).toContain('.chummy-message .chummy-border-ring');
    expect(css).toContain('border: 3px solid transparent;');
    expect(css).toContain('linear-gradient(135deg, rgba(255, 0, 0, 0.14), rgba(0, 255, 0, 0.14), rgba(0, 0, 255, 0.14))');
    expect(css).toContain('chummy-border-flow 4s linear infinite');
    expect(css).toContain('.chummy-message .chummy-accent-stripe');
    expect(css).toContain('width: 6px;');
    expect(css).toContain('chummy-stripe-flow 4s linear infinite');
  });

  it('compiles independent pill corners, pill layer, and role gradients/rainbow borders', () => {
    const css = compileOverlayDesignCss({
      ...DEFAULT_OVERLAY_DESIGN,
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'split-pill',
        metaBubbleEnabled: true,
        metaBubbleRadiusTopLeft: 1,
        metaBubbleRadiusTopRight: 2,
        metaBubbleRadiusBottomRight: 3,
        metaBubbleRadiusBottomLeft: 4,
        metaBubbleLayer: 'behind'
      },
      roles: {
        ...DEFAULT_OVERLAY_DESIGN.roles,
        vip: {
          ...DEFAULT_OVERLAY_DESIGN.roles.vip,
          overrideNameColor: true,
          nameGradientEnabled: true,
          nameColor: '#ff0000',
          nameColorEnd: '#0000ff',
          nameGradientAngle: 45,
          overrideBorder: true,
          borderMode: 'rainbow',
          borderWidth: 3
        },
        subscriber: {
          ...DEFAULT_OVERLAY_DESIGN.roles.subscriber,
          overrideNameColor: true,
          nameRainbow: true,
          nameRainbowSpeed: 3,
          overrideBubbleBg: true,
          bubbleFillMode: 'gradient',
          bubbleBgColor: '#111111',
          bubbleBgColorEnd: '#222222',
          bubbleGradientAngle: 90
        }
      }
    });

    expect(css).toContain('border-radius: 1px 2px 3px 4px;');
    expect(css).toContain('.chummy-meta {\n  position: relative;\n  z-index: 0;');
    expect(css).toContain('background-image: linear-gradient(45deg, #ff0000, #0000ff);');
    expect(css).toContain('chummy-text-rainbow 3s linear infinite;');
    expect(css).toContain('linear-gradient(90deg, rgba(17, 17, 17,');
    expect(css).toContain('chummy-border-flow 4s linear infinite');
  });

  it('renders multiple vector ornaments as spans while keeping the legacy pseudo-element path', () => {
    const vectors: VectorLayerConfig[] = [
      {
        ...DEFAULT_OVERLAY_DESIGN.vector,
        id: 'corner',
        enabled: true,
        presetId: 'corner-bracket',
        target: 'message',
        condition: 'youtube',
        anchor: 'top-left',
        colorLoopEnabled: true,
        colorLoopSpeed: 7
      },
      {
        ...DEFAULT_OVERLAY_DESIGN.vector,
        id: 'frame',
        enabled: true,
        presetId: 'crown-badge',
        target: 'overlay',
        anchor: 'bottom-right'
      },
      {
        ...DEFAULT_OVERLAY_DESIGN.vector,
        id: 'hidden',
        enabled: false,
        presetId: 'paw-print'
      }
    ];
    const css = compileOverlayDesignCss({
      ...DEFAULT_OVERLAY_DESIGN,
      vectors
    });

    expect(css).toContain('.chummy-overlay-ornaments .chummy-vector[data-vector-id="frame"]');
    expect(css).toContain(
      '.chummy-message[data-platform="youtube"] .chummy-vector[data-vector-id="corner"]'
    );
    expect(css).not.toContain('data-vector-id="hidden"');
    expect(css).toContain('chummy-vector-hue 7s linear infinite');
    expect(css).not.toContain('.chummy-message::after');

    const legacy = compileOverlayDesignCss({
      ...DEFAULT_OVERLAY_DESIGN,
      vectors: [],
      vector: {
        ...DEFAULT_OVERLAY_DESIGN.vector,
        enabled: true,
        presetId: 'paw-print'
      }
    });
    expect(legacy).toContain('.chummy-message::after');
  });
});

describe('Overlay preset files', () => {
  it('exports and re-imports a sanitized preset round trip', () => {
    const file = buildOverlayPresetFile({
      name: '  Neon stream  ',
      design: {
        ...DEFAULT_OVERLAY_DESIGN,
        bubble: { ...DEFAULT_OVERLAY_DESIGN.bubble, bgOpacity: 99, borderMode: 'rainbow' }
      },
      customCss: '.chummy-message { outline: 1px solid red; }'
    });
    expect(file.kind).toBe('chummy-overlay-preset');
    expect(file.version).toBe(1);
    expect(file.name).toBe('Neon stream');

    const parsed = parseOverlayPresetFile(JSON.stringify(file));
    expect(parsed.design.bubble.bgOpacity).toBe(1);
    expect(parsed.design.bubble.borderMode).toBe('rainbow');
    expect(parsed.customCss).toContain('outline');
  });

  it('rejects unrelated or malformed preset files', () => {
    expect(() => parseOverlayPresetFile('{not json')).toThrow(/valid JSON/);
    expect(() => parseOverlayPresetFile('{"kind":"other","design":{}}')).toThrow(
      /not a Chummy overlay preset/
    );
    expect(() => parseOverlayPresetFile('{"kind":"chummy-overlay-preset"}')).toThrow(
      /missing its design payload/
    );
  });
});

describe('Twitch channel badge artwork', () => {
  it('parses the Helix-shaped channel badge payload and keeps CDN artwork only', () => {
    const images = parseTwitchChannelBadges([
      {
        set_id: 'subscriber',
        versions: [
          { id: '12', image_url_1x: 'https://static-cdn.jtvnw.net/badges/v1/abc/1' },
          { id: '24', image_url_2x: 'https://static-cdn.jtvnw.net/badges/v1/def/2' },
          { id: '99', image_url_1x: 'https://evil.example/badge.png' }
        ]
      },
      { set_id: 'bits', versions: [{ id: '100', image_url_1x: 'https://static-cdn.jtvnw.net/bits/100' }] }
    ]);

    expect(images.get('subscriber/12')).toBe('https://static-cdn.jtvnw.net/badges/v1/abc/1');
    expect(images.get('subscriber/24')).toBe('https://static-cdn.jtvnw.net/badges/v1/def/2');
    expect(images.get('subscriber')).toBe('https://static-cdn.jtvnw.net/badges/v1/abc/1');
    expect(images.get('bits/100')).toBe('https://static-cdn.jtvnw.net/bits/100');
    expect(images.has('subscriber/99')).toBe(false);
  });
});

describe('Hub UI mode', () => {
  it('defaults to Choom and accepts Chum only when explicitly chosen', () => {
    expect(sanitizeHubUi(undefined)).toBe('choom');
    expect(sanitizeHubUi('choom')).toBe('choom');
    expect(sanitizeHubUi('chum')).toBe('chum');
    expect(sanitizeHubUi('legacy')).toBe('choom');
  });
});
