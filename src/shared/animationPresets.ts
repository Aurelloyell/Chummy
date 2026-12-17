import {
  AnimationElementKey,
  AnimationKeyframePoint,
  AnimationPresetCategory,
  AnimationSpec,
  AnimationTrackKey,
  CustomAnimationPreset,
  ElementAnimationSet,
  ElementAnimationsConfig,
  ElementTrackConfig,
  VectorPlacementConfig
} from './types.js';

export interface AnimationPresetCategoryInfo {
  id: AnimationPresetCategory;
  label: string;
  description: string;
}

export interface AnimationPresetDefinition {
  id: string;
  label: string;
  category: AnimationPresetCategory;
  description: string;
  spec: ElementTrackConfig;
}

export interface AnimationElementInfo {
  key: AnimationElementKey;
  label: string;
  description: string;
}

export const ANIMATION_ELEMENT_INFO: AnimationElementInfo[] = [
  {
    key: 'bubble',
    label: 'Chat Bubble',
    description: 'The whole message bubble and its background layers.'
  },
  {
    key: 'bubbleText',
    label: 'Bubble Text',
    description: 'The message text block inside the bubble.'
  },
  {
    key: 'bubbleTextInner',
    label: 'Text Inside Bubble Text',
    description: 'The inline text and emoji run inside the message text block.'
  },
  {
    key: 'bubbleUsername',
    label: 'Bubble Username',
    description: 'The username pill / header metadata row.'
  },
  {
    key: 'bubbleUsernameInner',
    label: 'Text Inside Bubble Username',
    description: 'The username text run inside the username row.'
  }
];

export const ANIMATION_PRESET_CATEGORIES: AnimationPresetCategoryInfo[] = [
  { id: 'entrance', label: 'Entrance', description: 'Plays once when a message enters the overlay.' },
  { id: 'exit', label: 'Exit', description: 'Plays when a message leaves the overlay.' },
  { id: 'idle', label: 'Idle', description: 'Subtle ambient motion while a message stays visible.' },
  { id: 'loop', label: 'Looping', description: 'Continuous looping motion while visible.' },
  { id: 'rotate', label: 'Rotating', description: 'Spin / pendulum rotations while visible.' },
  { id: 'vector', label: 'Vector Placement', description: 'Moves a chat element into place along a vector path.' }
];

export const ANIMATION_TRACK_LABELS: Record<AnimationTrackKey, string> = {
  entrance: 'Entrance Animation',
  exit: 'Exit Animation',
  idle: 'Idle Animation',
  loop: 'Looping Animation',
  rotate: 'Rotating Animation'
};

export const ANIMATION_TRACK_CATEGORIES: Record<AnimationTrackKey, AnimationPresetCategory[]> = {
  entrance: ['entrance', 'vector'],
  exit: ['exit', 'vector'],
  idle: ['idle', 'vector'],
  loop: ['loop', 'vector'],
  rotate: ['rotate', 'vector']
};

export const DEFAULT_VECTOR_PLACEMENT: VectorPlacementConfig = {
  fromX: 0,
  fromY: 36,
  fromZ: 0,
  toX: 0,
  toY: 0,
  toZ: 0,
  distancePx: 36,
  directionDeg: 90,
  durationMs: 420,
  delayMs: 0,
  easing: 'spring',
  customBezier: '0.22, 1, 0.36, 1',
  interpolation: 'spring',
  rotateFrom: 0,
  rotateTo: 0,
  scaleFrom: 1,
  scaleTo: 1,
  loop: 'none',
  speed: 1,
  acceleration: 0,
  deceleration: 0
};

export const DEFAULT_KEYFRAME_POINT: AnimationKeyframePoint = {
  offset: 50,
  opacity: 1,
  translateX: 0,
  translateY: 0,
  translateZ: 0,
  scaleX: 1,
  scaleY: 1,
  scaleZ: 1,
  rotateX: 0,
  rotateY: 0,
  rotateZ: 0,
  skewX: 0,
  skewY: 0,
  blur: 0,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  dropShadow: 0,
  clipPath: 'none'
};

export function createVectorConfig(
  overrides: Partial<VectorPlacementConfig> = {}
): VectorPlacementConfig {
  return { ...DEFAULT_VECTOR_PLACEMENT, ...overrides };
}

export function createAnimationSpec(
  category: AnimationPresetCategory | AnimationTrackKey,
  overrides: Partial<ElementTrackConfig> = {}
): ElementTrackConfig {
  const continuous = category === 'idle' || category === 'loop' || category === 'rotate';
  const base: ElementTrackConfig = {
    enabled: false,
    presetId: 'none',
    animation: 'none',
    durationMs: continuous ? 2400 : category === 'exit' ? 300 : 240,
    delayMs: 0,
    distancePx: 14,
    easing: continuous ? 'ease-in-out' : 'smooth',
    customBezier: '0.22, 1, 0.36, 1',
    transformOrigin: 'center',
    iterationCount: continuous ? 'infinite' : '1',
    direction: 'normal',
    fillMode: continuous ? 'none' : category === 'exit' ? 'forwards' : 'both',
    playState: 'running',
    playbackRate: 1,
    perspective: 600,
    intensity: 1,
    staggerMs: 0,
    chainAfterEntrance: true,
    startOpacity: 1,
    endOpacity: 1,
    startTranslateX: 0,
    startTranslateY: 0,
    startTranslateZ: 0,
    endTranslateX: 0,
    endTranslateY: 0,
    endTranslateZ: 0,
    startScaleX: 1,
    startScaleY: 1,
    startScaleZ: 1,
    endScaleX: 1,
    endScaleY: 1,
    endScaleZ: 1,
    startRotateX: 0,
    startRotateY: 0,
    startRotateZ: 0,
    endRotateX: 0,
    endRotateY: 0,
    endRotateZ: 0,
    startSkewX: 0,
    startSkewY: 0,
    endSkewX: 0,
    endSkewY: 0,
    startBlur: 0,
    endBlur: 0,
    startBrightness: 100,
    endBrightness: 100,
    startContrast: 100,
    endContrast: 100,
    startSaturation: 100,
    endSaturation: 100,
    startDropShadow: 0,
    endDropShadow: 0,
    startClipPath: 'none',
    endClipPath: 'none',
    useCustomKeyframes: false,
    customKeyframes: [],
    vector: createVectorConfig()
  };
  return {
    ...base,
    ...overrides,
    vector: createVectorConfig(overrides.vector),
    customKeyframes: Array.isArray(overrides.customKeyframes)
      ? overrides.customKeyframes.map((point) => ({ ...point }))
      : []
  };
}

function preset(
  id: string,
  label: string,
  category: AnimationPresetCategory,
  description: string,
  overrides: Partial<ElementTrackConfig>
): AnimationPresetDefinition {
  return {
    id,
    label,
    category,
    description,
    spec: createAnimationSpec(category, {
      ...overrides,
      enabled: true,
      presetId: id
    })
  };
}

function vectorPreset(
  id: string,
  label: string,
  description: string,
  vector: Partial<VectorPlacementConfig>,
  extra: Partial<ElementTrackConfig> = {}
): AnimationPresetDefinition {
  const mergedVector = createVectorConfig(vector);
  return preset(id, label, 'vector', description, {
    animation: 'vector-placement',
    durationMs: mergedVector.durationMs,
    delayMs: mergedVector.delayMs,
    easing: mergedVector.easing,
    customBezier: mergedVector.customBezier,
    distancePx: mergedVector.distancePx,
    startOpacity: 0,
    endOpacity: 1,
    vector: mergedVector,
    ...extra
  });
}

export const BUILTIN_ANIMATION_PRESETS: AnimationPresetDefinition[] = [
  preset('in-none', 'None', 'entrance', 'No entrance animation.', { animation: 'none' }),
  preset('in-fade', 'Fade In', 'entrance', 'Fade opacity from transparent to solid.', {
    animation: 'fade',
    startOpacity: 0,
    endOpacity: 1
  }),
  preset('in-slide-up', 'Slide Up', 'entrance', 'Slide upward into place while fading in.', {
    animation: 'slide-up',
    startOpacity: 0,
    startTranslateY: 14
  }),
  preset('in-slide-down', 'Slide Down', 'entrance', 'Slide downward into place while fading in.', {
    animation: 'slide-down',
    startOpacity: 0,
    startTranslateY: -14
  }),
  preset('in-slide-left', 'Slide From Left', 'entrance', 'Slide in from the left edge.', {
    animation: 'slide-left',
    startOpacity: 0,
    startTranslateX: -14
  }),
  preset('in-slide-right', 'Slide From Right', 'entrance', 'Slide in from the right edge.', {
    animation: 'slide-right',
    startOpacity: 0,
    startTranslateX: 14
  }),
  preset('in-pop', 'Pop Scale', 'entrance', 'Scale up from a slightly shrunken state.', {
    animation: 'pop',
    startOpacity: 0,
    startScaleX: 0.84,
    startScaleY: 0.84
  }),
  preset('in-pop-elastic', 'Elastic Pop', 'entrance', 'Overshoot scale pop with a soft settle.', {
    animation: 'pop-elastic',
    startOpacity: 0,
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, opacity: 0, scaleX: 0.65, scaleY: 0.65 },
      { offset: 55, opacity: 1, scaleX: 1.08, scaleY: 1.08 },
      { offset: 78, opacity: 1, scaleX: 0.96, scaleY: 0.96 },
      { offset: 100, opacity: 1, scaleX: 1, scaleY: 1 }
    ]
  }),
  preset('in-bounce', 'Spring Bounce', 'entrance', 'Bounce up into place with a small overshoot.', {
    animation: 'bounce',
    startOpacity: 0,
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, opacity: 0, scaleX: 0.75, scaleY: 0.75, translateY: 8 },
      { offset: 65, opacity: 1, scaleX: 1.04, scaleY: 1.04, translateY: -2 },
      { offset: 100, opacity: 1, scaleX: 1, scaleY: 1, translateY: 0 }
    ]
  }),
  preset('in-flip-x', '3D Flip X', 'entrance', 'Perspective flip around the horizontal axis.', {
    animation: 'flip-x',
    startOpacity: 0,
    perspective: 600,
    startRotateX: -55
  }),
  preset('in-flip-y', '3D Flip Y', 'entrance', 'Perspective flip around the vertical axis.', {
    animation: 'flip-y',
    startOpacity: 0,
    perspective: 600,
    startRotateY: 55
  }),
  preset('in-rotate-in', 'Rotate In', 'entrance', 'Small counter-rotation settles to zero.', {
    animation: 'rotate-in',
    startOpacity: 0,
    startRotateZ: -10,
    startScaleX: 0.88,
    startScaleY: 0.88
  }),
  preset('in-zoom-blur', 'Zoom Blur', 'entrance', 'Zoom out from a blurred oversized state.', {
    animation: 'zoom-blur',
    startOpacity: 0,
    startBlur: 6,
    startScaleX: 1.06,
    startScaleY: 1.06
  }),
  preset('in-skew-slide', 'Skew Slide', 'entrance', 'Slide in with a skew that straightens out.', {
    animation: 'skew-slide',
    startOpacity: 0,
    startTranslateX: -14,
    startSkewX: -10
  }),

  preset('out-none', 'Instant Remove', 'exit', 'Remove immediately without an exit animation.', {
    animation: 'none'
  }),
  preset('out-fade', 'Fade Out', 'exit', 'Fade opacity out.', {
    animation: 'fade',
    startOpacity: 1,
    endOpacity: 0
  }),
  preset('out-pop-out', 'Pop Out', 'exit', 'Briefly swell then shrink away.', {
    animation: 'pop-out',
    startOpacity: 1,
    endOpacity: 0,
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, opacity: 1, scaleX: 1, scaleY: 1 },
      { offset: 25, opacity: 1, scaleX: 1.06, scaleY: 1.06 },
      { offset: 100, opacity: 0, scaleX: 0.65, scaleY: 0.65 }
    ]
  }),
  preset('out-slide-up', 'Slide Up & Fade', 'exit', 'Exit upward while fading out.', {
    animation: 'slide-up',
    startOpacity: 1,
    endOpacity: 0,
    endTranslateY: -14
  }),
  preset('out-slide-down', 'Slide Down & Fade', 'exit', 'Exit downward while fading out.', {
    animation: 'slide-down',
    startOpacity: 1,
    endOpacity: 0,
    endTranslateY: 14
  }),
  preset('out-slide-left', 'Slide Left & Fade', 'exit', 'Exit toward the left while fading out.', {
    animation: 'slide-left',
    startOpacity: 1,
    endOpacity: 0,
    endTranslateX: -14
  }),
  preset('out-slide-right', 'Slide Right & Fade', 'exit', 'Exit toward the right while fading out.', {
    animation: 'slide-right',
    startOpacity: 1,
    endOpacity: 0,
    endTranslateX: 14
  }),
  preset('out-shrink', 'Shrink Scale', 'exit', 'Shrink away while fading out.', {
    animation: 'shrink',
    startOpacity: 1,
    endOpacity: 0,
    endScaleX: 0.8,
    endScaleY: 0.8
  }),
  preset('out-blur-out', 'Blur Dissolve', 'exit', 'Blur and shrink away.', {
    animation: 'blur-out',
    startOpacity: 1,
    endOpacity: 0,
    endBlur: 8,
    endScaleX: 0.96,
    endScaleY: 0.96
  }),
  preset('out-flip-out', '3D Flip Out', 'exit', 'Flip away around the horizontal axis.', {
    animation: 'flip-out',
    startOpacity: 1,
    endOpacity: 0,
    perspective: 600,
    endRotateX: 60
  }),
  preset('out-rotate-out', 'Rotate Out', 'exit', 'Rotate and shrink away.', {
    animation: 'rotate-out',
    startOpacity: 1,
    endOpacity: 0,
    endRotateZ: 12,
    endScaleX: 0.82,
    endScaleY: 0.82
  }),

  preset('idle-float', 'Idle Float', 'idle', 'Gently bobs up and down.', {
    animation: 'idle-float',
    durationMs: 2800,
    easing: 'ease-in-out',
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, translateY: 0, opacity: 1 },
      { offset: 50, translateY: -6, opacity: 1 },
      { offset: 100, translateY: 0, opacity: 1 }
    ]
  }),
  preset('idle-breathe', 'Idle Breathe', 'idle', 'Softly scales and dims like breathing.', {
    animation: 'idle-breathe',
    durationMs: 2600,
    easing: 'ease-in-out',
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, scaleX: 1, scaleY: 1, opacity: 1 },
      { offset: 50, scaleX: 1.04, scaleY: 1.04, opacity: 0.82 },
      { offset: 100, scaleX: 1, scaleY: 1, opacity: 1 }
    ]
  }),
  preset('idle-sway', 'Idle Sway', 'idle', 'Slow left/right sway.', {
    animation: 'idle-sway',
    durationMs: 3200,
    easing: 'ease-in-out',
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, rotateZ: -3, opacity: 1 },
      { offset: 50, rotateZ: 3, opacity: 1 },
      { offset: 100, rotateZ: -3, opacity: 1 }
    ]
  }),
  preset('idle-glow', 'Idle Glow', 'idle', 'Brightness and saturation pulse.', {
    animation: 'idle-glow',
    durationMs: 2400,
    easing: 'ease-in-out',
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, brightness: 100, saturation: 100 },
      { offset: 50, brightness: 128, saturation: 112 },
      { offset: 100, brightness: 100, saturation: 100 }
    ]
  }),

  preset('loop-pulse', 'Loop Pulse', 'loop', 'Repeated heartbeat scale pulse.', {
    animation: 'loop-pulse',
    durationMs: 1600,
    easing: 'ease-in-out',
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, scaleX: 1, scaleY: 1, opacity: 1 },
      { offset: 50, scaleX: 1.08, scaleY: 1.08, opacity: 1 },
      { offset: 100, scaleX: 1, scaleY: 1, opacity: 1 }
    ]
  }),
  preset('loop-bounce', 'Loop Bounce', 'loop', 'Repeated cartoon bounce.', {
    animation: 'loop-bounce',
    durationMs: 1400,
    easing: 'ease-in-out',
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, translateY: 0, scaleX: 1, scaleY: 1 },
      { offset: 40, translateY: -8, scaleX: 1.04, scaleY: 1.04 },
      { offset: 70, translateY: 0, scaleX: 0.97, scaleY: 0.97 },
      { offset: 100, translateY: 0, scaleX: 1, scaleY: 1 }
    ]
  }),
  preset('loop-wiggle', 'Loop Wiggle', 'loop', 'Playful rotational wiggle.', {
    animation: 'loop-wiggle',
    durationMs: 1500,
    easing: 'ease-in-out',
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, rotateZ: 0 },
      { offset: 20, rotateZ: -5 },
      { offset: 40, rotateZ: 4 },
      { offset: 60, rotateZ: -3 },
      { offset: 80, rotateZ: 2 },
      { offset: 100, rotateZ: 0 }
    ]
  }),
  preset('loop-breathe-glow', 'Loop Glow', 'loop', 'Looping glow and saturation swell.', {
    animation: 'loop-breathe-glow',
    durationMs: 2000,
    easing: 'ease-in-out',
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, brightness: 100, saturation: 100, opacity: 1 },
      { offset: 50, brightness: 134, saturation: 118, opacity: 0.9 },
      { offset: 100, brightness: 100, saturation: 100, opacity: 1 }
    ]
  }),

  preset('rotate-cw', 'Spin Clockwise', 'rotate', 'Continuous linear clockwise rotation.', {
    animation: 'rotate-cw',
    durationMs: 3200,
    easing: 'linear',
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, rotateZ: 0 },
      { offset: 100, rotateZ: 360 }
    ]
  }),
  preset('rotate-ccw', 'Spin Counter-Clockwise', 'rotate', 'Continuous linear counter-clockwise rotation.', {
    animation: 'rotate-ccw',
    durationMs: 3200,
    easing: 'linear',
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, rotateZ: 0 },
      { offset: 100, rotateZ: -360 }
    ]
  }),
  preset('rotate-pendulum', 'Pendulum Swing', 'rotate', 'Swings back and forth around the origin.', {
    animation: 'rotate-pendulum',
    durationMs: 2400,
    easing: 'ease-in-out',
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, rotateZ: -8 },
      { offset: 50, rotateZ: 8 },
      { offset: 100, rotateZ: -8 }
    ]
  }),
  preset('rotate-tilt', '3D Tilt Rock', 'rotate', 'Rocks in 3D around the horizontal axis.', {
    animation: 'rotate-tilt',
    durationMs: 2200,
    easing: 'ease-in-out',
    perspective: 700,
    useCustomKeyframes: true,
    customKeyframes: [
      { offset: 0, rotateX: -10, rotateZ: -2 },
      { offset: 50, rotateX: 10, rotateZ: 2 },
      { offset: 100, rotateX: -10, rotateZ: -2 }
    ]
  }),

  vectorPreset('vec-rise', 'Vector Rise', 'Rise from below along Y.', {
    fromX: 0, fromY: 42, fromZ: 0, toX: 0, toY: 0, toZ: 0,
    distancePx: 42, directionDeg: 90, rotateFrom: -4, rotateTo: 0,
    scaleFrom: 0.92, scaleTo: 1, durationMs: 420, easing: 'spring', interpolation: 'spring'
  }),
  vectorPreset('vec-drop', 'Vector Drop', 'Drop from above along Y.', {
    fromX: 0, fromY: -42, fromZ: 0, toX: 0, toY: 0, toZ: 0,
    distancePx: 42, directionDeg: 270, rotateFrom: 4, rotateTo: 0,
    scaleFrom: 0.92, scaleTo: 1, durationMs: 420, easing: 'spring', interpolation: 'spring'
  }),
  vectorPreset('vec-from-left', 'Vector From Left', 'Travel in from the left along X.', {
    fromX: -48, fromY: 0, fromZ: 0, toX: 0, toY: 0, toZ: 0,
    distancePx: 48, directionDeg: 0, rotateFrom: 0, rotateTo: 0,
    scaleFrom: 0.9, scaleTo: 1, durationMs: 400, easing: 'smooth', interpolation: 'smooth'
  }),
  vectorPreset('vec-from-right', 'Vector From Right', 'Travel in from the right along X.', {
    fromX: 48, fromY: 0, fromZ: 0, toX: 0, toY: 0, toZ: 0,
    distancePx: 48, directionDeg: 180, rotateFrom: 0, rotateTo: 0,
    scaleFrom: 0.9, scaleTo: 1, durationMs: 400, easing: 'smooth', interpolation: 'smooth'
  }),
  vectorPreset('vec-depth', 'Vector Depth Pop', 'Move forward on Z while scaling up.', {
    fromX: 0, fromY: 10, fromZ: -140, toX: 0, toY: 0, toZ: 0,
    distancePx: 140, directionDeg: 0, rotateFrom: 0, rotateTo: 0,
    scaleFrom: 0.7, scaleTo: 1, durationMs: 460, easing: 'spring', interpolation: 'spring'
  }),
  vectorPreset('vec-spiral', 'Vector Spiral', 'Arc in with rotation and scale on X, Y and Z.', {
    fromX: 32, fromY: 22, fromZ: -20, toX: 0, toY: 0, toZ: 0,
    distancePx: 44, directionDeg: 35, rotateFrom: -110, rotateTo: 0,
    scaleFrom: 0.55, scaleTo: 1, durationMs: 520, easing: 'smooth', interpolation: 'smooth'
  }),
  vectorPreset('vec-swoop', 'Vector Swoop', 'Sweep in from the lower-left with a tilt.', {
    fromX: -36, fromY: 18, fromZ: 0, toX: 0, toY: 0, toZ: 0,
    distancePx: 40, directionDeg: 27, rotateFrom: 12, rotateTo: 0,
    scaleFrom: 0.8, scaleTo: 1, durationMs: 440, easing: 'smooth', interpolation: 'smooth'
  }),
  vectorPreset('vec-orbit-loop', 'Vector Orbit Loop', 'Ping-pong side to side as a looping motion.', {
    fromX: -14, fromY: 0, fromZ: 0, toX: 14, toY: 0, toZ: 0,
    distancePx: 14, directionDeg: 0, rotateFrom: -6, rotateTo: 6,
    scaleFrom: 1, scaleTo: 1, durationMs: 2200, easing: 'ease-in-out',
    interpolation: 'smooth', loop: 'ping-pong', speed: 1
  }, { startOpacity: 1, endOpacity: 1 })
];

export function findBuiltInPreset(id: string): AnimationPresetDefinition | undefined {
  return BUILTIN_ANIMATION_PRESETS.find((item) => item.id === id);
}

export function presetsForTrack(
  track: AnimationTrackKey,
  customPresets: CustomAnimationPreset[] = []
): Array<{ id: string; label: string; category: AnimationPresetCategory; description: string; custom: boolean }> {
  const cats = ANIMATION_TRACK_CATEGORIES[track];
  const builtIns = BUILTIN_ANIMATION_PRESETS.filter((item) => cats.includes(item.category)).map(
    (item) => ({ ...item, custom: false })
  );
  const customs = customPresets
    .filter((item) => cats.includes(item.category))
    .map((item) => ({
      id: item.id,
      label: item.name,
      category: item.category,
      description: item.description,
      custom: true
    }));
  return [...builtIns, ...customs];
}

/**
 * Build a full track spec from a preset when applying it in a given track slot.
 * Vector presets adapt cleanly to loop tracks (infinite iteration).
 */
export function buildSpecFromPreset(
  track: AnimationTrackKey,
  sourceSpec: ElementTrackConfig,
  presetId: string,
  vectorAsLoop = false
): ElementTrackConfig {
  const continuous = track === 'idle' || track === 'loop' || track === 'rotate';
  const base = createAnimationSpec(track);
  const spec: ElementTrackConfig = {
    ...base,
    ...sourceSpec,
    enabled: sourceSpec.enabled,
    presetId,
    vector: createVectorConfig(sourceSpec.vector),
    customKeyframes: (sourceSpec.customKeyframes || []).map((point) => ({ ...point }))
  };
  if (continuous) {
    spec.iterationCount = 'infinite';
    spec.fillMode = 'none';
    if (spec.animation === 'vector-placement') {
      if (spec.vector.loop === 'none') spec.vector.loop = 'ping-pong';
      if (vectorAsLoop || spec.vector.durationMs === DEFAULT_VECTOR_PLACEMENT.durationMs) {
        spec.vector.durationMs = 2200;
        spec.durationMs = 2200;
      }
    }
  } else if (spec.animation === 'vector-placement') {
    spec.fillMode = track === 'exit' ? 'forwards' : 'both';
    spec.iterationCount = '1';
  }
  return spec;
}

export function applyBuiltInPresetToTrack(
  track: AnimationTrackKey,
  presetId: string
): ElementTrackConfig {
  const found = findBuiltInPreset(presetId);
  if (!found) {
    const base = createAnimationSpec(track);
    return { ...base, animation: 'none', presetId: 'none' };
  }
  return buildSpecFromPreset(track, found.spec, presetId, track !== 'entrance' && track !== 'exit');
}

export function applyCustomPresetToTrack(
  track: AnimationTrackKey,
  preset: CustomAnimationPreset
): ElementTrackConfig {
  return buildSpecFromPreset(track, preset.spec, preset.id, track !== 'entrance' && track !== 'exit');
}

/** Build a legacy entrance/exit track (old fields only) into the richer spec shape. */
export function buildLegacyTrackSpec(
  track: 'entrance' | 'exit',
  legacy: {
    enabled?: boolean;
    animation?: string;
    durationMs?: number;
    delayMs?: number;
    distancePx?: number;
    easing?: string;
    customBezier?: string;
    transformOrigin?: string;
    staggerMs?: number;
    fillMode?: string;
    direction?: string;
    iterationCount?: string;
  }
): ElementTrackConfig {
  const animation = String(legacy.animation || 'fade');
  const presetId =
    track === 'entrance' ? `in-${animation}` : `out-${animation}`;
  const builtIn =
    BUILTIN_ANIMATION_PRESETS.find(
      (item) => item.category === track && item.spec.animation === animation
    ) ||
    BUILTIN_ANIMATION_PRESETS.find((item) => item.id === presetId);
  const base = createAnimationSpec(track);
  const resolved = builtIn
    ? buildSpecFromPreset(track, builtIn.spec, builtIn.id)
    : { ...base, animation: animation as ElementTrackConfig['animation'], presetId };
  if (!builtIn) {
    // Legacy animation types are all listed above; unknown values degrade to none.
    resolved.animation = 'none';
    resolved.presetId = 'none';
  }
  const distance = typeof legacy.distancePx === 'number' ? legacy.distancePx : resolved.distancePx;
  // Legacy `distancePx` drives slide / skew offset magnitudes.
  if (builtIn && distance !== resolved.distancePx) {
    const delta = distance - resolved.distancePx;
    if (Math.abs(resolved.startTranslateX) > 0.001) {
      resolved.startTranslateX += Math.sign(resolved.startTranslateX) * delta;
    }
    if (Math.abs(resolved.startTranslateY) > 0.001) {
      resolved.startTranslateY += Math.sign(resolved.startTranslateY) * delta;
    }
    if (Math.abs(resolved.endTranslateX) > 0.001) {
      resolved.endTranslateX += Math.sign(resolved.endTranslateX) * delta;
    }
    if (Math.abs(resolved.endTranslateY) > 0.001) {
      resolved.endTranslateY += Math.sign(resolved.endTranslateY) * delta;
    }
    if (resolved.animation === 'zoom-blur' && delta !== 0) {
      // Zoom blur distance remains a legacy hint; blur amount stays preset-driven.
    }
    resolved.distancePx = distance;
  }
  resolved.enabled = legacy.enabled !== false;
  if (typeof legacy.durationMs === 'number' && Number.isFinite(legacy.durationMs)) {
    resolved.durationMs = legacy.durationMs;
  }
  if (typeof legacy.delayMs === 'number' && Number.isFinite(legacy.delayMs)) {
    resolved.delayMs = legacy.delayMs;
  }
  if (typeof legacy.easing === 'string') resolved.easing = legacy.easing as ElementTrackConfig['easing'];
  if (typeof legacy.customBezier === 'string') resolved.customBezier = legacy.customBezier;
  if (typeof legacy.transformOrigin === 'string') {
    resolved.transformOrigin = legacy.transformOrigin as ElementTrackConfig['transformOrigin'];
  }
  if (typeof legacy.staggerMs === 'number') resolved.staggerMs = legacy.staggerMs;
  if (typeof legacy.fillMode === 'string') resolved.fillMode = legacy.fillMode as ElementTrackConfig['fillMode'];
  if (typeof legacy.direction === 'string') resolved.direction = legacy.direction as ElementTrackConfig['direction'];
  if (typeof legacy.iterationCount === 'string') {
    resolved.iterationCount = legacy.iterationCount as ElementTrackConfig['iterationCount'];
  }
  return resolved;
}

function makeTrack(presetId: string, enabled: boolean): ElementTrackConfig {
  const found = findBuiltInPreset(presetId);
  if (!found) return createAnimationSpec('entrance', { enabled, presetId, animation: 'none' });
  return { ...buildSpecFromPreset(found.category === 'exit' ? 'exit' : 'entrance', found.spec, presetId), enabled };
}

function makeLoopTrack(presetId: string, enabled = false): ElementTrackConfig {
  const found = findBuiltInPreset(presetId);
  if (!found) return createAnimationSpec('loop', { enabled, presetId, animation: 'none' });
  return {
    ...buildSpecFromPreset(found.category === 'rotate' ? 'rotate' : found.category === 'idle' ? 'idle' : 'loop', found.spec, presetId, true),
    enabled
  };
}

export function createDefaultElementAnimations(): ElementAnimationsConfig {
  const bubbleEntrance = makeTrack('in-slide-up', true);
  bubbleEntrance.durationMs = 220;
  bubbleEntrance.distancePx = 14;
  bubbleEntrance.transformOrigin = 'bottom left';
  bubbleEntrance.staggerMs = 40;

  const bubbleExit = makeTrack('out-fade', true);
  bubbleExit.durationMs = 320;
  bubbleExit.distancePx = 14;
  bubbleExit.easing = 'smooth';
  bubbleExit.fillMode = 'forwards';

  const bubbleTextEntrance = makeTrack('in-slide-up', false);
  bubbleTextEntrance.delayMs = 40;
  bubbleTextEntrance.transformOrigin = 'left center';
  const bubbleTextInnerEntrance = makeTrack('in-fade', false);
  bubbleTextInnerEntrance.delayMs = 80;
  bubbleTextInnerEntrance.transformOrigin = 'left center';
  const bubbleUsernameEntrance = makeTrack('in-pop', false);
  bubbleUsernameEntrance.delayMs = 20;
  bubbleUsernameEntrance.transformOrigin = 'left center';
  const bubbleUsernameInnerEntrance = makeTrack('in-slide-left', false);
  bubbleUsernameInnerEntrance.delayMs = 70;
  bubbleUsernameInnerEntrance.transformOrigin = 'left center';

  const emptySet = (entrance: ElementTrackConfig): ElementAnimationSet => ({
    entrance,
    exit: { ...makeTrack('out-fade', false), durationMs: 240, delayMs: 0 },
    idle: { ...makeLoopTrack('idle-float', false), durationMs: 2800 },
    loop: { ...makeLoopTrack('loop-pulse', false), durationMs: 1600 },
    rotate: { ...makeLoopTrack('rotate-cw', false), durationMs: 3200, easing: 'linear' }
  });

  return {
    bubble: {
      entrance: bubbleEntrance,
      exit: bubbleExit,
      idle: { ...makeLoopTrack('idle-float', false), durationMs: 2800 },
      loop: { ...makeLoopTrack('loop-pulse', false), durationMs: 1600 },
      rotate: { ...makeLoopTrack('rotate-cw', false), durationMs: 3200, easing: 'linear' }
    },
    bubbleText: emptySet(bubbleTextEntrance),
    bubbleTextInner: emptySet(bubbleTextInnerEntrance),
    bubbleUsername: emptySet(bubbleUsernameEntrance),
    bubbleUsernameInner: emptySet(bubbleUsernameInnerEntrance)
  };
}

export const ANIMATION_ELEMENT_KEYS: AnimationElementKey[] = [
  'bubble',
  'bubbleText',
  'bubbleTextInner',
  'bubbleUsername',
  'bubbleUsernameInner'
];

export const ANIMATION_TRACK_KEYS: AnimationTrackKey[] = [
  'entrance',
  'exit',
  'idle',
  'loop',
  'rotate'
];

export function defaultAnimationSpec() {
  return createAnimationSpec('entrance');
}

export type { AnimationSpec };
