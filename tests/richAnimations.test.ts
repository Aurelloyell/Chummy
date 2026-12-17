import { describe, expect, it } from 'vitest';
import {
  BUILTIN_ANIMATION_PRESETS,
  applyBuiltInPresetToTrack,
  applyCustomPresetToTrack,
  createAnimationSpec,
  createDefaultElementAnimations,
  presetsForTrack
} from '../src/shared/animationPresets.js';
import { compileOverlayDesignCss } from '../src/shared/overlayCssCompiler.js';
import { DEFAULT_OVERLAY_DESIGN } from '../src/shared/overlayPresets.js';
import {
  sanitizeAnimation,
  sanitizeCustomPresets,
  sanitizeElementAnimations,
  sanitizeElementTrack,
  sanitizeKeyframes,
  sanitizeOverlayDesign,
  sanitizeVectorPlacement
} from '../src/shared/overlaySanitize.js';
import { CustomAnimationPreset, ElementAnimationsConfig } from '../src/shared/types.js';
import {
  buildOverlayPresetFile,
  parseOverlayPresetFile
} from '../src/client/components/overlay/overlayPresetFile.js';

function designWith(els: ElementAnimationsConfig) {
  return {
    ...structuredClone(DEFAULT_OVERLAY_DESIGN),
    anim: {
      ...structuredClone(DEFAULT_OVERLAY_DESIGN.anim),
      elements: els
    }
  };
}

describe('Rich animation sanitizer', () => {
  it('clamps vector placement fields and keeps deceleration within bounds', () => {
    const v = sanitizeVectorPlacement({
      fromX: 9999,
      fromY: -9999,
      fromZ: 100,
      distancePx: -20,
      directionDeg: 999,
      durationMs: 99999,
      delayMs: -50,
      rotateFrom: -5000,
      rotateTo: 5000,
      scaleFrom: 99,
      scaleTo: 0,
      speed: 99,
      acceleration: 0.8,
      deceleration: 0.9,
      easing: 'not-real',
      interpolation: 'not-real',
      loop: 'weird',
      customBezier: 'nope'
    });
    expect(v.fromX).toBe(800);
    expect(v.fromY).toBe(-800);
    expect(v.distancePx).toBe(0);
    expect(v.directionDeg).toBe(360);
    expect(v.durationMs).toBe(15000);
    expect(v.delayMs).toBe(0);
    expect(v.rotateFrom).toBe(-1080);
    expect(v.rotateTo).toBe(1080);
    expect(v.scaleFrom).toBe(4);
    expect(v.scaleTo).toBe(0.05);
    expect(v.speed).toBe(4);
    expect(v.acceleration).toBe(0.8);
    expect(v.deceleration).toBeLessThanOrEqual(0.15);
    expect(v.easing).toBe('spring');
    expect(v.interpolation).toBe('spring');
    expect(v.loop).toBe('none');
    expect(v.customBezier).toBe('0.22, 1, 0.36, 1');
  });

  it('clamps keyframe points, sorts by offset, and fills missing properties', () => {
    const points = sanitizeKeyframes([
      { offset: 120, opacity: 9, scaleX: 100, blur: -4, translateY: 5000, clipPath: 'url(evil)' },
      { offset: -10, opacity: -1, rotateZ: 9999 }
    ]);
    expect(points.map((p) => p.offset)).toEqual([0, 100]);
    expect(points[0].opacity).toBe(0);
    expect(points[0].rotateZ).toBe(1080);
    expect(points[1].opacity).toBe(1);
    expect(points[1].scaleX).toBe(4);
    expect(points[1].blur).toBe(0);
    expect(points[1].translateY).toBe(800);
    expect(points[1].clipPath).toBe('none');
  });

  it('sanitizes rich element tracks with bounds and vector preservation', () => {
    const base = createAnimationSpec('entrance', { animation: 'slide-up', enabled: true });
    const track = sanitizeElementTrack(
      {
        enabled: true,
        animation: 'vector-placement',
        durationMs: 99999,
        delayMs: -5,
        playbackRate: 50,
        intensity: 99,
        perspective: 99999,
        staggerMs: 5000,
        startOpacity: 5,
        endScaleX: 0,
        startRotateZ: -9999,
        startBrightness: 9999,
        startClipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)',
        useCustomKeyframes: true,
        customKeyframes: [{ offset: 50, opacity: 0.5 }],
        vector: { fromY: 40, acceleration: 0.4, deceleration: 0.4 }
      },
      base
    );
    expect(track.enabled).toBe(true);
    expect(track.animation).toBe('vector-placement');
    expect(track.durationMs).toBe(15000);
    expect(track.delayMs).toBe(0);
    expect(track.playbackRate).toBe(4);
    expect(track.intensity).toBe(4);
    expect(track.perspective).toBe(4000);
    expect(track.staggerMs).toBe(1000);
    expect(track.startOpacity).toBe(1);
    expect(track.endScaleX).toBe(0.05);
    expect(track.startRotateZ).toBe(-1080);
    expect(track.startBrightness).toBe(300);
    expect(track.startClipPath).toContain('polygon');
    expect(track.customKeyframes).toHaveLength(1);
    expect(track.customKeyframes[0].offset).toBe(50);
    expect(track.vector.fromY).toBe(40);
    expect(track.vector.deceleration).toBeLessThanOrEqual(0.55);
  });

  it('derives tracks from legacy fields when elements are absent or default matrix', () => {
    const legacy = {
      ...structuredClone(DEFAULT_OVERLAY_DESIGN.anim),
      inAnimation: 'pop' as const,
      inDurationMs: 500,
      inDelayMs: 30,
      inDistancePx: 22,
      inEasing: 'spring' as const,
      outAnimation: 'slide-left' as const,
      outDurationMs: 450,
      staggerMs: 80,
      elements: undefined
    };
    const els = sanitizeElementAnimations(undefined, legacy);
    expect(els.bubble.entrance.animation).toBe('pop');
    expect(els.bubble.entrance.durationMs).toBe(500);
    expect(els.bubble.entrance.delayMs).toBe(30);
    expect(els.bubble.entrance.distancePx).toBe(22);
    expect(els.bubble.entrance.easing).toBe('spring');
    expect(els.bubble.entrance.staggerMs).toBe(80);
    expect(els.bubble.exit.animation).toBe('slide-left');
    expect(els.bubble.exit.durationMs).toBe(450);

    // Passing the default matrix with custom legacy fields still derives legacy tracks.
    const defaultMatrix = createDefaultElementAnimations();
    const derived = sanitizeElementAnimations(defaultMatrix, legacy);
    expect(derived.bubble.entrance.animation).toBe('pop');
    expect(derived.bubble.exit.animation).toBe('slide-left');
  });

  it('round-trips default designs to the default element matrix for legacy CSS parity', () => {
    const defaults = createDefaultElementAnimations();
    expect(sanitizeAnimation(DEFAULT_OVERLAY_DESIGN.anim).elements).toEqual(defaults);
    const sanitized = sanitizeOverlayDesign(DEFAULT_OVERLAY_DESIGN);
    expect(sanitized.anim.elements).toEqual(defaults);
    expect(compileOverlayDesignCss(sanitized)).toBe(
      compileOverlayDesignCss(DEFAULT_OVERLAY_DESIGN)
    );
    // Legacy CSS path stays active after sanitize/save.
    expect(compileOverlayDesignCss(sanitized)).toContain('chummy-in-slide-up 220ms');
    expect(compileOverlayDesignCss(sanitized)).toContain('animation-delay: calc(var(--chummy-stagger-index, 0) * 40ms + 0ms)');
  });

  it('sanitizes custom presets with unique ids and vector category enforcement', () => {
    const presets = sanitizeCustomPresets([
      {
        id: 'Custom One!',
        name: '',
        category: 'vector',
        spec: {
          ...createAnimationSpec('entrance', { animation: 'fade', enabled: false }),
          startOpacity: 0
        }
      },
      {
        id: 'custom-one',
        name: 'Second',
        category: 'bogus',
        spec: { animation: 'none', durationMs: 99999 }
      },
      { id: 'bad', name: 'Loop Preset', category: 'loop', spec: { animation: 'loop-pulse' } }
    ]);
    expect(presets).toHaveLength(3);
    expect(presets[0].id).toBe('customone');
    expect(presets[0].category).toBe('vector');
    expect(presets[0].spec.animation).toBe('vector-placement');
    expect(presets[0].spec.enabled).toBe(true);
    expect(presets[0].spec.presetId).toBe('customone');
    expect(presets[1].id).toBe('custom-one');
    expect(presets[1].category).toBe('loop');
    expect(presets[1].spec.durationMs).toBe(15000);
    expect(presets[2].spec.animation).toBe('loop-pulse');
    expect(presets[2].spec.iterationCount).toBe('infinite');
    expect(presets[2].spec.presetId).toBe('bad');
  });
});

describe('Animation preset helpers', () => {
  it('provides idle, loop, rotate, vector, entrance and exit built-in presets', () => {
    for (const category of ['entrance', 'exit', 'idle', 'loop', 'rotate', 'vector']) {
      expect(BUILTIN_ANIMATION_PRESETS.some((preset) => preset.category === category)).toBe(true);
    }
    expect(presetsForTrack('entrance').some((preset) => preset.category === 'entrance')).toBe(true);
    expect(presetsForTrack('loop').some((preset) => preset.category === 'vector')).toBe(true);
    expect(presetsForTrack('rotate').some((preset) => preset.category === 'rotate')).toBe(true);
  });

  it('applies built-in presets to tracks with proper iteration and vector loop behavior', () => {
    const entrance = applyBuiltInPresetToTrack('entrance', 'in-slide-up');
    expect(entrance.enabled).toBe(true);
    expect(entrance.animation).toBe('slide-up');
    expect(entrance.presetId).toBe('in-slide-up');
    expect(entrance.iterationCount).toBe('1');
    expect(entrance.fillMode).toBe('both');

    const exit = applyBuiltInPresetToTrack('exit', 'out-fade');
    expect(exit.fillMode).toBe('forwards');
    expect(exit.endOpacity).toBe(0);

    const idle = applyBuiltInPresetToTrack('idle', 'idle-float');
    expect(idle.iterationCount).toBe('infinite');
    expect(idle.fillMode).toBe('none');

    const vectorLoop = applyBuiltInPresetToTrack('loop', 'vec-orbit-loop');
    expect(vectorLoop.animation).toBe('vector-placement');
    expect(vectorLoop.iterationCount).toBe('infinite');
    expect(vectorLoop.vector.loop).toBe('ping-pong');
    expect(vectorLoop.vector.durationMs).toBe(2200);
  });

  it('applies saved custom presets and exposes them in matching tracks only', () => {
    const custom: CustomAnimationPreset = {
      id: 'custom-spin',
      name: 'Custom Spin',
      category: 'rotate',
      description: 'test',
      spec: {
        ...createAnimationSpec('rotate', { animation: 'rotate-cw', enabled: true }),
        durationMs: 1200,
        presetId: 'custom-spin'
      }
    };
    const rotateList = presetsForTrack('rotate', [custom]);
    expect(rotateList.some((preset) => preset.id === 'custom-spin' && preset.custom)).toBe(true);
    const entranceList = presetsForTrack('entrance', [custom]);
    expect(entranceList.some((preset) => preset.id === 'custom-spin')).toBe(false);

    const applied = applyCustomPresetToTrack('loop', custom);
    expect(applied.enabled).toBe(true);
    expect(applied.presetId).toBe('custom-spin');
    expect(applied.animation).toBe('rotate-cw');
    expect(applied.iterationCount).toBe('infinite');
    expect(applied.durationMs).toBe(1200);
  });
});

describe('Rich animation CSS compiler', () => {
  it('matches legacy CSS when explicit elements equal the default matrix', () => {
    const withMatrix = designWith(createDefaultElementAnimations());
    expect(compileOverlayDesignCss(withMatrix)).toBe(compileOverlayDesignCss(DEFAULT_OVERLAY_DESIGN));
    const withoutElements = designWith(undefined as unknown as ElementAnimationsConfig);
    delete (withoutElements.anim as { elements?: unknown }).elements;
    expect(compileOverlayDesignCss(withoutElements)).toBe(
      compileOverlayDesignCss(DEFAULT_OVERLAY_DESIGN)
    );
  });

  it('keeps sanitized legacy-customized configs on the legacy CSS path', () => {
    const legacyCustom = {
      ...structuredClone(DEFAULT_OVERLAY_DESIGN),
      animation: 'bounce' as const,
      animationMs: 500,
      anim: {
        ...structuredClone(DEFAULT_OVERLAY_DESIGN.anim),
        inAnimation: 'bounce' as const,
        inDurationMs: 500,
        inEasing: 'spring' as const,
        inDistancePx: 14,
        outAnimation: 'shrink' as const,
        outDurationMs: 320,
        outEasing: 'smooth' as const,
        staggerMs: 40,
        smoothExitCollapse: true
      }
    };
    delete (legacyCustom.anim as { elements?: unknown }).elements;
    const sanitized = sanitizeOverlayDesign(legacyCustom);
    expect(sanitized.anim.elements?.bubble.entrance.animation).toBe('bounce');
    expect(JSON.stringify(sanitized.anim.elements)).not.toBe(
      JSON.stringify(createDefaultElementAnimations())
    );
    const css = compileOverlayDesignCss(sanitized);
    expect(css).toBe(compileOverlayDesignCss(legacyCustom));
    expect(css).toContain('chummy-in-bounce 500ms');
    expect(css).toContain('@keyframes chummy-out-shrink');
    expect(css).toContain('max-height: 0;');
  });

  it('compiles independent rich element tracks with custom keyframes, filters and clip-path', () => {
    const els = createDefaultElementAnimations();
    els.bubbleText.entrance = createAnimationSpec('entrance', {
      enabled: true,
      animation: 'custom',
      durationMs: 700,
      delayMs: 50,
      easing: 'custom',
      customBezier: '0.2, 0.8, 0.2, 1',
      playbackRate: 2,
      staggerMs: 30,
      useCustomKeyframes: true,
      customKeyframes: [
        { offset: 0, opacity: 0, scaleX: 0.5, scaleY: 0.5, clipPath: 'inset(0% 50% 0% 0%)' },
        { offset: 60, opacity: 1, scaleX: 1.2, scaleY: 1.2, blur: 3, brightness: 120 },
        { offset: 100, opacity: 1, scaleX: 1, scaleY: 1, clipPath: 'none' }
      ]
    });
    els.bubbleUsername.entrance = applyBuiltInPresetToTrack('entrance', 'in-pop');
    els.bubbleUsername.entrance.staggerMs = 20;
    els.bubbleTextInner.exit = applyBuiltInPresetToTrack('exit', 'out-slide-left');
    els.bubbleUsernameInner.exit = applyBuiltInPresetToTrack('exit', 'out-blur-out');
    els.bubbleUsername.exit = { ...applyBuiltInPresetToTrack('exit', 'out-fade'), enabled: false };
    els.bubbleUsernameInner.rotate = {
      ...applyBuiltInPresetToTrack('rotate', 'rotate-cw'),
      playState: 'paused'
    };
    els.bubble.loop = { ...applyBuiltInPresetToTrack('loop', 'loop-pulse'), intensity: 2 };

    const css = compileOverlayDesignCss(designWith(els));
    expect(css).toContain('.chummy-text {');
    expect(css).toContain('@keyframes chummy-elem-bubbleText-entrance');
    expect(css).toContain('chummy-elem-bubbleText-entrance 350ms cubic-bezier(0.20, 0.80, 0.20, 1.00)');
    expect(css).toContain('calc(var(--chummy-stagger-index, 0) * 30ms + 50ms)');
    expect(css).toContain('translate3d(0px, 0px, 0px) scale(1.2, 1.2)');
    expect(css).toContain('filter: blur(3px) brightness(120%)');
    expect(css).toContain('clip-path: inset(0% 50% 0% 0%)');
    expect(css).toContain('clip-path: none');

    expect(css).toContain('.chummy-meta {');
    expect(css).toContain('chummy-elem-bubbleUsername-entrance');
    expect(css).toContain('calc(var(--chummy-stagger-index, 0) * 20ms + 0ms)');
    expect(css).not.toContain('chummy-elem-bubbleUsername-exit');

    expect(css).toContain('.chummy-message.is-exiting .chummy-text-inner');
    expect(css).toContain('chummy-elem-bubbleTextInner-exit');
    expect(css).toContain('.chummy-message.is-exiting .chummy-author-text');
    expect(css).toContain('chummy-elem-bubbleUsernameInner-exit');
    expect(css).toContain('.chummy-author-text {');
    expect(css).toContain('chummy-elem-bubbleUsernameInner-rotate');
    expect(css).toContain('animation-play-state: paused');
    expect(css).toContain('chummy-bubble-loop');
    // intensity: 2 scales loop-pulse amplitude (1.08 -> 1.16)
    expect(css).toContain('scale(1.16, 1.16)');
  });

  it('compiles vector placement with interpolation, loop modes, and acceleration/deceleration', () => {
    const els = createDefaultElementAnimations();
    const baseVector = applyBuiltInPresetToTrack('entrance', 'vec-rise');
    els.bubbleText.entrance = {
      ...baseVector,
      delayMs: 100,
      vector: {
        ...baseVector.vector,
        delayMs: 100,
        durationMs: 600,
        speed: 1.5,
        acceleration: 0.6,
        deceleration: 0.2,
        distancePx: 50
      }
    };
    els.bubbleText.exit = {
      ...applyBuiltInPresetToTrack('exit', 'vec-from-left'),
      enabled: true
    };
    els.bubble.loop = {
      ...applyBuiltInPresetToTrack('loop', 'vec-orbit-loop'),
      enabled: true
    };
    els.bubbleTextInner.loop = {
      ...applyBuiltInPresetToTrack('loop', 'vec-orbit-loop'),
      vector: {
        ...applyBuiltInPresetToTrack('loop', 'vec-orbit-loop').vector,
        loop: 'restart',
        interpolation: 'linear',
        easing: 'linear'
      }
    };
    els.bubbleUsername.idle = {
      ...applyBuiltInPresetToTrack('idle', 'vec-swoop'),
      vector: {
        ...applyBuiltInPresetToTrack('idle', 'vec-swoop').vector,
        interpolation: 'steps'
      }
    };
    const css = compileOverlayDesignCss(designWith(els));

    const start = css.indexOf('@keyframes chummy-elem-bubbleText-entrance');
    const end = css.indexOf('}', css.indexOf('100%', start)) + 1;
    const entranceKf = css.slice(start, end);
    // Warped samples create intermediate keyframes between 0% and 100%.
    const offsets = Array.from(entranceKf.matchAll(/(\d+(?:\.\d+)?)% \{/g)).map((m) => Number(m[1]));
    expect(offsets.length).toBeGreaterThan(6);
    expect(offsets[0]).toBe(0);
    expect(offsets[offsets.length - 1]).toBe(100);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    // Acceleration: at 50% time the point has covered less than half the 42px path
    // (halfway would be 21px; slow start keeps it above 21px).
    const midIndex = offsets.findIndex((offset) => offset === 50);
    if (midIndex >= 0) {
      const midLine = entranceKf.split('\n')[midIndex + 1];
      const yMatch = midLine.match(/translate3d\(0px, (-?\d+(?:\.\d+)?)px/);
      const midY = Number(yMatch?.[1]);
      expect(midY).toBeGreaterThan(21);
      expect(midY).toBeLessThan(42);
    }
    // Speed 1.5 => 600 / 1.5 = 400ms; vector delay 100ms
    expect(css).toContain('chummy-elem-bubbleText-entrance 400ms');
    expect(css).toContain(' 100ms 1 normal both');
    // Vector interpolation & easing
    expect(css).toContain('steps(6, end)');
    expect(css).toContain('cubic-bezier(0.45, 0, 0.55, 1)');

    // Exit vector rule
    const exitStart = css.indexOf('@keyframes chummy-elem-bubbleText-exit');
    expect(exitStart).toBeGreaterThan(-1);
    expect(css).toContain('.chummy-message.is-exiting .chummy-text');
    // Ping-pong loop includes a midpoint returning toward start
    const loopStart = css.indexOf('@keyframes chummy-bubble-loop');
    const loopKf = css.slice(loopStart, css.indexOf('}', css.indexOf('100%', loopStart)) + 1);
    expect(loopKf).toContain('50% {');
    expect(css).toContain('chummy-bubble-loop 2200ms');
    expect(css).toContain('infinite alternate');
    // Restart loop
    const restartStart = css.indexOf('@keyframes chummy-elem-bubbleTextInner-loop');
    expect(restartStart).toBeGreaterThan(-1);
    expect(css).toContain('chummy-elem-bubbleTextInner-loop 2200ms linear');
  });

  it('derives visible motion from animation names when endpoints are untouched', () => {
    const els = createDefaultElementAnimations();
    els.bubbleText.entrance = createAnimationSpec('entrance', {
      enabled: true,
      animation: 'slide-up',
      distancePx: 24
    });
    els.bubbleUsername.exit = createAnimationSpec('exit', {
      enabled: true,
      animation: 'flip-out',
      distancePx: 24
    });
    els.bubbleTextInner.entrance = createAnimationSpec('entrance', {
      enabled: true,
      animation: 'zoom-blur',
      perspective: 800
    });
    const css = compileOverlayDesignCss(designWith(els));
    const textStart = css.indexOf('@keyframes chummy-elem-bubbleText-entrance');
    const textKf = css.slice(textStart, css.indexOf('}', css.indexOf('100%', textStart)) + 1);
    expect(textKf).toContain('translate3d(0px, 24px, 0px)');
    expect(textKf).toContain('opacity: 0.00');
    expect(textKf).toContain('translate3d(0px, 0px, 0px)');

    const exitStart = css.indexOf('@keyframes chummy-elem-bubbleUsername-exit');
    const exitKf = css.slice(exitStart, css.indexOf('}', css.indexOf('100%', exitStart)) + 1);
    expect(exitKf).toContain('rotateX(60deg)');
    expect(exitKf).toContain('perspective(600px)');

    const zoomStart = css.indexOf('@keyframes chummy-elem-bubbleTextInner-entrance');
    const zoomKf = css.slice(zoomStart, css.indexOf('}', css.indexOf('100%', zoomStart)) + 1);
    expect(zoomKf).toContain('perspective(800px)');
    expect(zoomKf).toContain('scale(1.06, 1.06)');
    expect(zoomKf).toContain('filter: blur(6px)');
  });

  it('honors manual endpoint overrides over animation name defaults', () => {
    const els = createDefaultElementAnimations();
    els.bubbleText.entrance = createAnimationSpec('entrance', {
      enabled: true,
      animation: 'slide-up',
      distancePx: 24,
      startTranslateX: 40,
      startOpacity: 0.5
    });
    const css = compileOverlayDesignCss(designWith(els));
    const start = css.indexOf('@keyframes chummy-elem-bubbleText-entrance');
    const kf = css.slice(start, css.indexOf('}', css.indexOf('100%', start)) + 1);
    expect(kf).toContain('translate3d(40px, 24px, 0px)');
    expect(kf).toContain('opacity: 0.50');
  });
});

describe('Preset export/import with rich animations', () => {
  it('round-trips custom element tracks and custom presets through a preset file', () => {
    const els = createDefaultElementAnimations();
    els.bubbleText.entrance = {
      ...applyBuiltInPresetToTrack('entrance', 'vec-spiral'),
      customKeyframes: [{ offset: 0, opacity: 0, scaleX: 0.4, scaleY: 0.4 }],
      useCustomKeyframes: true
    };
    els.bubble.rotate = {
      ...applyBuiltInPresetToTrack('rotate', 'rotate-tilt'),
      enabled: true
    };
    const customPresets = sanitizeCustomPresets([
      {
        id: 'custom-swoop',
        name: 'My Swoop',
        category: 'entrance',
        description: 'custom',
        spec: {
          ...applyBuiltInPresetToTrack('entrance', 'vec-swoop'),
          vector: { ...applyBuiltInPresetToTrack('entrance', 'vec-swoop').vector, acceleration: 0.3 }
        }
      }
    ]);
    const design = {
      ...structuredClone(DEFAULT_OVERLAY_DESIGN),
      anim: {
        ...structuredClone(DEFAULT_OVERLAY_DESIGN.anim),
        elements: els,
        customPresets
      }
    };
    const file = buildOverlayPresetFile({
      name: 'Rich preset',
      design,
      customCss: '.chummy-message { }'
    });
    const parsed = parseOverlayPresetFile(JSON.stringify(file));
    expect(parsed.design.anim.elements?.bubbleText.entrance.animation).toBe('vector-placement');
    expect(parsed.design.anim.elements?.bubbleText.entrance.vector.rotateFrom).toBe(-110);
    expect(parsed.design.anim.elements?.bubbleText.entrance.customKeyframes[0].scaleX).toBe(0.4);
    expect(parsed.design.anim.elements?.bubble.rotate.enabled).toBe(true);
    expect(parsed.design.anim.customPresets).toHaveLength(1);
    expect(parsed.design.anim.customPresets?.[0].name).toBe('My Swoop');
    expect(parsed.design.anim.customPresets?.[0].spec.vector.acceleration).toBe(0.3);
    expect(parsed.customCss).toBe('.chummy-message { }');
  });
});
