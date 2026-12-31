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
import { toOverlayWireSettings } from '../src/shared/overlayWire.js';
import { DEFAULT_SETTINGS } from '../src/server/configStore.js';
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

  it('clamps extended typography and badge customization fields safely', () => {
    const raw: any = {
      ...DEFAULT_OVERLAY_DESIGN,
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontWeight: 50,
        lineHeight: 99,
        letterSpacing: 4,
        textTransform: 'sideways',
        textAlign: 'justify',
        textOutlineWidth: 99,
        textOutlineColor: 'red; background:url(x)',
        textShadowColor: '#ABCDEF',
        textShadowBlur: 999,
        textShadowOffsetX: -999,
        textShadowOffsetY: 999,
        textShadowOpacity: 4,
        authorItalic: true,
        authorUnderline: true,
        authorScale: 9
      },
      badges: {
        ...DEFAULT_OVERLAY_DESIGN.badges,
        badgeScale: 9,
        badgeShape: 'hexagon',
        badgeTextColor: 'not-a-color',
        badgeBgColor: '#112233',
        badgeBgOpacity: -1,
        badgeGap: 999,
        platformBadgeScale: 0.1,
        platformBadgeTextColor: 'javascript:alert(1)',
        channelTagColor: '#00FF00',
        channelTagBgColor: '#000000',
        channelTagBgOpacity: 3,
        timestampColor: '#FF00FF',
        timestampSize: 999
      }
    };

    const design = sanitizeOverlayDesign(raw);
    expect(design.typography.fontWeight).toBe(100);
    expect(design.typography.lineHeight).toBe(3);
    expect(design.typography.letterSpacing).toBe(0.5);
    expect(design.typography.textTransform).toBe('none');
    expect(design.typography.textAlign).toBe('left');
    expect(design.typography.textOutlineWidth).toBe(8);
    expect(design.typography.textOutlineColor).toBe('#000000');
    expect(design.typography.textShadowColor).toBe('#abcdef');
    expect(design.typography.textShadowBlur).toBe(40);
    expect(design.typography.textShadowOffsetX).toBe(-20);
    expect(design.typography.textShadowOffsetY).toBe(20);
    expect(design.typography.textShadowOpacity).toBe(1);
    expect(design.typography.authorItalic).toBe(true);
    expect(design.typography.authorUnderline).toBe(true);
    expect(design.typography.authorScale).toBe(1.6);

    expect(design.badges.badgeScale).toBe(2.5);
    expect(design.badges.badgeShape).toBe('rounded');
    expect(design.badges.badgeTextColor).toBe('#f3f4f6');
    expect(design.badges.badgeBgColor).toBe('#112233');
    expect(design.badges.badgeBgOpacity).toBe(0);
    expect(design.badges.badgeGap).toBe(20);
    expect(design.badges.platformBadgeScale).toBe(0.5);
    expect(design.badges.platformBadgeTextColor).toBe('#ffffff');
    expect(design.badges.channelTagColor).toBe('#00ff00');
    expect(design.badges.channelTagBgColor).toBe('#000000');
    expect(design.badges.channelTagBgOpacity).toBe(1);
    expect(design.badges.timestampColor).toBe('#ff00ff');
    expect(design.badges.timestampSize).toBe(32);
  });

  it('defaults missing badge/typography fields and carries badges in overlay wire settings', () => {
    const legacy: any = structuredClone(DEFAULT_OVERLAY_DESIGN);
    delete legacy.badges;
    delete legacy.typography.letterSpacing;
    delete legacy.typography.textShadowOffsetX;
    const sanitized = sanitizeOverlayDesign(legacy);
    expect(sanitized.badges).toEqual(DEFAULT_OVERLAY_DESIGN.badges);
    expect(sanitized.typography.letterSpacing).toBe(0);
    expect(sanitized.typography.textShadowOffsetX).toBe(0);

    const overlay = structuredClone(DEFAULT_SETTINGS.overlay);
    overlay.design.badges = {
      ...overlay.design.badges,
      badgeShape: 'pill',
      badgeScale: 1.6
    };
    const wire = toOverlayWireSettings(overlay);
    expect(wire.design.badges).toEqual(overlay.design.badges);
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

  it('compiles extended typography, outline, shadow, author, and badge styling', () => {
    const css = compileOverlayDesignCss({
      ...DEFAULT_OVERLAY_DESIGN,
      bubble: {
        ...DEFAULT_OVERLAY_DESIGN.bubble,
        layoutMode: 'split-pill',
        metaBubbleTextColor: '#f8fafc'
      },
      typography: {
        ...DEFAULT_OVERLAY_DESIGN.typography,
        fontWeight: 800,
        lineHeight: 1.75,
        letterSpacing: 0.08,
        textTransform: 'uppercase',
        textAlign: 'center',
        textOutline: true,
        textOutlineWidth: 2,
        textOutlineColor: '#112233',
        textShadow: true,
        textShadowColor: '#445566',
        textShadowBlur: 10,
        textShadowOffsetX: 3,
        textShadowOffsetY: 4,
        textShadowOpacity: 0.5,
        authorItalic: true,
        authorUnderline: true,
        authorScale: 1.25
      },
      badges: {
        badgeScale: 1.5,
        badgeShape: 'pill',
        badgeTextColor: '#fedcba',
        badgeBgColor: '#123456',
        badgeBgOpacity: 0.4,
        badgeGap: 8,
        platformBadgeScale: 1.4,
        platformBadgeTextColor: '#ffaa00',
        channelTagColor: '#00aaff',
        channelTagBgColor: '#222222',
        channelTagBgOpacity: 0.25,
        timestampColor: '#abcdef',
        timestampSize: 14
      }
    });

    expect(css).toContain('font-weight: 800;');
    expect(css).toContain('line-height: 1.75;');
    expect(css).toContain('letter-spacing: 0.08em;');
    expect(css).toContain('text-transform: uppercase;');
    expect(css).toContain('text-align: center;');
    expect(css).toContain('-2px -2px 0 #112233');
    expect(css).toContain('0 2px 0 #112233');
    expect(css).toContain('3px 4px 10px rgba(68, 85, 102, 0.50)');
    expect(css).toContain('.chummy-author {\n  font-weight: 700;\n  font-size: 1.25em;\n  font-style: italic;\n  text-decoration: underline;');
    expect(css).toContain('.chummy-badges {\n  gap: 8px;');
    expect(css).toContain(
      '.chummy-badge {\n  font-size: 15.0px;\n  padding: 1.5px 6.0px;\n  border-radius: 999px;\n  background: rgba(18, 52, 86, 0.40);\n  color: #fedcba;'
    );
    expect(css).toContain(
      '.chummy-badge-img {\n  width: 22.5px;\n  height: 22.5px;\n  border-radius: 999px;'
    );
    expect(css).toContain('.chummy-role-tag {\n  border-radius: 999px;');
    expect(css).toContain('.chummy-platform-badge {\n  font-size: 14.0px;\n  color: #ffaa00;');
    expect(css).toContain('width: 18.2px;\n  height: 18.2px;');
    expect(css).toContain(
      '.chummy-channel-tag,\n.chummy-meta .chummy-channel-tag {\n  color: #00aaff;\n  background: rgba(34, 34, 34, 0.25);'
    );
    expect(css).toContain(
      '.chummy-timestamp,\n.chummy-meta .chummy-timestamp {\n  color: #abcdef;\n  font-size: 14px;'
    );
  });

  it('uses a circular image radius and square text corner radii independently', () => {
    const circle = compileOverlayDesignCss({
      ...DEFAULT_OVERLAY_DESIGN,
      badges: { ...DEFAULT_OVERLAY_DESIGN.badges, badgeShape: 'circle' }
    });
    expect(circle).toContain('.chummy-badge-img {\n  width: 15.0px;\n  height: 15.0px;\n  border-radius: 50%;');
    expect(circle).toContain('.chummy-badge {\n  font-size: 10.0px;\n  padding: 1.0px 4.0px;\n  border-radius: 999px;');

    const square = compileOverlayDesignCss({
      ...DEFAULT_OVERLAY_DESIGN,
      badges: { ...DEFAULT_OVERLAY_DESIGN.badges, badgeShape: 'square' }
    });
    expect(square).toContain('.chummy-badge {\n  font-size: 10.0px;\n  padding: 1.0px 4.0px;\n  border-radius: 0px;');
    expect(square).toContain('.chummy-role-tag {\n  border-radius: 0px;');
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
