import React, { useMemo, useState } from 'react';
import {
  ANIMATION_ELEMENT_INFO,
  ANIMATION_PRESET_CATEGORIES,
  ANIMATION_TRACK_CATEGORIES,
  ANIMATION_TRACK_KEYS,
  ANIMATION_TRACK_LABELS,
  BUILTIN_ANIMATION_PRESETS,
  applyBuiltInPresetToTrack,
  applyCustomPresetToTrack,
  buildSpecFromPreset,
  createDefaultElementAnimations,
  presetsForTrack
} from '../../../shared/animationPresets';
import {
  AnimationDesignConfig,
  AnimationDirectionMode,
  AnimationEasingId,
  AnimationElementKey,
  AnimationFillMode,
  AnimationId,
  AnimationInterpolationMode,
  AnimationPlayState,
  AnimationPresetCategory,
  AnimationTrackKey,
  CustomAnimationPreset,
  ElementAnimationsConfig,
  ElementTrackConfig,
  HighlightAnimationEffect,
  HighlightDesignConfig,
  OverlayDesignConfig,
  OverlaySettings,
  VectorPlacementConfig
} from '../../../shared/types';
import { DesignRangeInput } from './DesignRangeInput';

interface AnimationDesignerPanelProps {
  overlay: OverlaySettings;
  onUpdateOverlay: (patch: Partial<OverlaySettings>) => void;
  onUpdateAnim: (patch: Partial<AnimationDesignConfig>) => void;
  onUpdateHighlight: (patch: Partial<HighlightDesignConfig>) => void;
  onUpdateDesign: (patch: Partial<OverlayDesignConfig>) => void;
  onReplayIn: () => void;
  onTriggerExit: () => void;
  onPreviewTrack: (
    element: AnimationElementKey,
    trackKey: AnimationTrackKey,
    track: ElementTrackConfig
  ) => void;
}

interface SelectOption<T extends string = string> {
  id: T;
  label: string;
}

const ANIMATION_OPTION_GROUPS: Array<{ label: string; options: Array<SelectOption<AnimationId>> }> = [
  {
    label: 'Basics & Entrance',
    options: [
      { id: 'none', label: 'None' },
      { id: 'fade', label: 'Fade' },
      { id: 'slide-up', label: 'Slide Up' },
      { id: 'slide-down', label: 'Slide Down' },
      { id: 'slide-left', label: 'Slide Left / From Left' },
      { id: 'slide-right', label: 'Slide Right / From Right' },
      { id: 'pop', label: 'Pop Scale' },
      { id: 'pop-elastic', label: 'Elastic Pop' },
      { id: 'bounce', label: 'Spring Bounce' },
      { id: 'flip-x', label: '3D Flip X' },
      { id: 'flip-y', label: '3D Flip Y' },
      { id: 'rotate-in', label: 'Rotate In' },
      { id: 'zoom-blur', label: 'Zoom Blur' },
      { id: 'skew-slide', label: 'Skew Slide' }
    ]
  },
  {
    label: 'Exit',
    options: [
      { id: 'pop-out', label: 'Pop Out' },
      { id: 'shrink', label: 'Shrink' },
      { id: 'blur-out', label: 'Blur Out' },
      { id: 'flip-out', label: '3D Flip Out' },
      { id: 'rotate-out', label: 'Rotate Out' }
    ]
  },
  {
    label: 'Idle',
    options: [
      { id: 'idle-float', label: 'Idle Float' },
      { id: 'idle-breathe', label: 'Idle Breathe' },
      { id: 'idle-sway', label: 'Idle Sway' },
      { id: 'idle-glow', label: 'Idle Glow' }
    ]
  },
  {
    label: 'Looping',
    options: [
      { id: 'loop-pulse', label: 'Loop Pulse' },
      { id: 'loop-bounce', label: 'Loop Bounce' },
      { id: 'loop-wiggle', label: 'Loop Wiggle' },
      { id: 'loop-breathe-glow', label: 'Loop Glow' }
    ]
  },
  {
    label: 'Rotating',
    options: [
      { id: 'rotate-cw', label: 'Spin Clockwise' },
      { id: 'rotate-ccw', label: 'Spin Counter-Clockwise' },
      { id: 'rotate-pendulum', label: 'Pendulum Swing' },
      { id: 'rotate-tilt', label: '3D Tilt Rock' }
    ]
  },
  {
    label: 'Vector Placement',
    options: [{ id: 'vector-placement', label: 'Vector Placement' }]
  }
];

const EASING_OPTIONS: Array<SelectOption<AnimationEasingId>> = [
  { id: 'smooth', label: 'Smooth Out' },
  { id: 'spring', label: 'Spring Overshoot' },
  { id: 'snappy', label: 'Snappy Fast' },
  { id: 'ease-in-out', label: 'Ease In-Out' },
  { id: 'ease-in', label: 'Ease In' },
  { id: 'ease-out', label: 'Ease Out' },
  { id: 'linear', label: 'Linear' },
  { id: 'steps-4', label: 'Steps (4)' },
  { id: 'custom', label: 'Custom Bezier' }
];

const ITERATION_OPTIONS: Array<SelectOption<ElementTrackConfig['iterationCount']>> = [
  { id: '1', label: '1 time' },
  { id: '2', label: '2 times' },
  { id: '3', label: '3 times' },
  { id: '4', label: '4 times' },
  { id: 'infinite', label: 'Infinite loop' }
];

const DIRECTION_OPTIONS: Array<SelectOption<AnimationDirectionMode>> = [
  { id: 'normal', label: 'Normal' },
  { id: 'reverse', label: 'Reverse' },
  { id: 'alternate', label: 'Alternate' },
  { id: 'alternate-reverse', label: 'Alternate Reverse' }
];

const FILL_OPTIONS: Array<SelectOption<AnimationFillMode>> = [
  { id: 'both', label: 'Both' },
  { id: 'forwards', label: 'Forwards' },
  { id: 'backwards', label: 'Backwards' },
  { id: 'none', label: 'None' }
];

const PLAY_OPTIONS: Array<SelectOption<AnimationPlayState>> = [
  { id: 'running', label: 'Running' },
  { id: 'paused', label: 'Paused' }
];

const INTERPOLATION_OPTIONS: Array<SelectOption<AnimationInterpolationMode>> = [
  { id: 'linear', label: 'Linear' },
  { id: 'smooth', label: 'Smooth' },
  { id: 'spring', label: 'Spring' },
  { id: 'steps', label: 'Steps' }
];

const VECTOR_LOOP_OPTIONS: Array<SelectOption<VectorPlacementConfig['loop']>> = [
  { id: 'none', label: 'Play once (or track iteration)' },
  { id: 'ping-pong', label: 'Ping-pong' },
  { id: 'restart', label: 'Restart' }
];

const CLIP_OPTIONS: Array<SelectOption> = [
  { id: 'none', label: 'None' },
  { id: 'inset(0% 50% 0% 0%)', label: 'Inset from right' },
  { id: 'inset(0% 0% 0% 50%)', label: 'Inset from left' },
  { id: 'inset(0% 0% 50% 0%)', label: 'Inset from bottom' },
  { id: 'inset(50% 0% 0% 0%)', label: 'Inset from top' },
  { id: 'inset(10% 10% 10% 10%)', label: 'Inset 10%' },
  { id: 'circle(50% at 50% 50%)', label: 'Circle reveal' },
  { id: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', label: 'Full polygon' },
  { id: 'polygon(0% 0%, 50% 0%, 50% 100%, 0% 100%)', label: 'Left half reveal' }
];

type NumericTrackKey = {
  [K in keyof ElementTrackConfig]: ElementTrackConfig[K] extends number ? K : never;
}[keyof ElementTrackConfig];

interface NumericFieldDef {
  key: NumericTrackKey;
  label: string;
  min: number;
  max: number;
  step?: number;
}

const VISUAL_START_FIELDS: NumericFieldDef[] = [
  { key: 'startBlur', label: 'Blur (px)', min: 0, max: 40, step: 0.5 },
  { key: 'startBrightness', label: 'Brightness (%)', min: 0, max: 300, step: 1 },
  { key: 'startContrast', label: 'Contrast (%)', min: 0, max: 300, step: 1 },
  { key: 'startSaturation', label: 'Saturation (%)', min: 0, max: 300, step: 1 },
  { key: 'startDropShadow', label: 'Drop Shadow (px)', min: 0, max: 60, step: 1 }
];

const VISUAL_END_FIELDS: NumericFieldDef[] = [
  { key: 'endBlur', label: 'Blur (px)', min: 0, max: 40, step: 0.5 },
  { key: 'endBrightness', label: 'Brightness (%)', min: 0, max: 300, step: 1 },
  { key: 'endContrast', label: 'Contrast (%)', min: 0, max: 300, step: 1 },
  { key: 'endSaturation', label: 'Saturation (%)', min: 0, max: 300, step: 1 },
  { key: 'endDropShadow', label: 'Drop Shadow (px)', min: 0, max: 60, step: 1 }
];

function cloneTrack(track: ElementTrackConfig): ElementTrackConfig {
  return {
    ...track,
    vector: { ...track.vector },
    customKeyframes: track.customKeyframes.map((point) => ({ ...point }))
  };
}

function resolveTrack(
  base: ElementTrackConfig,
  raw?: Partial<ElementTrackConfig> | null
): ElementTrackConfig {
  if (!raw) return cloneTrack(base);
  return {
    ...base,
    ...raw,
    vector: { ...base.vector, ...(raw.vector ?? {}) },
    customKeyframes: Array.isArray(raw.customKeyframes)
      ? raw.customKeyframes.map((point) => ({ ...point }))
      : base.customKeyframes.map((point) => ({ ...point }))
  };
}

function resolveElements(raw?: ElementAnimationsConfig): ElementAnimationsConfig {
  const defaults = createDefaultElementAnimations();
  const out = {} as ElementAnimationsConfig;
  for (const info of ANIMATION_ELEMENT_INFO) {
    const base = defaults[info.key];
    const source = raw?.[info.key];
    out[info.key] = {
      entrance: resolveTrack(base.entrance, source?.entrance),
      exit: resolveTrack(base.exit, source?.exit),
      idle: resolveTrack(base.idle, source?.idle),
      loop: resolveTrack(base.loop, source?.loop),
      rotate: resolveTrack(base.rotate, source?.rotate)
    };
  }
  return out;
}

function trackPatchNumber(key: NumericTrackKey, value: number): Partial<ElementTrackConfig> {
  return { [key]: value } as Partial<ElementTrackConfig>;
}

const NumberField: React.FC<{
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
}> = ({ label, value, min, max, step, onChange }) => (
  <label className="anim-field">
    <span className="setting-desc">{label}</span>
    <input
      type="number"
      className="input anim-number"
      min={min}
      max={max}
      step={step ?? 1}
      value={Number.isFinite(value) ? value : 0}
      onChange={(e) => {
        const next = Number(e.target.value);
        if (e.target.value.trim() !== '' && Number.isFinite(next)) onChange(next);
      }}
    />
  </label>
);

const RangeField: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}> = ({ label, value, min, max, step, suffix = '', onChange }) => (
  <label className="range-row">
    <span>
      {label}: {value}
      {suffix}
    </span>
    <DesignRangeInput
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  </label>
);

const SelectField: React.FC<{
  label: string;
  value: string;
  options: Array<SelectOption>;
  onChange: (value: string) => void;
}> = ({ label, value, options, onChange }) => (
  <label className="anim-field">
    <span className="setting-desc">{label}</span>
    <select
      className="select"
      style={{ width: '100%', marginTop: '4px' }}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  </label>
);

function beat(n: number, max: number) {
  return Math.max(0, Math.min(max, n));
}

export const AnimationDesignerPanel: React.FC<AnimationDesignerPanelProps> = ({
  overlay,
  onUpdateOverlay,
  onUpdateAnim,
  onUpdateHighlight,
  onUpdateDesign,
  onReplayIn,
  onTriggerExit,
  onPreviewTrack
}) => {
  const { design } = overlay;
  const { anim, highlight } = design;
  const [activeElement, setActiveElement] = useState<AnimationElementKey>('bubble');
  const [activeTrack, setActiveTrack] = useState<AnimationTrackKey>('entrance');
  const [presetName, setPresetName] = useState('');
  const [presetCategory, setPresetCategory] = useState<AnimationPresetCategory>('entrance');

  const defaultElements = useMemo(() => createDefaultElementAnimations(), []);
  const resolvedElements = useMemo(() => resolveElements(anim.elements), [anim.elements]);
  const customPresets = anim.customPresets ?? [];
  const currentSet = resolvedElements[activeElement];
  const currentTrack = currentSet[activeTrack];
  const activeElementInfo =
    ANIMATION_ELEMENT_INFO.find((info) => info.key === activeElement) ?? ANIMATION_ELEMENT_INFO[0];
  const isContinuous = activeTrack === 'idle' || activeTrack === 'loop' || activeTrack === 'rotate';
  const vector = currentTrack.vector;

  const groupedPresets = useMemo(() => {
    const list = presetsForTrack(activeTrack, customPresets);
    return ANIMATION_TRACK_CATEGORIES[activeTrack]
      .map((category) => {
        const info = ANIMATION_PRESET_CATEGORIES.find((entry) => entry.id === category);
        return {
          category,
          label: info?.label ?? category,
          description: info?.description ?? '',
          items: list.filter((item) => item.category === category)
        };
      })
      .filter((group) => group.items.length > 0);
  }, [activeTrack, customPresets]);

  function syncLegacy(
    element: AnimationElementKey,
    trackKey: AnimationTrackKey,
    next: ElementTrackConfig
  ): Partial<AnimationDesignConfig> {
    if (element !== 'bubble') return {};
    if (trackKey === 'entrance') {
      return {
        inAnimation: next.animation as AnimationDesignConfig['inAnimation'],
        inDurationMs: beat(next.durationMs, 4000),
        inDelayMs: beat(next.delayMs, 3000),
        inDistancePx: beat(next.distancePx, 120),
        inEasing: next.easing,
        inCustomBezier: next.customBezier,
        inFillMode: next.fillMode,
        inDirection: next.direction,
        inIterationCount: next.iterationCount as AnimationDesignConfig['inIterationCount'],
        inTransformOrigin: next.transformOrigin,
        staggerMs: beat(next.staggerMs, 1000)
      };
    }
    if (trackKey === 'exit') {
      return {
        outAnimation: next.animation as AnimationDesignConfig['outAnimation'],
        outDurationMs: beat(next.durationMs, 4000),
        outDelayMs: beat(next.delayMs, 3000),
        outDistancePx: beat(next.distancePx, 120),
        outEasing: next.easing,
        outCustomBezier: next.customBezier,
        outTransformOrigin: next.transformOrigin
      };
    }
    return {};
  }

  function updateTrack(
    element: AnimationElementKey,
    trackKey: AnimationTrackKey,
    patch: Partial<ElementTrackConfig>,
    options: { syncLegacy?: boolean; autoEnable?: boolean } = {}
  ) {
    const baseSet = resolvedElements[element];
    const current = baseSet[trackKey];
    const autoEnable = options.autoEnable !== false && !('enabled' in patch);
    const nextTrack: ElementTrackConfig = {
      ...current,
      ...(autoEnable ? { enabled: true } : {}),
      ...patch,
      vector: { ...current.vector, ...(patch.vector ?? {}) },
      customKeyframes: patch.customKeyframes
        ? patch.customKeyframes.map((point) => ({ ...point }))
        : current.customKeyframes
    };
    const nextElements: ElementAnimationsConfig = {
      ...resolvedElements,
      [element]: { ...baseSet, [trackKey]: nextTrack }
    };
    const extra =
      options.syncLegacy === false ? {} : syncLegacy(element, trackKey, nextTrack);
    onUpdateAnim({ elements: nextElements, ...extra });
  }

  function updateCurrent(patch: Partial<ElementTrackConfig>) {
    updateTrack(activeElement, activeTrack, patch);
  }

  function updateVector(patch: Partial<VectorPlacementConfig>) {
    const nextVector: VectorPlacementConfig = { ...vector, ...patch };
    if ('acceleration' in patch) {
      nextVector.deceleration = Math.min(nextVector.deceleration, 0.95 - nextVector.acceleration);
    }
    if ('deceleration' in patch) {
      nextVector.deceleration = Math.min(nextVector.deceleration, 0.95 - nextVector.acceleration);
    }
    const trackPatch: Partial<ElementTrackConfig> = { vector: nextVector };
    if (currentTrack.animation !== 'vector-placement') {
      trackPatch.animation = 'vector-placement';
      trackPatch.presetId = 'custom';
    }
    if ('durationMs' in patch) trackPatch.durationMs = patch.durationMs;
    if ('delayMs' in patch) trackPatch.delayMs = patch.delayMs;
    if ('easing' in patch) trackPatch.easing = patch.easing;
    if ('customBezier' in patch) trackPatch.customBezier = patch.customBezier;
    updateTrack(activeElement, activeTrack, trackPatch);
  }

  function selectTrack(trackKey: AnimationTrackKey) {
    setActiveTrack(trackKey);
    if (
      trackKey === 'entrance' ||
      trackKey === 'exit' ||
      trackKey === 'idle' ||
      trackKey === 'loop' ||
      trackKey === 'rotate'
    ) {
      setPresetCategory(trackKey);
    }
  }

  function selectAnimation(animation: AnimationId) {
    if (animation === 'none') {
      updateCurrent({ animation: 'none', presetId: 'none' });
      return;
    }
    if (animation === 'custom') {
      updateCurrent({
        animation: 'custom',
        presetId: 'custom',
        useCustomKeyframes: true
      });
      return;
    }
    if (animation === 'vector-placement') {
      updateCurrent({
        animation: 'vector-placement',
        presetId: 'none',
        vector: { ...vector },
        durationMs: vector.durationMs
      });
      return;
    }
    const continuous = isContinuous;
    const match =
      BUILTIN_ANIMATION_PRESETS.find(
        (preset) => preset.spec.animation === animation && preset.category === activeTrack
      ) ?? BUILTIN_ANIMATION_PRESETS.find((preset) => preset.spec.animation === animation);
    if (match) {
      const applied = buildSpecFromPreset(activeTrack, match.spec, match.id, continuous);
      applied.enabled = true;
      updateCurrent(applied);
      return;
    }
    updateCurrent({
      animation,
      presetId: 'custom',
      ...(continuous ? { iterationCount: 'infinite', fillMode: 'none' } : {})
    });
  }

  function applyPresetById(id: string) {
    const custom = customPresets.find((preset) => preset.id === id);
    if (custom) {
      updateCurrent(applyCustomPresetToTrack(activeTrack, custom));
      return;
    }
    const builtIn = BUILTIN_ANIMATION_PRESETS.find((preset) => preset.id === id);
    if (!builtIn) return;
    updateCurrent(applyBuiltInPresetToTrack(activeTrack, id));
  }

  function previewPresetById(id: string) {
    const custom = customPresets.find((preset) => preset.id === id);
    if (custom) {
      onPreviewTrack(activeElement, activeTrack, applyCustomPresetToTrack(activeTrack, custom));
      return;
    }
    const builtIn = BUILTIN_ANIMATION_PRESETS.find((preset) => preset.id === id);
    if (!builtIn) return;
    onPreviewTrack(activeElement, activeTrack, applyBuiltInPresetToTrack(activeTrack, id));
  }

  function deleteCustomPreset(id: string) {
    const nextPresets = customPresets.filter((preset) => preset.id !== id);
    const nextElements = {} as ElementAnimationsConfig;
    for (const info of ANIMATION_ELEMENT_INFO) {
      const set = resolvedElements[info.key];
      nextElements[info.key] = {
        entrance: set.entrance.presetId === id ? { ...set.entrance, presetId: 'none' } : set.entrance,
        exit: set.exit.presetId === id ? { ...set.exit, presetId: 'none' } : set.exit,
        idle: set.idle.presetId === id ? { ...set.idle, presetId: 'none' } : set.idle,
        loop: set.loop.presetId === id ? { ...set.loop, presetId: 'none' } : set.loop,
        rotate: set.rotate.presetId === id ? { ...set.rotate, presetId: 'none' } : set.rotate
      };
    }
    onUpdateAnim({ elements: nextElements, customPresets: nextPresets });
  }

  function saveCustomPreset() {
    const name = presetName.trim();
    if (!name) return;
    const slug =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 28) || 'preset';
    const existingIds = new Set(customPresets.map((preset) => preset.id));
    let id = `custom-${slug}`;
    let suffix = 2;
    while (existingIds.has(id)) {
      id = `custom-${slug}-${suffix}`;
      suffix += 1;
    }
    const baseSpec = cloneTrack(currentTrack);
    if (presetCategory === 'vector') {
      baseSpec.animation = 'vector-placement';
    }
    const preset: CustomAnimationPreset = {
      id,
      name: name.slice(0, 48),
      category: presetCategory,
      description: `Saved from the ${ANIMATION_TRACK_LABELS[activeTrack].toLowerCase()} editor.`,
      spec: { ...baseSpec, enabled: true, presetId: id }
    };
    const nextTrack: ElementTrackConfig = { ...cloneTrack(currentTrack), presetId: id };
    const nextElements: ElementAnimationsConfig = {
      ...resolvedElements,
      [activeElement]: { ...currentSet, [activeTrack]: nextTrack }
    };
    onUpdateAnim({
      elements: nextElements,
      customPresets: [...customPresets, preset],
      ...syncLegacy(activeElement, activeTrack, nextTrack)
    });
    setPresetName('');
  }

  function resetCurrentTrack() {
    const fallback = cloneTrack(defaultElements[activeElement][activeTrack]);
    updateCurrent(fallback);
  }

  function clipOptionsFor(value: string): Array<SelectOption> {
    if (CLIP_OPTIONS.some((option) => option.id === value)) return CLIP_OPTIONS;
    return [...CLIP_OPTIONS, { id: value, label: value }];
  }

  return (
    <div className="studio-section-stack">
      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <h3>Element Animation Tracks</h3>
          <div className="anim-action-row">
            <button type="button" className="btn" onClick={onReplayIn}>
              Replay In
            </button>
            <button type="button" className="btn" onClick={onTriggerExit}>
              Test Out
            </button>
          </div>
        </div>
        <p className="setting-desc" style={{ margin: 0 }}>
          Pick a chat element and a track, then apply a preset or fine-tune timing, visual filters
          and vector motion. Use the play button to preview a preset without changing your saved
          edits. Every edit updates the live preview.
        </p>

        <div>
          <span className="setting-desc">Chat element</span>
          <div className="anim-chip-grid" role="tablist" aria-label="Animation chat element">
            {ANIMATION_ELEMENT_INFO.map((info) => (
              <button
                key={info.key}
                type="button"
                role="tab"
                aria-selected={activeElement === info.key}
                className={`switch-btn ${activeElement === info.key ? 'is-selected-btn' : ''}`}
                title={info.description}
                onClick={() => setActiveElement(info.key)}
              >
                {info.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="setting-desc">Animation track</span>
          <div className="anim-chip-grid" role="tablist" aria-label="Animation track">
            {ANIMATION_TRACK_KEYS.map((trackKey) => (
              <button
                key={trackKey}
                type="button"
                role="tab"
                aria-selected={activeTrack === trackKey}
                className={`switch-btn ${activeTrack === trackKey ? 'is-selected-btn' : ''}`}
                onClick={() => selectTrack(trackKey)}
              >
                {ANIMATION_TRACK_LABELS[trackKey].replace(' Animation', '')}
              </button>
            ))}
          </div>
        </div>

        <div className="option-grid">
          <label className="inline-check">
            <input
              type="checkbox"
              checked={currentTrack.enabled}
              onChange={(e) =>
                updateTrack(activeElement, activeTrack, { enabled: e.target.checked })
              }
            />
            <span>
              Enable track on {activeElementInfo.label} ({ANIMATION_TRACK_LABELS[activeTrack]})
            </span>
          </label>
          <button type="button" className="btn" onClick={resetCurrentTrack}>
            Reset track to default
          </button>
        </div>
        <p className="setting-desc" style={{ margin: 0 }}>
          Editing <strong>{activeElementInfo.label}</strong> ·{' '}
          <strong>{ANIMATION_TRACK_LABELS[activeTrack]}</strong> · {currentTrack.animation} ·{' '}
          {currentTrack.durationMs}ms · delay {currentTrack.delayMs}ms
          {currentTrack.enabled ? '' : ' · track disabled'}
        </p>
      </div>

      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <h3>Animation Presets</h3>
          <span className="setting-desc">
            Built-in &amp; saved presets for {ANIMATION_TRACK_LABELS[activeTrack]}
          </span>
        </div>

        <div className="option-grid">
          <label className="anim-field">
            <span className="setting-desc">Animation type</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={currentTrack.animation}
              onChange={(e) => selectAnimation(e.target.value as AnimationId)}
            >
              {ANIMATION_OPTION_GROUPS.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ))}
              {currentTrack.animation === 'custom' && (
                <option value="custom">Legacy keyframes (old saves)</option>
              )}
            </select>
          </label>
          <button
            type="button"
            className="btn"
            onClick={() => updateCurrent({ animation: 'none', presetId: 'none' })}
          >
            Disable animation (None)
          </button>
        </div>

        {groupedPresets.map((group) => (
          <div key={group.category} className="anim-preset-group">
            <div className="anim-group-label">
              <span>{group.label}</span>
              <span className="setting-desc">{group.description}</span>
            </div>
            <div className="anim-chip-grid">
              {group.items.map((item) => {
                const active = currentTrack.presetId === item.id;
                return (
                  <div key={item.id} className={`anim-preset-item ${active ? 'is-active' : ''}`}>
                    <button
                      type="button"
                      className={`switch-btn ${active ? 'is-selected-btn' : ''}`}
                      aria-pressed={active}
                      title={item.description}
                      onClick={() => applyPresetById(item.id)}
                    >
                      {item.label}
                    </button>
                    <button
                      type="button"
                      className="icon-action-btn"
                      title={`Preview ${item.label} (does not change your saved track)`}
                      aria-label={`Preview ${item.label}`}
                      onClick={() => previewPresetById(item.id)}
                    >
                      ▶
                    </button>
                    {item.custom && (
                      <button
                        type="button"
                        className="icon-action-btn"
                        title={`Delete custom preset ${item.label}`}
                        aria-label={`Delete ${item.label}`}
                        onClick={() => deleteCustomPreset(item.id)}
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {groupedPresets.length === 0 && (
          <p className="setting-desc" style={{ margin: 0 }}>
            No built-in presets exist for this track combination yet. Save your own below.
          </p>
        )}

        <div className="anim-save-preset">
          <label className="anim-field">
            <span className="setting-desc">Save current track as custom preset</span>
            <input
              className="input"
              type="text"
              maxLength={48}
              placeholder="Preset name"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
            />
          </label>
          <SelectField
            label="Preset category"
            value={presetCategory}
            options={ANIMATION_PRESET_CATEGORIES.map((category) => ({
              id: category.id,
              label: category.label
            }))}
            onChange={(value) => setPresetCategory(value as AnimationPresetCategory)}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={!presetName.trim()}
            onClick={saveCustomPreset}
          >
            Save Preset
          </button>
        </div>
      </div>

      <details className="studio-card anim-details" open>
        <summary>Timing &amp; Playback</summary>
        <div className="option-grid">
          <RangeField
            label="Duration"
            value={currentTrack.durationMs}
            min={0}
            max={15000}
            step={10}
            suffix="ms"
            onChange={(value) => updateCurrent({ durationMs: value })}
          />
          <RangeField
            label="Delay"
            value={currentTrack.delayMs}
            min={0}
            max={10000}
            step={10}
            suffix="ms"
            onChange={(value) => updateCurrent({ delayMs: value })}
          />
          <RangeField
            label="Playback speed"
            value={currentTrack.playbackRate}
            min={0.1}
            max={4}
            step={0.05}
            suffix="x"
            onChange={(value) => updateCurrent({ playbackRate: value })}
          />
          <RangeField
            label="Stagger between messages"
            value={currentTrack.staggerMs}
            min={0}
            max={1000}
            step={10}
            suffix="ms"
            onChange={(value) => updateCurrent({ staggerMs: value })}
          />
          <SelectField
            label="Easing"
            value={currentTrack.easing}
            options={EASING_OPTIONS}
            onChange={(value) => updateCurrent({ easing: value as AnimationEasingId })}
          />
          <label className="anim-field">
            <span className="setting-desc">Custom cubic-bezier (for custom easing)</span>
            <input
              type="text"
              className="input"
              style={{ marginTop: '4px' }}
              value={currentTrack.customBezier}
              placeholder="0.22, 1, 0.36, 1"
              onChange={(e) => updateCurrent({ customBezier: e.target.value })}
            />
          </label>
          <SelectField
            label="Iteration count"
            value={currentTrack.iterationCount}
            options={ITERATION_OPTIONS}
            onChange={(value) =>
              updateCurrent({ iterationCount: value as ElementTrackConfig['iterationCount'] })
            }
          />
          <SelectField
            label="Direction"
            value={currentTrack.direction}
            options={DIRECTION_OPTIONS}
            onChange={(value) => updateCurrent({ direction: value as AnimationDirectionMode })}
          />
          <SelectField
            label="Fill mode"
            value={currentTrack.fillMode}
            options={FILL_OPTIONS}
            onChange={(value) => updateCurrent({ fillMode: value as AnimationFillMode })}
          />
          <SelectField
            label="Play state"
            value={currentTrack.playState}
            options={PLAY_OPTIONS}
            onChange={(value) => updateCurrent({ playState: value as AnimationPlayState })}
          />
        </div>
        <label className="inline-check">
          <input
            type="checkbox"
            checked={currentTrack.chainAfterEntrance}
            onChange={(e) => updateCurrent({ chainAfterEntrance: e.target.checked })}
          />
          <span>Idle / Loop / Rotate starts after the entrance finishes</span>
        </label>
      </details>

      <details className="studio-card anim-details" open>
        <summary>Visual Properties</summary>
        <span className="anim-subhead">Opacity</span>
        <div className="option-grid">
          <RangeField
            label="Start opacity"
            value={currentTrack.startOpacity}
            min={0}
            max={1}
            step={0.01}
            onChange={(value) => updateCurrent({ startOpacity: value })}
          />
          <RangeField
            label="End opacity"
            value={currentTrack.endOpacity}
            min={0}
            max={1}
            step={0.01}
            onChange={(value) => updateCurrent({ endOpacity: value })}
          />
        </div>
        <span className="anim-subhead">Start filters</span>
        <div className="option-grid">
          {VISUAL_START_FIELDS.map((field) => (
            <NumberField
              key={field.key}
              label={field.label}
              value={currentTrack[field.key]}
              min={field.min}
              max={field.max}
              step={field.step}
              onChange={(value) => updateCurrent(trackPatchNumber(field.key, value))}
            />
          ))}
        </div>
        <span className="anim-subhead">End filters</span>
        <div className="option-grid">
          {VISUAL_END_FIELDS.map((field) => (
            <NumberField
              key={field.key}
              label={field.label}
              value={currentTrack[field.key]}
              min={field.min}
              max={field.max}
              step={field.step}
              onChange={(value) => updateCurrent(trackPatchNumber(field.key, value))}
            />
          ))}
        </div>
        <span className="anim-subhead">Clip-path reveal</span>
        <div className="option-grid">
          <SelectField
            label="Start clip-path"
            value={currentTrack.startClipPath}
            options={clipOptionsFor(currentTrack.startClipPath)}
            onChange={(value) => updateCurrent({ startClipPath: value })}
          />
          <SelectField
            label="End clip-path"
            value={currentTrack.endClipPath}
            options={clipOptionsFor(currentTrack.endClipPath)}
            onChange={(value) => updateCurrent({ endClipPath: value })}
          />
        </div>
      </details>

      <details className="studio-card anim-details" open={currentTrack.animation === 'vector-placement'}>
        <summary>Vector Placement</summary>
        <p className="setting-desc" style={{ margin: 0 }}>
          Vector Placement moves this element along a 3D vector path between From and To points.
          It works as an entrance, exit, idle, loop or rotating option. If all From coordinates are
          zero, the start point is derived from Distance and Direction.
        </p>
        <div className="option-grid">
          <SelectField
            label="Motion type"
            value={currentTrack.animation === 'vector-placement' ? 'vector-placement' : currentTrack.animation}
            options={[
              { id: 'vector-placement', label: 'Use Vector Placement' },
              ...(currentTrack.animation === 'vector-placement'
                ? []
                : [{ id: currentTrack.animation, label: `Current (${currentTrack.animation})` }])
            ]}
            onChange={(value) => {
              if (value === 'vector-placement') {
                updateCurrent({
                  animation: 'vector-placement',
                  presetId: 'custom',
                  vector: { ...vector }
                });
              }
            }}
          />
          <NumberField
            label="Distance (px)"
            value={vector.distancePx}
            min={0}
            max={800}
            step={1}
            onChange={(value) => updateVector({ distancePx: value })}
          />
          <NumberField
            label="Direction°"
            value={vector.directionDeg}
            min={0}
            max={360}
            step={1}
            onChange={(value) => updateVector({ directionDeg: value })}
          />
        </div>
        <span className="anim-subhead">From point (start for entrance/loop, end for exit)</span>
        <div className="option-grid">
          <NumberField
            label="From X"
            value={vector.fromX}
            min={-800}
            max={800}
            onChange={(value) => updateVector({ fromX: value })}
          />
          <NumberField
            label="From Y"
            value={vector.fromY}
            min={-800}
            max={800}
            onChange={(value) => updateVector({ fromY: value })}
          />
          <NumberField
            label="From Z"
            value={vector.fromZ}
            min={-800}
            max={800}
            onChange={(value) => updateVector({ fromZ: value })}
          />
        </div>
        <span className="anim-subhead">To point</span>
        <div className="option-grid">
          <NumberField
            label="To X"
            value={vector.toX}
            min={-800}
            max={800}
            onChange={(value) => updateVector({ toX: value })}
          />
          <NumberField
            label="To Y"
            value={vector.toY}
            min={-800}
            max={800}
            onChange={(value) => updateVector({ toY: value })}
          />
          <NumberField
            label="To Z"
            value={vector.toZ}
            min={-800}
            max={800}
            onChange={(value) => updateVector({ toZ: value })}
          />
        </div>
        <span className="anim-subhead">Timing &amp; easing</span>
        <div className="option-grid">
          <RangeField
            label="Vector duration"
            value={vector.durationMs}
            min={0}
            max={15000}
            step={10}
            suffix="ms"
            onChange={(value) => updateVector({ durationMs: value })}
          />
          <RangeField
            label="Vector delay"
            value={vector.delayMs}
            min={0}
            max={10000}
            step={10}
            suffix="ms"
            onChange={(value) => updateVector({ delayMs: value })}
          />
          <RangeField
            label="Speed"
            value={vector.speed}
            min={0.1}
            max={4}
            step={0.05}
            suffix="x"
            onChange={(value) => updateVector({ speed: value })}
          />
          <RangeField
            label="Acceleration (slow start)"
            value={vector.acceleration}
            min={0}
            max={0.9}
            step={0.05}
            onChange={(value) => updateVector({ acceleration: value })}
          />
          <RangeField
            label="Deceleration (slow end)"
            value={vector.deceleration}
            min={0}
            max={Math.max(0, 0.95 - vector.acceleration)}
            step={0.05}
            onChange={(value) => updateVector({ deceleration: value })}
          />
          <SelectField
            label="Vector easing"
            value={vector.easing}
            options={EASING_OPTIONS}
            onChange={(value) => updateVector({ easing: value as AnimationEasingId })}
          />
          <SelectField
            label="Interpolation"
            value={vector.interpolation}
            options={INTERPOLATION_OPTIONS}
            onChange={(value) =>
              updateVector({ interpolation: value as AnimationInterpolationMode })
            }
          />
          <SelectField
            label="Loop mode"
            value={vector.loop}
            options={VECTOR_LOOP_OPTIONS}
            onChange={(value) =>
              updateVector({ loop: value as VectorPlacementConfig['loop'] })
            }
          />
          <label className="anim-field">
            <span className="setting-desc">Vector custom cubic-bezier</span>
            <input
              type="text"
              className="input"
              style={{ marginTop: '4px' }}
              value={vector.customBezier}
              placeholder="0.22, 1, 0.36, 1"
              onChange={(e) => updateVector({ customBezier: e.target.value })}
            />
          </label>
        </div>
        <span className="anim-subhead">Rotation &amp; scale along the vector</span>
        <div className="option-grid">
          <NumberField
            label="Rotate from°"
            value={vector.rotateFrom}
            min={-1080}
            max={1080}
            onChange={(value) => updateVector({ rotateFrom: value })}
          />
          <NumberField
            label="Rotate to°"
            value={vector.rotateTo}
            min={-1080}
            max={1080}
            onChange={(value) => updateVector({ rotateTo: value })}
          />
          <NumberField
            label="Scale from"
            value={vector.scaleFrom}
            min={0.05}
            max={4}
            step={0.05}
            onChange={(value) => updateVector({ scaleFrom: value })}
          />
          <NumberField
            label="Scale to"
            value={vector.scaleTo}
            min={0.05}
            max={4}
            step={0.05}
            onChange={(value) => updateVector({ scaleTo: value })}
          />
        </div>
      </details>

      <details className="studio-card anim-details">
        <summary>Advanced &amp; Chaining</summary>
        <div className="option-grid">
          <RangeField
            label="Intensity (motion scaling)"
            value={currentTrack.intensity}
            min={0}
            max={4}
            step={0.05}
            suffix="x"
            onChange={(value) => updateCurrent({ intensity: value })}
          />
          <RangeField
            label="Stagger between messages"
            value={currentTrack.staggerMs}
            min={0}
            max={1000}
            step={10}
            suffix="ms"
            onChange={(value) => updateCurrent({ staggerMs: value })}
          />
        </div>
        <label className="inline-check">
          <input
            type="checkbox"
            checked={currentTrack.chainAfterEntrance}
            onChange={(e) => updateCurrent({ chainAfterEntrance: e.target.checked })}
          />
          <span>Chain this continuous track after the entrance finishes</span>
        </label>
        <p className="setting-desc" style={{ margin: 0 }}>
          Entrance, Exit, Idle, Loop and Rotating tracks are configured independently for every
          element (Chat Bubble, Bubble Text, Text Inside Bubble Text, Bubble Username and Text Inside
          Bubble Username). Save any configured track as a reusable custom preset.
        </p>
      </details>

      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <h3>Exit Timer &amp; Smooth Collapse</h3>
          <button type="button" className="btn" onClick={onTriggerExit}>
            Test Out
          </button>
        </div>
        <p className="setting-desc" style={{ margin: 0 }}>
          Auto-hide messages after a set number of seconds. Set to 0 to keep messages on screen.
        </p>
        <div className="option-grid">
          <label className="range-row">
            <span>
              Auto-exit timer:{' '}
              {overlay.fadeSeconds === 0 ? 'Off (Stay)' : `${overlay.fadeSeconds}s`}
            </span>
            <DesignRangeInput
              min={0}
              max={120}
              value={Math.min(120, overlay.fadeSeconds)}
              onChange={(e) => onUpdateOverlay({ fadeSeconds: Number(e.target.value) })}
            />
          </label>
          <label className="anim-field">
            <span className="setting-desc">Exact exit delay (seconds)</span>
            <input
              type="number"
              className="input"
              style={{ marginTop: '4px' }}
              min={0}
              max={600}
              value={overlay.fadeSeconds}
              onChange={(e) =>
                onUpdateOverlay({
                  fadeSeconds: Math.max(0, Math.min(600, Number(e.target.value) || 0))
                })
              }
            />
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={anim.smoothExitCollapse}
              onChange={(e) => onUpdateAnim({ smoothExitCollapse: e.target.checked })}
            />
            <span>Collapse row height smoothly on exit (legacy bubble exit)</span>
          </label>
        </div>
      </div>

      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <h3>Super Chat, Cheer &amp; Sub Attention Effect</h3>
          <button type="button" className="btn" onClick={onReplayIn}>
            Preview Effect
          </button>
        </div>

        <div className="option-grid">
          <label>
            <span className="setting-desc">Attention animation</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={highlight.effect}
              onChange={(e) =>
                onUpdateHighlight({
                  effect: e.target.value as HighlightAnimationEffect
                })
              }
            >
              <option value="none">Same as regular chat</option>
              <option value="shimmer-sweep">Shimmer Light Sweep</option>
              <option value="double-pop">Double Bounce Pop</option>
              <option value="glow-flash">Glow Flash</option>
              <option value="border-pulse">Border Pulse</option>
              <option value="rainbow-edge">Animated Prism Edge</option>
            </select>
          </label>
          <label>
            <span className="setting-desc">Repeat count</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={highlight.repeatCount}
              onChange={(e) =>
                onUpdateHighlight({
                  repeatCount: e.target.value as HighlightDesignConfig['repeatCount']
                })
              }
            >
              <option value="1">One-shot (1x)</option>
              <option value="2">2 times</option>
              <option value="3">3 times</option>
              <option value="infinite">Continuous loop</option>
            </select>
          </label>
          <label className="range-row">
            <span>Effect speed: {highlight.durationMs}ms</span>
            <DesignRangeInput
              min={400}
              max={2500}
              step={50}
              value={highlight.durationMs}
              onChange={(e) => onUpdateHighlight({ durationMs: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Intensity: {Math.round(highlight.intensity * 100)}%</span>
            <DesignRangeInput
              min={20}
              max={100}
              value={Math.round(highlight.intensity * 100)}
              onChange={(e) =>
                onUpdateHighlight({ intensity: Number(e.target.value) / 100 })
              }
            />
          </label>
          <label className="range-row">
            <span>Start delay: {highlight.delayMs}ms</span>
            <DesignRangeInput
              min={0}
              max={3000}
              step={50}
              value={highlight.delayMs}
              onChange={(e) => onUpdateHighlight({ delayMs: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Event accent border: {highlight.accentBorderWidth}px</span>
            <DesignRangeInput
              min={0}
              max={10}
              value={highlight.accentBorderWidth}
              onChange={(e) =>
                onUpdateHighlight({ accentBorderWidth: Number(e.target.value) })
              }
            />
          </label>
        </div>

        <span className="setting-desc">Apply attention effect &amp; tint to</span>
        <div className="option-grid">
          <label className="inline-check">
            <input
              type="checkbox"
              checked={highlight.applyToSuperchat}
              onChange={(e) => onUpdateHighlight({ applyToSuperchat: e.target.checked })}
            />
            <span>Super Chat</span>
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={highlight.applyToCheer}
              onChange={(e) => onUpdateHighlight({ applyToCheer: e.target.checked })}
            />
            <span>Twitch Cheer</span>
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={highlight.applyToMembership}
              onChange={(e) => onUpdateHighlight({ applyToMembership: e.target.checked })}
            />
            <span>Membership / Sub</span>
          </label>
        </div>

        <div className="option-grid" style={{ marginTop: '6px' }}>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={highlight.tintBubble}
              onChange={(e) => onUpdateHighlight({ tintBubble: e.target.checked })}
            />
            <span>Tint bubble background</span>
          </label>
          {highlight.tintBubble && (
            <label className="range-row">
              <span>Tint opacity: {Math.round(highlight.tintOpacity * 100)}%</span>
              <DesignRangeInput
                min={5}
                max={80}
                value={Math.round(highlight.tintOpacity * 100)}
                onChange={(e) =>
                  onUpdateHighlight({ tintOpacity: Number(e.target.value) / 100 })
                }
              />
            </label>
          )}
          <label>
            <span className="setting-desc">Amount / badge style</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={highlight.badgeStyle}
              onChange={(e) =>
                onUpdateHighlight({
                  badgeStyle: e.target.value as HighlightDesignConfig['badgeStyle']
                })
              }
            >
              <option value="pill">Solid Pill</option>
              <option value="outline">Outlined Badge</option>
              <option value="glow">Glowing Pill</option>
            </select>
          </label>
          <label>
            <span className="setting-desc">Amount badge text</span>
            <input
              type="color"
              className="color-input"
              value={highlight.badgeTextColor}
              onChange={(e) => onUpdateHighlight({ badgeTextColor: e.target.value })}
            />
          </label>
        </div>

        <span className="setting-desc">Effect colors &amp; angle</span>
        <div className="option-grid">
          <label>
            <span className="setting-desc">Shimmer / prism highlight</span>
            <input
              type="color"
              className="color-input"
              value={highlight.shimmerColor}
              onChange={(e) => onUpdateHighlight({ shimmerColor: e.target.value })}
            />
          </label>
          <label>
            <span className="setting-desc">Glow / border pulse</span>
            <input
              type="color"
              className="color-input"
              value={highlight.glowColor}
              onChange={(e) => onUpdateHighlight({ glowColor: e.target.value })}
            />
          </label>
          <label className="range-row">
            <span>Shimmer angle: {highlight.shimmerAngle}deg</span>
            <DesignRangeInput
              min={-45}
              max={45}
              value={highlight.shimmerAngle}
              onChange={(e) =>
                onUpdateHighlight({ shimmerAngle: Number(e.target.value) })
              }
            />
          </label>
        </div>

        <div className="option-grid">
          <label>
            <span className="setting-desc">Super Chat accent</span>
            <input
              type="color"
              className="color-input"
              value={design.superchatBgColor}
              onChange={(e) => onUpdateDesign({ superchatBgColor: e.target.value })}
            />
          </label>
          <label>
            <span className="setting-desc">Twitch Cheer accent</span>
            <input
              type="color"
              className="color-input"
              value={design.cheerBgColor}
              onChange={(e) => onUpdateDesign({ cheerBgColor: e.target.value })}
            />
          </label>
          <label>
            <span className="setting-desc">Membership / Sub accent</span>
            <input
              type="color"
              className="color-input"
              value={design.membershipBgColor}
              onChange={(e) => onUpdateDesign({ membershipBgColor: e.target.value })}
            />
          </label>
        </div>
      </div>
    </div>
  );
};
