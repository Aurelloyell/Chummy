import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ChatHub } from '../src/server/chatHub.js';
import { ConfigStore, DEFAULT_SETTINGS } from '../src/server/configStore.js';
import { renderOverlayHtml } from '../src/server/overlayHtml.js';
import { compileOverlayDesignCss } from '../src/shared/overlayCssCompiler.js';
import {
  DEFAULT_OVERLAY_DESIGN,
  DEFAULT_ROLE_STYLES,
  MAX_CUSTOM_USER_RULES,
  createCustomChatterRule
} from '../src/shared/overlayPresets.js';
import { sanitizeCustomChatterRules } from '../src/shared/overlaySanitize.js';
import { createDefaultElementAnimations } from '../src/shared/animationPresets.js';
import { slimAnimForOverlay, toOverlayWireSettings } from '../src/shared/overlayWire.js';
import {
  buildOverlayPresetFile,
  parseOverlayPresetFile
} from '../src/client/components/overlay/overlayPresetFile.js';
import { MAX_RENDERED_CHAT_ROWS } from '../src/client/components/CombinedChatFeed.js';

const customRule = {
  ...createCustomChatterRule({
    id: 'user-1',
    userName: '@Nightbot',
    platform: 'twitch',
    roleTagLabel: 'BOT',
    showRoleTag: true,
    visible: true,
    overrideNameColor: true,
    nameColor: '#ff0000',
    overrideBubbleBg: true,
    bubbleBgColor: '#112233',
    bubbleBgOpacity: 1,
    overrideBorder: true,
    borderColor: '#00ff00',
    borderWidth: 3,
    overrideTextColor: true,
    textColor: '#eeeeee',
    scale: 1.2
  })
};

describe('Who is Chatting custom per-user rules', () => {
  it('sanitizes unlimited custom user rules with bounded values, clean ids, and unique ids', () => {
    const many = Array.from({ length: MAX_CUSTOM_USER_RULES + 12 }, (_, index) => ({
      ...customRule,
      id: `User ${index}!`,
      userName: `@Person${index}`
    }));
    const capped = sanitizeCustomChatterRules(many);
    expect(capped).toHaveLength(MAX_CUSTOM_USER_RULES);
    expect(new Set(capped.map((rule) => rule.id)).size).toBe(MAX_CUSTOM_USER_RULES);

    const sanitized = sanitizeCustomChatterRules([
      {
        ...customRule,
        id: 'User One!',
        userName: '  @NightBot  ',
        platform: 'bogus',
        scale: 99,
        borderWidth: 999,
        nameColor: 'not-a-color'
      },
      { ...customRule, id: 'User One!', userName: 'SecondPerson' },
      null,
      'not-a-rule'
    ]);
    expect(sanitized).toHaveLength(2);
    expect(sanitized[0].id).toBe('userone');
    expect(sanitized[1].id).toBe('userone-2');
    expect(sanitized[0].userName).toBe('NightBot');
    expect(sanitized[0].platform).toBe('any');
    expect(sanitized[0].scale).toBe(2);
    expect(sanitized[0].borderWidth).toBe(12);
    expect(sanitized[0].nameColor).toBe('#fbbf24');
    expect(sanitized[1].userName).toBe('SecondPerson');
  });

  it('emits higher-priority CSS for custom users, including visibility override and platform matching', () => {
    const design = {
      ...structuredClone(DEFAULT_OVERLAY_DESIGN),
      roles: {
        ...structuredClone(DEFAULT_ROLE_STYLES),
        viewer: { ...DEFAULT_ROLE_STYLES.viewer, visible: false }
      },
      userRules: sanitizeCustomChatterRules([
        customRule,
        {
          ...customRule,
          id: 'user-2',
          userName: 'anyone',
          platform: 'any',
          overrideNameColor: false,
          overrideBubbleBg: false,
          overrideBorder: false,
          overrideTextColor: false,
          scale: 1
        },
        {
          ...customRule,
          id: 'user-3',
          enabled: false,
          userName: 'disabled-user'
        },
        {
          ...createCustomChatterRule({ id: 'user-4', userName: '   ' })
        }
      ])
    };
    const css = compileOverlayDesignCss(design);
    const customSelector =
      '.chummy-message[data-platform="twitch"][data-author="nightbot"]:not(#chummy-no-such-id)';
    expect(css).toContain(customSelector);
    expect(css).toContain('.chummy-message[data-author="anyone"]:not(#chummy-no-such-id)');
    expect(css).not.toContain('disabled-user');
    expect(css).not.toContain('data-author=""');
    expect(css).toContain('color: #ff0000 !important;');
    expect(css).toContain('rgba(17, 34, 51, 1.00) !important;');
    expect(css).toContain('display: block !important;');
    expect(css.indexOf(customSelector)).toBeGreaterThan(
      css.indexOf('.chummy-message[data-role="viewer"]')
    );
  });

  it('passes custom user rules into the overlay HTML with author matching attributes', () => {
    const overlay = structuredClone(DEFAULT_SETTINGS.overlay);
    overlay.design.userRules = sanitizeCustomChatterRules([customRule]);
    const html = renderOverlayHtml(overlay, { channelsFilter: null, mode: 'selected' });
    expect(html).toContain('"userRules"');
    expect(html).toContain('findCustomUserRule');
    expect(html).toContain('el.dataset.author = normalizeChatterName(msg.author)');
    expect(html).toContain(customSelectorForTest());
    expect(html).toContain('data-author="nightbot"');
  });

  it('round-trips custom user rules through preset export and import', () => {
    const design = {
      ...structuredClone(DEFAULT_OVERLAY_DESIGN),
      userRules: sanitizeCustomChatterRules([customRule])
    };
    const file = buildOverlayPresetFile({ name: 'Custom users', design, customCss: '' });
    const parsed = parseOverlayPresetFile(JSON.stringify(file));
    expect(parsed.design.userRules).toHaveLength(1);
    expect(parsed.design.userRules[0].userName).toBe('Nightbot');
    expect(parsed.design.userRules[0].roleTagLabel).toBe('BOT');
    expect(parsed.design.userRules[0].platform).toBe('twitch');
  });
});

function customSelectorForTest(): string {
  return '.chummy-message[data-platform="twitch"][data-author="nightbot"]:not(#chummy-no-such-id)';
}

describe('In and Out Animations overhaul', () => {
  it('removes Transform & Placement and Custom Keyframes customization sections from the designer', async () => {
    const source = await fs.readFile(
      path.resolve(process.cwd(), 'src/client/components/overlay/AnimationDesignerPanel.tsx'),
      'utf8'
    );
    expect(source).not.toContain('Transform &amp; Placement');
    expect(source).not.toContain('Custom Keyframes');
    expect(source).not.toContain('TRANSFORM_START_FIELDS');
    expect(source).not.toContain('KEYFRAME_BASIC_FIELDS');
    expect(source).not.toContain('toggleCustomKeyframes');
  });

  it('previews a preset transiently instead of applying it and overwriting edited timing', async () => {
    const source = await fs.readFile(
      path.resolve(process.cwd(), 'src/client/components/overlay/AnimationDesignerPanel.tsx'),
      'utf8'
    );
    const previewStart = source.indexOf('function previewPresetById');
    expect(previewStart).toBeGreaterThan(-1);
    const previewEnd = source.indexOf('function deleteCustomPreset', previewStart);
    const previewBody = source.slice(previewStart, previewEnd);
    expect(previewBody).toContain('onPreviewTrack(');
    expect(previewBody).not.toContain('applyPresetById');
    expect(previewBody).not.toContain('applyPresetToTrack');
    expect(previewBody).not.toContain('onReplayIn');
    expect(previewBody).not.toContain('onTriggerExit');

    const studioSource = await fs.readFile(
      path.resolve(process.cwd(), 'src/client/components/ObsOverlayStudio.tsx'),
      'utf8'
    );
    expect(studioSource).toContain('function previewTrack');
    expect(studioSource).toContain('previewTimerRef');
    expect(studioSource).toContain('pushLivePreview(draftRef.current)');
    expect(studioSource).toContain('cancelPendingTrackPreview');
  });

  it('makes text element tracks visually transformable (inline-block) in both base and compiled CSS', () => {
    const overlay = structuredClone(DEFAULT_SETTINGS.overlay);
    const elements = createDefaultElementAnimations();
    elements.bubbleText.entrance = {
      ...elements.bubbleText.entrance,
      enabled: true,
      animation: 'slide-up',
      presetId: 'in-slide-up',
      durationMs: 250
    };
    overlay.design.anim.elements = elements;

    const css = compileOverlayDesignCss(overlay.design);
    expect(css).toContain('.chummy-text {\n  display: inline-block;');
    expect(css).toContain('.chummy-text');
    expect(css).toMatch(/chummy-elem-bubbleText-entrance|chummy-elem-bubble-text/);
    expect(css).toMatch(/\.chummy-text \{[^}]*animation:/s);

    const html = renderOverlayHtml(overlay, { channelsFilter: null, mode: 'selected' });
    expect(html).toContain('.chummy-text {\n  display: inline-block;');
  });

  it('marks the selected animation element and track tabs visually', async () => {
    const stylesheet = await fs.readFile(
      path.resolve(process.cwd(), 'src/client/styles.css'),
      'utf8'
    );
    expect(stylesheet).toContain(
      '.switch-btn[aria-selected="true"].is-selected-btn'
    );
    expect(stylesheet).toContain(
      '.switch-btn[aria-selected="true"].is-selected-btn::before'
    );
    const source = await fs.readFile(
      path.resolve(process.cwd(), 'src/client/components/overlay/AnimationDesignerPanel.tsx'),
      'utf8'
    );
    expect(source).toContain('aria-selected={activeElement === info.key}');
    expect(source).toContain('aria-selected={activeTrack === trackKey}');
    expect(source).toContain("activeElement === info.key ? 'is-selected-btn' : ''");
    expect(source).toContain("activeTrack === trackKey ? 'is-selected-btn' : ''");
  });

  it('removes the unused Username Pill on/off toggle from the bubble designer', async () => {
    const source = await fs.readFile(
      path.resolve(process.cwd(), 'src/client/components/overlay/BubbleDesignerPanel.tsx'),
      'utf8'
    );
    expect(source).not.toContain("'Pill off'");
    expect(source).not.toContain("'Pill on'");
    expect(source).not.toContain('metaBubbleEnabled: e.target.checked');
    expect(source).not.toContain('pill switch is on');
  });

  it('exposes Type & Badges typography and badge controls wired to the studio', async () => {
    const panel = await fs.readFile(
      path.resolve(process.cwd(), 'src/client/components/overlay/TypographyAndEventsPanel.tsx'),
      'utf8'
    );
    const studio = await fs.readFile(
      path.resolve(process.cwd(), 'src/client/components/ObsOverlayStudio.tsx'),
      'utf8'
    );
    const controls = [
      'fontWeight',
      'lineHeight',
      'letterSpacing',
      'textTransform',
      'textAlign',
      'textOutlineWidth',
      'textOutlineColor',
      'textShadowColor',
      'textShadowBlur',
      'textShadowOffsetX',
      'textShadowOffsetY',
      'textShadowOpacity',
      'authorItalic',
      'authorUnderline',
      'authorScale',
      'badgeScale',
      'badgeShape',
      'badgeTextColor',
      'badgeBgColor',
      'badgeBgOpacity',
      'badgeGap',
      'platformBadgeScale',
      'platformBadgeTextColor',
      'channelTagColor',
      'channelTagBgColor',
      'channelTagBgOpacity',
      'timestampColor',
      'timestampSize'
    ];
    for (const control of controls) {
      expect(panel).toContain(control);
    }
    expect(panel).toContain('onUpdateBadges');
    expect(studio).toContain('updateBadgesPatch');
    expect(studio).toContain('onUpdateBadges={updateBadgesPatch}');
  });
});

describe('Memory and performance safeguards', () => {
  it('uses a much smaller overlay wire payload for preview updates', () => {
    const overlay = structuredClone(DEFAULT_SETTINGS.overlay);
    const wire = toOverlayWireSettings(overlay);
    const fullBytes = JSON.stringify(overlay).length;
    const wireBytes = JSON.stringify(wire).length;
    expect(wireBytes).toBeLessThan(fullBytes * 0.5);
    expect(wire.design.anim.outAnimation).toBe(overlay.design.anim.outAnimation);
    expect(wire.design.anim.elements?.bubble?.exit.animation).toBe(
      overlay.design.anim.elements?.bubble?.exit.animation
    );
    expect(wire.design.userRules).toEqual(overlay.design.userRules);
    expect(wire.design.roles).toEqual(overlay.design.roles);

    const slim = slimAnimForOverlay(overlay.design.anim);
    expect(slim.elements?.bubble?.exit).toBeDefined();
    expect(JSON.stringify(slim).length).toBeLessThan(
      JSON.stringify(overlay.design.anim).length * 0.2
    );
  });

  it('compiles CSS once per immutable design snapshot (WeakMap cache)', () => {
    const design = structuredClone(DEFAULT_OVERLAY_DESIGN);
    const first = compileOverlayDesignCss(design);
    const second = compileOverlayDesignCss(design);
    expect(second).toBe(first);
  });

  it('caps rendered chat rows below the configurable message buffer', () => {
    expect(MAX_RENDERED_CHAT_ROWS).toBeLessThanOrEqual(150);
    expect(MAX_RENDERED_CHAT_ROWS).toBeGreaterThanOrEqual(50);
  });   

  it('keeps the hub message buffer bounded', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chummy-memory-'));
    try {
      const hub = new ChatHub(new ConfigStore(path.join(dir, 'config.json')), (channel) => ({
        updateChannel() {},
        async checkLiveStatus() {
          return channel.liveState;
        },
        stop() {},
        sync() {}
      }));
      await hub.init(false);
      await hub.updateSettings({ maxBufferMessages: 50 });
      for (let i = 0; i < 80; i += 1) {
        hub.pushSyntheticMessage({
          platform: i % 2 ? 'youtube' : 'twitch',
          author: `Viewer${i}`,
          text: `Message ${i}`
        });
      }
      expect(hub.getMessages()).toHaveLength(50);
      hub.stop();
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('guards the WebSocket fan-out with heartbeat and bounded backpressure checks', async () => {
    const source = await fs.readFile(
      path.resolve(process.cwd(), 'src/server/index.ts'),
      'utf8'
    );
    expect(source).toContain('socket.ping()');
    expect(source).toContain('bufferedAmount');
    expect(source).toContain('MAX_BUFFERED_DROPPABLE');
    expect(source).toContain('MAX_BUFFERED_HARD');
    expect(source).toContain('maxPayload');
    expect(source).toContain('heartbeat.unref');
  });

  it('keeps the overlay HTML slim for animations (no full keyframe matrix embedded)', () => {
    const overlay = structuredClone(DEFAULT_SETTINGS.overlay);
    const html = renderOverlayHtml(overlay, { channelsFilter: null, mode: 'selected' });
    expect(html).not.toContain('"customKeyframes"');
    expect(html).not.toContain('"startTranslateX"');
  });
});
