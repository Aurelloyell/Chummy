import {
  DEFAULT_ANIMATION_CONFIG,
  DEFAULT_ELEMENT_ANIM,
  DEFAULT_HIGHLIGHT_CONFIG,
  DEFAULT_OVERLAY_DESIGN,
  DEFAULT_ROLE_STYLES,
  DEFAULT_VECTOR_CONFIG,
  VECTOR_PRESETS
} from './overlayPresets.js';
import {
  ANIMATION_ELEMENT_KEYS,
  createDefaultElementAnimations
} from './animationPresets.js';
import { sanitizeElementAnimations } from './overlaySanitize.js';
import { svgToCssDataUri } from './svgSanitizer.js';
import {
  AnimationDesignConfig,
  AnimationEasingId,
  AnimationElementKey,
  AnimationKeyframePoint,
  AnimationTrackKey,
  ChatterRoleKey,
  CustomChatterRule,
  ElementAnimationSet,
  ElementTrackConfig,
  HighlightDesignConfig,
  OverlayAnimationType,
  OverlayDesignConfig,
  OutAnimationType,
  RoleStyleRule,
  RoleStylesConfig,
  VectorAnchor,
  VectorLayerConfig,
  VectorPlacementConfig
} from './types.js';

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    return `{${keys
      .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function safeCssColor(value: string | undefined, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(trimmed) ? trimmed : fallback;
}

function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.trim().replace('#', '');
  let r = 14;
  let g = 17;
  let b = 22;
  if (clean.length === 3) {
    r = Number.parseInt(clean[0] + clean[0], 16);
    g = Number.parseInt(clean[1] + clean[1], 16);
    b = Number.parseInt(clean[2] + clean[2], 16);
  } else if (clean.length >= 6) {
    r = Number.parseInt(clean.slice(0, 2), 16);
    g = Number.parseInt(clean.slice(2, 4), 16);
    b = Number.parseInt(clean.slice(4, 6), 16);
  }
  const alpha = Math.max(0, Math.min(1, Number.isFinite(opacity) ? opacity : 1));
  return `rgba(${Number.isFinite(r) ? r : 14}, ${Number.isFinite(g) ? g : 17}, ${Number.isFinite(b) ? b : 22}, ${alpha.toFixed(2)})`;
}

function sanitizeBezier(raw: string | undefined): string {
  const parts = String(raw || '')
    .split(',')
    .map((p) => Number.parseFloat(p.trim()))
    .filter((n) => Number.isFinite(n));
  if (parts.length !== 4) return '0.22, 1, 0.36, 1';
  const clamped = [
    Math.max(0, Math.min(1, parts[0])),
    Math.max(-2, Math.min(3, parts[1])),
    Math.max(0, Math.min(1, parts[2])),
    Math.max(-2, Math.min(3, parts[3]))
  ];
  return clamped.map((n) => n.toFixed(2)).join(', ');
}

export function resolveEasingCss(easing: AnimationEasingId, customBezier?: string): string {
  switch (easing) {
    case 'spring':
      return 'cubic-bezier(0.34, 1.56, 0.64, 1)';
    case 'snappy':
      return 'cubic-bezier(0.16, 1, 0.3, 1)';
    case 'ease-in-out':
      return 'ease-in-out';
    case 'ease-in':
      return 'ease-in';
    case 'ease-out':
      return 'ease-out';
    case 'linear':
      return 'linear';
    case 'steps-4':
      return 'steps(4, end)';
    case 'custom':
      return `cubic-bezier(${sanitizeBezier(customBezier)})`;
    default:
      return 'cubic-bezier(0.22, 1, 0.36, 1)';
  }
}

function resolveVectorEasing(track: ElementTrackConfig): string {
  if (track.vector.interpolation === 'linear') return 'linear';
  if (track.vector.interpolation === 'steps') return 'steps(6, end)';
  if (track.vector.interpolation === 'smooth') return 'cubic-bezier(0.45, 0, 0.55, 1)';
  return resolveEasingCss(track.vector.easing, track.vector.customBezier);
}

export function resolveFontFamily(design: OverlayDesignConfig): { css: string; googleImport: string | null } {
  const t = design.typography;
  switch (t.fontPreset) {
    case 'rounded':
      return {
        css: "'Nunito', 'Quicksand', 'Segoe UI', system-ui, sans-serif",
        googleImport: "@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@500;700;800&display=swap');"
      };
    case 'mono':
      return {
        css: "'IBM Plex Mono', 'Consolas', monospace",
        googleImport: "@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600;700&display=swap');"
      };
    case 'serif':
      return {
        css: "'Merriweather', Georgia, serif",
        googleImport: "@import url('https://fonts.googleapis.com/css2?family=Merriweather:wght@400;700&display=swap');"
      };
    case 'pixel':
      return {
        css: "'Press Start 2P', 'VT323', 'Consolas', monospace",
        googleImport: "@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');"
      };
    case 'custom': {
      const safeName = t.customFontName.replace(/[^a-zA-Z0-9 _-]/g, '').trim();
      if (!safeName) {
        return { css: "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif", googleImport: null };
      }
      const encoded = encodeURIComponent(safeName).replace(/%20/g, '+');
      return {
        css: `'${safeName}', 'Segoe UI', system-ui, sans-serif`,
        googleImport: `@import url('https://fonts.googleapis.com/css2?family=${encoded}:wght@400;600;700&display=swap');`
      };
    }
    default:
      return {
        css: "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif",
        googleImport: "@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&display=swap');"
      };
  }
}

function getAnchorCss(
  anchor: VectorAnchor,
  offsetX: number,
  offsetY: number
): { pos: string; baseTranslateY: string; anchorText: string } {
  const posCss = (() => {
    switch (anchor) {
      case 'top-left':
        return `top: ${offsetY}px; left: ${offsetX}px;`;
      case 'top-right':
        return `top: ${offsetY}px; right: ${offsetX}px;`;
      case 'bottom-left':
        return `bottom: ${offsetY}px; left: ${offsetX}px;`;
      case 'bottom-right':
        return `bottom: ${offsetY}px; right: ${offsetX}px;`;
      case 'center-left':
        return `top: 50%; left: ${offsetX}px;`;
      case 'center-right':
      default:
        return `top: 50%; right: ${offsetX}px;`;
    }
  })();
  const centered = anchor === 'center-left' || anchor === 'center-right';
  return {
    pos: posCss,
    baseTranslateY: centered ? `calc(-50% + ${offsetY}px)` : '0px',
    anchorText: centered
      ? `top: 50%; ${anchor === 'center-left' ? 'left' : 'right'}: ${offsetX}px; transform: translateY(calc(-50% + ${offsetY}px))`
      : posCss
  };
}

// ---------------------------------------------------------------------------
// Legacy bubble keyframes (kept byte-compatible with earlier overlay builds)
// ---------------------------------------------------------------------------

function buildInKeyframeCss(keyName: string, type: OverlayAnimationType | string, distPx: number): string {
  const d = Math.max(4, Math.min(80, distPx));
  switch (type) {
    case 'fade':
      return `@keyframes ${keyName} { from { opacity: 0; } to { opacity: 1; } }`;
    case 'slide-up':
      return `@keyframes ${keyName} { from { opacity: 0; transform: translateY(${d}px); } to { opacity: 1; transform: translateY(0); } }`;
    case 'slide-down':
      return `@keyframes ${keyName} { from { opacity: 0; transform: translateY(-${d}px); } to { opacity: 1; transform: translateY(0); } }`;
    case 'slide-left':
      return `@keyframes ${keyName} { from { opacity: 0; transform: translateX(-${d}px); } to { opacity: 1; transform: translateX(0); } }`;
    case 'slide-right':
      return `@keyframes ${keyName} { from { opacity: 0; transform: translateX(${d}px); } to { opacity: 1; transform: translateX(0); } }`;
    case 'pop':
      return `@keyframes ${keyName} { from { opacity: 0; transform: scale(0.84); } to { opacity: 1; transform: scale(1); } }`;
    case 'pop-elastic':
      return `@keyframes ${keyName} { 0% { opacity: 0; transform: scale(0.65); } 55% { opacity: 1; transform: scale(1.08); } 78% { transform: scale(0.96); } 100% { opacity: 1; transform: scale(1); } }`;
    case 'bounce':
      return `@keyframes ${keyName} { 0% { opacity: 0; transform: scale(0.75) translateY(8px); } 65% { opacity: 1; transform: scale(1.04) translateY(-2px); } 100% { opacity: 1; transform: scale(1) translateY(0); } }`;
    case 'flip-x':
      return `@keyframes ${keyName} { from { opacity: 0; transform: perspective(600px) rotateX(-55deg); } to { opacity: 1; transform: perspective(600px) rotateX(0deg); } }`;
    case 'flip-y':
      return `@keyframes ${keyName} { from { opacity: 0; transform: perspective(600px) rotateY(55deg); } to { opacity: 1; transform: perspective(600px) rotateY(0deg); } }`;
    case 'rotate-in':
      return `@keyframes ${keyName} { from { opacity: 0; transform: rotate(-10deg) scale(0.88); } to { opacity: 1; transform: rotate(0deg) scale(1); } }`;
    case 'zoom-blur':
      return `@keyframes ${keyName} { from { opacity: 0; filter: blur(6px); transform: scale(1.06); } to { opacity: 1; filter: blur(0px); transform: scale(1); } }`;
    case 'skew-slide':
      return `@keyframes ${keyName} { from { opacity: 0; transform: translateX(-${d}px) skewX(-10deg); } to { opacity: 1; transform: translateX(0) skewX(0deg); } }`;
    default:
      return '';
  }
}

function buildOutKeyframeCss(type: OutAnimationType | string, distPx: number, collapse: boolean): string {
  const d = Math.max(4, Math.min(80, distPx));
  const collapseTo = collapse
    ? ' max-height: 0; padding-top: 0; padding-bottom: 0; margin-top: 0; margin-bottom: 0; border-width: 0;'
    : '';
  const collapseFrom = collapse ? ' max-height: 360px;' : '';
  switch (type) {
    case 'fade':
      return `@keyframes chummy-out-fade { from { opacity: 1;${collapseFrom} } to { opacity: 0;${collapseTo} } }`;
    case 'pop-out':
      return `@keyframes chummy-out-pop-out { 0% { opacity: 1; transform: scale(1);${collapseFrom} } 25% { opacity: 1; transform: scale(1.06); } 100% { opacity: 0; transform: scale(0.65);${collapseTo} } }`;
    case 'slide-up':
      return `@keyframes chummy-out-slide-up { from { opacity: 1; transform: translateY(0);${collapseFrom} } to { opacity: 0; transform: translateY(-${d}px);${collapseTo} } }`;
    case 'slide-down':
      return `@keyframes chummy-out-slide-down { from { opacity: 1; transform: translateY(0);${collapseFrom} } to { opacity: 0; transform: translateY(${d}px);${collapseTo} } }`;
    case 'slide-left':
      return `@keyframes chummy-out-slide-left { from { opacity: 1; transform: translateX(0);${collapseFrom} } to { opacity: 0; transform: translateX(-${d}px);${collapseTo} } }`;
    case 'slide-right':
      return `@keyframes chummy-out-slide-right { from { opacity: 1; transform: translateX(0);${collapseFrom} } to { opacity: 0; transform: translateX(${d}px);${collapseTo} } }`;
    case 'shrink':
      return `@keyframes chummy-out-shrink { from { opacity: 1; transform: scale(1);${collapseFrom} } to { opacity: 0; transform: scale(0.8);${collapseTo} } }`;
    case 'blur-out':
      return `@keyframes chummy-out-blur-out { from { opacity: 1; filter: blur(0px);${collapseFrom} } to { opacity: 0; filter: blur(8px); transform: scale(0.96);${collapseTo} } }`;
    case 'flip-out':
      return `@keyframes chummy-out-flip-out { from { opacity: 1; transform: perspective(600px) rotateX(0deg);${collapseFrom} } to { opacity: 0; transform: perspective(600px) rotateX(60deg);${collapseTo} } }`;
    case 'rotate-out':
      return `@keyframes chummy-out-rotate-out { from { opacity: 1; transform: rotate(0deg) scale(1);${collapseFrom} } to { opacity: 0; transform: rotate(12deg) scale(0.82);${collapseTo} } }`;
    default:
      return '';
  }
}

// ---------------------------------------------------------------------------
// Rich element animation compiler
// ---------------------------------------------------------------------------

const CLIP_FALLBACK = 'none';

function pointToTransform(
  point: AnimationKeyframePoint,
  perspective: number,
  forcePerspective = false
): string {
  const tx = point.translateX ?? 0;
  const ty = point.translateY ?? 0;
  const tz = point.translateZ ?? 0;
  const sx = point.scaleX ?? 1;
  const sy = point.scaleY ?? 1;
  const sz = point.scaleZ ?? 1;
  const rx = point.rotateX ?? 0;
  const ry = point.rotateY ?? 0;
  const rz = point.rotateZ ?? 0;
  const skx = point.skewX ?? 0;
  const sky = point.skewY ?? 0;
  const parts: string[] = [];
  if (forcePerspective || rx !== 0 || ry !== 0 || tz !== 0 || perspective !== 600) {
    parts.push(`perspective(${Math.max(0, Math.min(4000, perspective))}px)`);
  }
  parts.push(`translate3d(${tx}px, ${ty}px, ${tz}px)`);
  if (rx !== 0) parts.push(`rotateX(${rx}deg)`);
  if (ry !== 0) parts.push(`rotateY(${ry}deg)`);
  if (rz !== 0) parts.push(`rotateZ(${rz}deg)`);
  if (sx !== 1 || sy !== 1) parts.push(`scale(${sx}, ${sy})`);
  else if (sz !== 1) parts.push(`scaleZ(${sz})`);
  if (skx !== 0) parts.push(`skewX(${skx}deg)`);
  if (sky !== 0) parts.push(`skewY(${sky}deg)`);
  return parts.join(' ');
}

function pointHasFilter(point: AnimationKeyframePoint): boolean {
  return (
    (point.blur ?? 0) > 0 ||
    (point.brightness ?? 100) !== 100 ||
    (point.contrast ?? 100) !== 100 ||
    (point.saturation ?? 100) !== 100 ||
    (point.dropShadow ?? 0) > 0
  );
}

function pointFilterCss(point: AnimationKeyframePoint): string {
  const parts: string[] = [];
  parts.push(`blur(${Math.max(0, point.blur ?? 0)}px)`);
  if ((point.brightness ?? 100) !== 100) parts.push(`brightness(${point.brightness}%)`);
  if ((point.contrast ?? 100) !== 100) parts.push(`contrast(${point.contrast}%)`);
  if ((point.saturation ?? 100) !== 100) parts.push(`saturate(${point.saturation}%)`);
  if ((point.dropShadow ?? 0) > 0) {
    parts.push(`drop-shadow(0 0 ${point.dropShadow}px rgba(0, 0, 0, 0.55))`);
  }
  return parts.join(' ');
}

function pointDeclarations(
  point: AnimationKeyframePoint,
  track: ElementTrackConfig,
  includeFilter: boolean,
  includeClip: boolean
): string {
  const decls: string[] = [];
  if (typeof point.opacity === 'number') {
    decls.push(`opacity: ${Math.max(0, Math.min(1, point.opacity)).toFixed(2)};`);
  }
  decls.push(
    `transform: ${pointToTransform(point, track.perspective, track.animation === 'vector-placement')};`
  );
  if (includeFilter) decls.push(`filter: ${pointFilterCss(point)};`);
  if (includeClip) {
    const clip = point.clipPath && point.clipPath !== 'none' ? point.clipPath : CLIP_FALLBACK;
    decls.push(`clip-path: ${clip};`);
  }
  return decls.join(' ');
}

function keyframesFromPoints(
  name: string,
  points: AnimationKeyframePoint[],
  track: ElementTrackConfig
): string {
  const includeFilter = points.some(pointHasFilter);
  const includeClip = points.some((p) => p.clipPath && p.clipPath !== 'none');
  const body = points
    .map((point) => {
      const offset = Math.max(0, Math.min(100, point.offset));
      return `  ${Number(offset.toFixed(2))}% { ${pointDeclarations(point, track, includeFilter, includeClip)} }`;
    })
    .join('\n');
  return `@keyframes ${name} {\n${body}\n}`;
}

function specStartPoint(spec: ElementTrackConfig): AnimationKeyframePoint {
  return {
    offset: 0,
    opacity: spec.startOpacity,
    translateX: spec.startTranslateX,
    translateY: spec.startTranslateY,
    translateZ: spec.startTranslateZ,
    scaleX: spec.startScaleX,
    scaleY: spec.startScaleY,
    scaleZ: spec.startScaleZ,
    rotateX: spec.startRotateX,
    rotateY: spec.startRotateY,
    rotateZ: spec.startRotateZ,
    skewX: spec.startSkewX,
    skewY: spec.startSkewY,
    blur: spec.startBlur,
    brightness: spec.startBrightness,
    contrast: spec.startContrast,
    saturation: spec.startSaturation,
    dropShadow: spec.startDropShadow,
    clipPath: spec.startClipPath
  };
}

function specEndPoint(spec: ElementTrackConfig): AnimationKeyframePoint {
  return {
    offset: 100,
    opacity: spec.endOpacity,
    translateX: spec.endTranslateX,
    translateY: spec.endTranslateY,
    translateZ: spec.endTranslateZ,
    scaleX: spec.endScaleX,
    scaleY: spec.endScaleY,
    scaleZ: spec.endScaleZ,
    rotateX: spec.endRotateX,
    rotateY: spec.endRotateY,
    rotateZ: spec.endRotateZ,
    skewX: spec.endSkewX,
    skewY: spec.endSkewY,
    blur: spec.endBlur,
    brightness: spec.endBrightness,
    contrast: spec.endContrast,
    saturation: spec.endSaturation,
    dropShadow: spec.endDropShadow,
    clipPath: spec.endClipPath
  };
}

function resolveVectorEndpoints(
  v: VectorPlacementConfig
): { from: [number, number, number]; to: [number, number, number] } {
  let fromX = v.fromX;
  let fromY = v.fromY;
  const fromZ = v.fromZ;
  if (v.fromX === 0 && v.fromY === 0 && v.fromZ === 0 && v.distancePx > 0) {
    const rad = (Math.max(0, Math.min(360, v.directionDeg)) * Math.PI) / 180;
    fromX = -Math.cos(rad) * v.distancePx;
    fromY = Math.sin(rad) * v.distancePx;
  }
  return {
    from: [fromX, fromY, fromZ],
    to: [v.toX, v.toY, v.toZ]
  };
}

function vectorPoint(
  offset: number,
  coords: [number, number, number],
  rotateZ: number,
  scale: number,
  opacity: number
): AnimationKeyframePoint {
  return {
    offset,
    opacity,
    translateX: Number(coords[0].toFixed(2)),
    translateY: Number(coords[1].toFixed(2)),
    translateZ: Number(coords[2].toFixed(2)),
    rotateZ,
    scaleX: scale,
    scaleY: scale,
    scaleZ: scale,
    blur: 0,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    dropShadow: 0,
    clipPath: 'none'
  };
}

function vectorWarpSamples(acceleration: number, deceleration: number, count: number): number[] {
  const accel = Math.max(0, Math.min(0.9, Number.isFinite(acceleration) ? acceleration : 0));
  const decel = Math.max(0, Math.min(0.9, Number.isFinite(deceleration) ? deceleration : 0));
  if (accel <= 0.0001 && decel <= 0.0001) {
    const linear: number[] = [];
    for (let i = 0; i <= count; i += 1) linear.push(i / count);
    return linear;
  }
  // Build a velocity profile that eases away from the start (acceleration) and
  // into the end (deceleration), then integrate it into progress samples.
  const steps = Math.max(64, count * 12);
  const speedAt = (t: number) =>
    (1 - accel * Math.pow(1 - t, 2)) * (1 - decel * Math.pow(t, 2));
  const cumulative: number[] = [0];
  for (let i = 1; i <= steps; i += 1) {
    const t0 = (i - 1) / steps;
    const t1 = i / steps;
    cumulative.push(cumulative[i - 1] + ((speedAt(t0) + speedAt(t1)) / 2) / steps);
  }
  const total = cumulative[steps] || 1;
  // Sample the integrated curve at evenly spaced times so the returned values
  // are eased progress positions for each keyframe offset.
  const samples: number[] = [0];
  for (let i = 1; i <= count; i += 1) {
    const stepIndex = Math.min(steps, Math.max(0, Math.round((i / count) * steps)));
    samples.push(Math.max(0, Math.min(1, cumulative[stepIndex] / total)));
  }
  samples[0] = 0;
  samples[count] = 1;
  return samples;
}

interface VectorPose {
  coords: [number, number, number];
  rotate: number;
  scale: number;
  opacity: number;
}

function lerpVectorPose(a: VectorPose, b: VectorPose, progress: number): VectorPose {
  const u = Math.max(0, Math.min(1, progress));
  const mix = (x: number, y: number) => Number((x + (y - x) * u).toFixed(2));
  return {
    coords: [
      mix(a.coords[0], b.coords[0]),
      mix(a.coords[1], b.coords[1]),
      mix(a.coords[2], b.coords[2])
    ],
    rotate: mix(a.rotate, b.rotate),
    scale: mix(a.scale, b.scale),
    opacity: mix(a.opacity, b.opacity)
  };
}

function buildVectorSegment(
  fromPose: VectorPose,
  toPose: VectorPose,
  v: VectorPlacementConfig,
  offsetStart: number,
  offsetEnd: number,
  count: number
): AnimationKeyframePoint[] {
  const samples = vectorWarpSamples(v.acceleration, v.deceleration, count);
  return samples.map((u, index) => {
    const offset = offsetStart + ((offsetEnd - offsetStart) * index) / count;
    const pose = lerpVectorPose(fromPose, toPose, u);
    return vectorPoint(
      Number(offset.toFixed(2)),
      pose.coords,
      pose.rotate,
      pose.scale,
      pose.opacity
    );
  });
}

function buildVectorPoints(
  track: ElementTrackConfig,
  phase: 'entrance' | 'exit' | 'loop'
): AnimationKeyframePoint[] {
  const v = track.vector;
  const { from, to } = resolveVectorEndpoints(v);
  const startOpacity = track.startOpacity;
  const endOpacity = track.endOpacity;
  const hasWarp =
    Math.max(0, v.acceleration || 0) > 0.0001 || Math.max(0, v.deceleration || 0) > 0.0001;
  const count = hasWarp ? 12 : 1;
  const enterPose: VectorPose = {
    coords: [from[0], from[1], from[2]],
    rotate: v.rotateFrom,
    scale: v.scaleFrom,
    opacity: startOpacity
  };
  const settlePose: VectorPose = {
    coords: [to[0], to[1], to[2]],
    rotate: v.rotateTo,
    scale: v.scaleTo,
    opacity: endOpacity
  };
  if (phase === 'exit') {
    const exitStart: VectorPose = { ...settlePose, opacity: startOpacity };
    const exitEnd: VectorPose = { ...enterPose, opacity: endOpacity };
    return buildVectorSegment(exitStart, exitEnd, v, 0, 100, count);
  }
  if (phase === 'loop' && v.loop === 'ping-pong') {
    const forward = buildVectorSegment(enterPose, settlePose, v, 0, 50, count);
    const backward = buildVectorSegment(settlePose, enterPose, v, 50, 100, count);
    return [...forward, ...backward.slice(1)];
  }
  return buildVectorSegment(enterPose, settlePose, v, 0, 100, count);
}

function buildContinuousFallbackPoints(spec: ElementTrackConfig): AnimationKeyframePoint[] {
  const amp = Math.max(0.1, Math.min(4, spec.intensity));
  switch (spec.animation) {
    case 'idle-float':
    case 'loop-bounce':
      return [
        { offset: 0, translateY: 0, opacity: spec.startOpacity },
        { offset: 50, translateY: -Math.max(2, spec.distancePx) * amp, opacity: spec.startOpacity },
        { offset: 100, translateY: 0, opacity: spec.startOpacity }
      ];
    case 'idle-breathe':
      return [
        { offset: 0, scaleX: 1, scaleY: 1, opacity: spec.startOpacity },
        { offset: 50, scaleX: 1 + 0.04 * amp, scaleY: 1 + 0.04 * amp, opacity: 0.86 },
        { offset: 100, scaleX: 1, scaleY: 1, opacity: spec.startOpacity }
      ];
    case 'idle-sway':
      return [
        { offset: 0, rotateZ: -3 * amp },
        { offset: 50, rotateZ: 3 * amp },
        { offset: 100, rotateZ: -3 * amp }
      ];
    case 'idle-glow':
    case 'loop-breathe-glow':
      return [
        { offset: 0, brightness: 100, saturation: 100, opacity: spec.startOpacity },
        { offset: 50, brightness: 100 + 30 * amp, saturation: 100 + 16 * amp, opacity: 0.9 },
        { offset: 100, brightness: 100, saturation: 100, opacity: spec.startOpacity }
      ];
    case 'loop-pulse':
      return [
        { offset: 0, scaleX: 1, scaleY: 1 },
        { offset: 45, scaleX: 1 + 0.06 * amp, scaleY: 1 + 0.06 * amp },
        { offset: 100, scaleX: 1, scaleY: 1 }
      ];
    case 'loop-wiggle':
      return [
        { offset: 0, rotateZ: 0 },
        { offset: 25, rotateZ: -5 * amp },
        { offset: 50, rotateZ: 5 * amp },
        { offset: 75, rotateZ: -3 * amp },
        { offset: 100, rotateZ: 0 }
      ];
    case 'rotate-cw':
      return [
        { offset: 0, rotateZ: 0 },
        { offset: 100, rotateZ: 360 * Math.max(1, Math.round(amp)) }
      ];
    case 'rotate-ccw':
      return [
        { offset: 0, rotateZ: 0 },
        { offset: 100, rotateZ: -360 * Math.max(1, Math.round(amp)) }
      ];
    case 'rotate-pendulum':
      return [
        { offset: 0, rotateZ: -8 * amp },
        { offset: 50, rotateZ: 8 * amp },
        { offset: 100, rotateZ: -8 * amp }
      ];
    case 'rotate-tilt':
      return [
        { offset: 0, rotateX: -10 * amp, rotateZ: -2 },
        { offset: 50, rotateX: 10 * amp, rotateZ: 2 },
        { offset: 100, rotateX: -10 * amp, rotateZ: -2 }
      ];
    default:
      return [specStartPoint(spec), specEndPoint(spec)];
  }
}

function scalePointIntensity(point: AnimationKeyframePoint, intensity: number): AnimationKeyframePoint {
  if (!Number.isFinite(intensity) || intensity === 1) return point;
  const scaleDelta = (value: number | undefined) =>
    value === undefined ? undefined : Number((1 + (value - 1) * intensity).toFixed(3));
  const mul = (value: number | undefined) =>
    value === undefined ? undefined : Number((value * intensity).toFixed(2));
  const scaledDeviation = (value: number | undefined) =>
    value === undefined ? undefined : Number((100 + (value - 100) * intensity).toFixed(1));
  return {
    ...point,
    translateX: mul(point.translateX),
    translateY: mul(point.translateY),
    translateZ: mul(point.translateZ),
    scaleX: scaleDelta(point.scaleX),
    scaleY: scaleDelta(point.scaleY),
    scaleZ: scaleDelta(point.scaleZ),
    rotateX: mul(point.rotateX),
    rotateY: mul(point.rotateY),
    rotateZ: mul(point.rotateZ),
    skewX: mul(point.skewX),
    skewY: mul(point.skewY),
    blur: mul(point.blur),
    brightness: scaledDeviation(point.brightness),
    contrast: scaledDeviation(point.contrast),
    saturation: scaledDeviation(point.saturation),
    dropShadow: mul(point.dropShadow)
  };
}

function hasCustomEndpointFields(spec: ElementTrackConfig): boolean {
  const near = (a: number, b: number) => Math.abs(a - b) > 0.0001;
  return (
    near(spec.startOpacity, 1) ||
    near(spec.endOpacity, 1) ||
    near(spec.startTranslateX, 0) ||
    near(spec.startTranslateY, 0) ||
    near(spec.startTranslateZ, 0) ||
    near(spec.endTranslateX, 0) ||
    near(spec.endTranslateY, 0) ||
    near(spec.endTranslateZ, 0) ||
    near(spec.startScaleX, 1) ||
    near(spec.startScaleY, 1) ||
    near(spec.startScaleZ, 1) ||
    near(spec.endScaleX, 1) ||
    near(spec.endScaleY, 1) ||
    near(spec.endScaleZ, 1) ||
    near(spec.startRotateX, 0) ||
    near(spec.startRotateY, 0) ||
    near(spec.startRotateZ, 0) ||
    near(spec.endRotateX, 0) ||
    near(spec.endRotateY, 0) ||
    near(spec.endRotateZ, 0) ||
    near(spec.startSkewX, 0) ||
    near(spec.startSkewY, 0) ||
    near(spec.endSkewX, 0) ||
    near(spec.endSkewY, 0) ||
    near(spec.startBlur, 0) ||
    near(spec.endBlur, 0) ||
    near(spec.startBrightness, 100) ||
    near(spec.endBrightness, 100) ||
    near(spec.startContrast, 100) ||
    near(spec.endContrast, 100) ||
    near(spec.startSaturation, 100) ||
    near(spec.endSaturation, 100) ||
    near(spec.startDropShadow, 0) ||
    near(spec.endDropShadow, 0) ||
    Boolean(spec.startClipPath && spec.startClipPath !== 'none') ||
    Boolean(spec.endClipPath && spec.endClipPath !== 'none')
  );
}

interface MotionDefaults {
  start?: Partial<AnimationKeyframePoint>;
  end?: Partial<AnimationKeyframePoint>;
}

function builtInMotionDefaults(
  animation: string,
  phase: 'entrance' | 'exit',
  distancePx: number
): MotionDefaults {
  const dist = Math.max(0, Number.isFinite(distancePx) ? distancePx : 0);
  if (phase === 'entrance') {
    switch (animation) {
      case 'fade':
        return { start: { opacity: 0 } };
      case 'slide-up':
        return { start: { opacity: 0, translateY: dist } };
      case 'slide-down':
        return { start: { opacity: 0, translateY: -dist } };
      case 'slide-left':
        return { start: { opacity: 0, translateX: -dist } };
      case 'slide-right':
        return { start: { opacity: 0, translateX: dist } };
      case 'pop':
        return { start: { opacity: 0, scaleX: 0.84, scaleY: 0.84 } };
      case 'pop-elastic':
        return { start: { opacity: 0, scaleX: 0.65, scaleY: 0.65 } };
      case 'bounce':
        return {
          start: { opacity: 0, scaleX: 0.75, scaleY: 0.75, translateY: dist * 0.6 }
        };
      case 'flip-x':
        return { start: { opacity: 0, rotateX: -55 } };
      case 'flip-y':
        return { start: { opacity: 0, rotateY: 55 } };
      case 'rotate-in':
        return { start: { opacity: 0, rotateZ: -10, scaleX: 0.88, scaleY: 0.88 } };
      case 'zoom-blur':
        return { start: { opacity: 0, blur: 6, scaleX: 1.06, scaleY: 1.06 } };
      case 'skew-slide':
        return { start: { opacity: 0, translateX: -dist, skewX: -10 } };
      default:
        return {};
    }
  }
  switch (animation) {
    case 'fade':
      return { end: { opacity: 0 } };
    case 'pop-out':
      return { end: { opacity: 0, scaleX: 0.65, scaleY: 0.65 } };
    case 'slide-up':
      return { end: { opacity: 0, translateY: -dist } };
    case 'slide-down':
      return { end: { opacity: 0, translateY: dist } };
    case 'slide-left':
      return { end: { opacity: 0, translateX: -dist } };
    case 'slide-right':
      return { end: { opacity: 0, translateX: dist } };
    case 'shrink':
      return { end: { opacity: 0, scaleX: 0.8, scaleY: 0.8 } };
    case 'blur-out':
      return { end: { opacity: 0, blur: 8, scaleX: 0.96, scaleY: 0.96 } };
    case 'flip-out':
      return { end: { opacity: 0, rotateX: 60 } };
    case 'rotate-out':
      return { end: { opacity: 0, rotateZ: 12, scaleX: 0.82, scaleY: 0.82 } };
    default:
      return {};
  }
}

/**
 * Selecting an animation type by name should visibly animate even when the
 * user has not hand-tuned the start/end endpoints. Only apply defaults to
 * property groups the user has left neutral so manual overrides always win.
 */
function withBuiltInMotionDefaults(
  spec: ElementTrackConfig,
  phase: 'entrance' | 'exit'
): [AnimationKeyframePoint, AnimationKeyframePoint] {
  const start = specStartPoint(spec);
  const end = specEndPoint(spec);
  const defaults = builtInMotionDefaults(spec.animation, phase, spec.distancePx);
  const neutral = {
    opacity: spec.startOpacity === 1 && spec.endOpacity === 1,
    translateX: spec.startTranslateX === 0 && spec.endTranslateX === 0,
    translateY: spec.startTranslateY === 0 && spec.endTranslateY === 0,
    translateZ: spec.startTranslateZ === 0 && spec.endTranslateZ === 0,
    scaleX: spec.startScaleX === 1 && spec.endScaleX === 1,
    scaleY: spec.startScaleY === 1 && spec.endScaleY === 1,
    scaleZ: spec.startScaleZ === 1 && spec.endScaleZ === 1,
    rotateX: spec.startRotateX === 0 && spec.endRotateX === 0,
    rotateY: spec.startRotateY === 0 && spec.endRotateY === 0,
    rotateZ: spec.startRotateZ === 0 && spec.endRotateZ === 0,
    skewX: spec.startSkewX === 0 && spec.endSkewX === 0,
    skewY: spec.startSkewY === 0 && spec.endSkewY === 0,
    blur: spec.startBlur === 0 && spec.endBlur === 0
  };
  const applySide = (
    point: AnimationKeyframePoint,
    def: Partial<AnimationKeyframePoint> | undefined
  ) => {
    if (!def) return;
    if (def.opacity !== undefined && neutral.opacity) point.opacity = def.opacity;
    if (def.translateX !== undefined && neutral.translateX) point.translateX = def.translateX;
    if (def.translateY !== undefined && neutral.translateY) point.translateY = def.translateY;
    if (def.translateZ !== undefined && neutral.translateZ) point.translateZ = def.translateZ;
    if (def.scaleX !== undefined && neutral.scaleX) point.scaleX = def.scaleX;
    if (def.scaleY !== undefined && neutral.scaleY) point.scaleY = def.scaleY;
    if (def.scaleZ !== undefined && neutral.scaleZ) point.scaleZ = def.scaleZ;
    if (def.rotateX !== undefined && neutral.rotateX) point.rotateX = def.rotateX;
    if (def.rotateY !== undefined && neutral.rotateY) point.rotateY = def.rotateY;
    if (def.rotateZ !== undefined && neutral.rotateZ) point.rotateZ = def.rotateZ;
    if (def.skewX !== undefined && neutral.skewX) point.skewX = def.skewX;
    if (def.skewY !== undefined && neutral.skewY) point.skewY = def.skewY;
    if (def.blur !== undefined && neutral.blur) point.blur = def.blur;
  };
  applySide(start, defaults.start);
  applySide(end, defaults.end);
  return [start, end];
}

function buildRichKeyframes(
  name: string,
  spec: ElementTrackConfig,
  phase: 'entrance' | 'exit' | 'continuous'
): { css: string; durationMs: number; easing: string; iteration: string; direction: string; isVector: boolean } {
  const isVector = spec.animation === 'vector-placement';
  const easing = isVector ? resolveVectorEasing(spec) : resolveEasingCss(spec.easing, spec.customBezier);
  let points: AnimationKeyframePoint[];
  if (isVector) {
    points = buildVectorPoints(spec, phase === 'exit' ? 'exit' : phase === 'continuous' ? 'loop' : 'entrance');
  } else if (spec.useCustomKeyframes && spec.customKeyframes.length > 0) {
    points = spec.customKeyframes.map((point) => ({ ...point }));
  } else if (phase === 'continuous') {
    points = hasCustomEndpointFields(spec)
      ? [specStartPoint(spec), specEndPoint(spec)]
      : buildContinuousFallbackPoints(spec);
  } else {
    points = withBuiltInMotionDefaults(spec, phase);
  }
  const intensity = Math.max(0, Math.min(4, spec.intensity || 1));
  if (intensity !== 1) {
    points = points.map((point) => scalePointIntensity(point, intensity));
  }
  if (points.length === 1) points.push({ ...points[0], offset: 100 });
  const css = name ? keyframesFromPoints(name, points, spec) : '';
  const rate = Math.max(0.1, Math.min(4, spec.playbackRate || 1));
  let durationMs = Math.max(0, Math.round(spec.durationMs / rate));
  if (isVector) {
    const loopSpeed = Math.max(0.1, Math.min(4, spec.vector.speed || 1));
    durationMs = Math.max(0, Math.round((spec.vector.durationMs || spec.durationMs) / rate / loopSpeed));
  }
  let iteration = spec.iterationCount;
  let direction = spec.direction;
  if (isVector && phase === 'continuous') {
    if (iteration === '1') iteration = 'infinite';
    if (spec.vector.loop === 'ping-pong') direction = 'alternate';
  } else if (phase === 'continuous' && iteration === '1') {
    iteration = 'infinite';
  }
  return { css, durationMs, easing, iteration, direction, isVector };
}

interface CompiledAnimationToken {
  name: string;
  durationMs: number;
  easing: string;
  delayCss: string;
  iteration: string;
  direction: string;
  fill: string;
  playState: string;
}

function tokenToCss(token: CompiledAnimationToken): string {
  return `${token.name} ${token.durationMs}ms ${token.easing} ${token.delayCss} ${token.iteration} ${token.direction} ${token.fill}`;
}

function compileTrackToken(
  element: AnimationElementKey,
  trackKey: AnimationTrackKey,
  spec: ElementTrackConfig,
  delayOverride?: string
): { token: CompiledAnimationToken; keyframes: string[] } | null {
  if (!spec.enabled || spec.animation === 'none') return null;
  const phase: 'entrance' | 'exit' | 'continuous' =
    trackKey === 'entrance' ? 'entrance' : trackKey === 'exit' ? 'exit' : 'continuous';
  const name = `chummy-${element === 'bubble' ? 'bubble' : 'elem'}-${element === 'bubble' ? '' : `${element}-`}${trackKey}`.replace(/-+/g, '-');
  const built = buildRichKeyframes(name, spec, phase);
  if (!built.css) return null;
  const delayBase =
    spec.animation === 'vector-placement'
      ? spec.vector.delayMs
      : spec.delayMs;
  const delayCss = delayOverride ?? `${Math.max(0, delayBase)}ms`;
  const fill =
    phase === 'continuous'
      ? spec.fillMode === 'both' || spec.fillMode === 'forwards'
        ? spec.fillMode
        : 'none'
      : spec.fillMode;
  return {
    token: {
      name,
      durationMs: built.durationMs,
      easing: built.easing,
      delayCss,
      iteration: built.iteration,
      direction: built.direction,
      fill,
      playState: spec.playState
    },
    keyframes: [built.css]
  };
}

function buildAnimationRule(
  selector: string,
  tokens: CompiledAnimationToken[],
  declarations: string[] = []
): string {
  if (tokens.length === 0) return '';
  const animationCss = tokens.map(tokenToCss).join(',\n  ');
  const lines = [...declarations, `animation: ${animationCss};`];
  if (tokens.some((t) => t.playState === 'paused')) {
    lines.push(`animation-play-state: ${tokens.map((t) => t.playState).join(', ')};`);
  }
  return `${selector} {\n  ${lines.join('\n  ')}\n}`;
}

function elementSelector(element: AnimationElementKey, exiting = false): string {
  const base =
    element === 'bubble'
      ? '.chummy-message'
      : element === 'bubbleText'
        ? '.chummy-text'
        : element === 'bubbleTextInner'
          ? '.chummy-text-inner'
          : element === 'bubbleUsername'
            ? '.chummy-meta'
            : '.chummy-author-text';
  if (!exiting) return base;
  if (element === 'bubble') return '.chummy-message.is-exiting';
  return `.chummy-message.is-exiting ${base}`;
}

function compileElementSet(
  element: AnimationElementKey,
  set: ElementAnimationSet,
  legacyNames: boolean,
  extraEntranceDelayCss?: string
): { rules: string[]; keyframes: string[] } {
  const rules: string[] = [];
  const keyframes: string[] = [];
  const isBubble = element === 'bubble';
  const legacyKeyMap: Partial<Record<AnimationElementKey, string>> = {
    bubbleText: 'bubble-text',
    bubbleTextInner: 'text-inner',
    bubbleUsername: 'username-pill',
    bubbleUsernameInner: 'username-text'
  };
  const selector = elementSelector(element, false);
  const tokens: CompiledAnimationToken[] = [];

  const addTrack = (
    trackKey: AnimationTrackKey,
    delayOverride?: string
  ): boolean => {
    const spec = set[trackKey];
    if (!spec.enabled || spec.animation === 'none') return false;
    const compiled = compileTrackToken(element, trackKey, spec, delayOverride);
    if (!compiled) return false;
    if (legacyNames && !isBubble && trackKey === 'entrance' && compiled.token.name.includes('-entrance')) {
      // Keep legacy element animation names for compatibility with existing presets.
      const legacyName = `chummy-elem-${legacyKeyMap[element] ?? element}`;
      compiled.keyframes = compiled.keyframes.map((css) => css.replace(compiled.token.name, legacyName));
      compiled.token.name = legacyName;
    }
    tokens.push(compiled.token);
    keyframes.push(...compiled.keyframes);
    return true;
  };

  const entranceStagger = Math.max(0, set.entrance.staggerMs || 0);
  const entranceDelayOverride =
    extraEntranceDelayCss ??
    (entranceStagger > 0
      ? `calc(var(--chummy-stagger-index, 0) * ${entranceStagger}ms + ${Math.max(0, set.entrance.delayMs || 0)}ms)`
      : undefined);
  addTrack('entrance', entranceDelayOverride);
  const trackDelay = (spec: ElementTrackConfig) =>
    Math.max(0, spec.animation === 'vector-placement' ? spec.vector.delayMs : spec.delayMs);
  const continuousDelay = (spec: ElementTrackConfig): string | undefined => {
    if (!spec.chainAfterEntrance) return undefined;
    if (set.entrance.enabled && set.entrance.animation !== 'none') {
      const entranceDelay = Math.max(0, set.entrance.delayMs || 0);
      const entranceRate = Math.max(0.1, set.entrance.playbackRate || 1);
      const entranceDuration =
        set.entrance.animation === 'vector-placement'
          ? Math.max(
              0,
              Math.round(
                (set.entrance.vector.durationMs || set.entrance.durationMs || 0) /
                  entranceRate /
                  Math.max(0.1, set.entrance.vector.speed || 1)
              )
            )
          : Math.max(0, Math.round((set.entrance.durationMs || 0) / entranceRate));
      return `calc(${entranceDelay}ms + ${entranceDuration}ms + ${trackDelay(spec)}ms)`;
    }
    return `${trackDelay(spec)}ms`;
  };
  addTrack('idle', continuousDelay(set.idle));
  addTrack('loop', continuousDelay(set.loop));
  addTrack('rotate', continuousDelay(set.rotate));

  const transformOrigin = set.entrance.enabled ? set.entrance.transformOrigin : 'center';
  if (tokens.length > 0) {
    const rule = buildAnimationRule(selector, tokens, [`transform-origin: ${transformOrigin};`]);
    if (rule) rules.push(rule);
  }

  // Exit track (only applies to nodes while they are exiting)
  const exitSpec = set.exit;
  if (exitSpec.enabled && exitSpec.animation !== 'none' && !isBubble) {
    const exitCompiled = compileTrackToken(element, 'exit', exitSpec);
    if (exitCompiled) {
      rules.push(
        buildAnimationRule(elementSelector(element, true), [exitCompiled.token], [
          `transform-origin: ${exitSpec.transformOrigin};`
        ])
      );
      keyframes.push(...exitCompiled.keyframes);
    }
  }

  return { rules, keyframes };
}

function getRoleSelector(role: ChatterRoleKey): string {
  switch (role) {
    case 'broadcaster':
      return '.chummy-message[data-is-broadcaster="true"]';
    case 'moderator':
      return '.chummy-message[data-is-mod="true"]:not([data-is-broadcaster="true"])';
    case 'vip':
      return '.chummy-message[data-is-vip="true"]:not([data-is-broadcaster="true"]):not([data-is-mod="true"])';
    case 'subscriber':
      return '.chummy-message[data-is-sub="true"]:not([data-is-broadcaster="true"]):not([data-is-mod="true"]):not([data-is-vip="true"])';
    default:
      return '.chummy-message[data-role="viewer"]';
  }
}

function compileStyleRuleCss(
  selector: string,
  rule: RoleStyleRule,
  baseFontSize: number,
  options: { important?: boolean; visibleDisplay?: string } = {}
): string[] {
  const bang = options.important ? ' !important' : '';
  const out: string[] = [];

  if (!rule.visible) {
    out.push(`${selector} { display: none !important; }`);
    return out;
  }
  if (options.visibleDisplay) {
    // A visible custom-user rule must be able to bring back a message whose
    // role was hidden by an earlier `display: none !important` rule.
    out.push(`${selector} { display: ${options.visibleDisplay} !important; }`);
  }

  const msgProps: string[] = [];
  if (rule.overrideBubbleBg) {
    const startColor = hexToRgba(rule.bubbleBgColor, rule.bubbleBgOpacity);
    const endColor = hexToRgba(rule.bubbleBgColorEnd || rule.bubbleBgColor, rule.bubbleBgOpacity);
    const bgCss =
      rule.bubbleFillMode === 'gradient'
        ? `linear-gradient(${rule.bubbleGradientAngle}deg, ${startColor}, ${endColor})`
        : startColor;
    msgProps.push(`background: ${bgCss}${bang};`);
    out.push(`${selector} .chummy-fill-layer {\n  background: ${bgCss}${bang};\n}`);
  }
  if (rule.overrideBorder) {
    if (rule.borderMode === 'gradient' || rule.borderMode === 'rainbow') {
      msgProps.push(`border: ${rule.borderWidth}px solid transparent${bang};`);
      const borderBg =
        rule.borderMode === 'rainbow'
          ? 'linear-gradient(135deg, #f59e0b, #ef4444, #ec4899, #8b5cf6, #38bdf8, #22c55e, #f59e0b) border-box'
          : `linear-gradient(135deg, ${rule.borderColor}, ${rule.borderColorEnd || rule.borderColor}) border-box`;
      const speed = Math.max(1, Math.min(60, rule.borderAnimationSpeed || 4));
      out.push(`${selector} .chummy-border-ring {
  display: block${bang};
  border: ${rule.borderWidth}px solid transparent${bang};
  background: ${borderBg}${bang};
  background-size: 200% 200%${bang};
  -webkit-mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;${rule.borderAnimated || rule.borderMode === 'rainbow' || rule.borderMode === 'gradient' ? `\n  animation: chummy-border-flow ${speed}s linear infinite;` : ''}
}`);
    } else {
      msgProps.push(`border: ${rule.borderWidth}px solid ${rule.borderColor}${bang};`);
    }
  }
  if (rule.scale !== 1) {
    msgProps.push(`font-size: ${(baseFontSize * rule.scale).toFixed(1)}px${bang};`);
  }
  if (msgProps.length > 0) {
    out.push(`${selector} {\n  ${msgProps.join('\n  ')}\n}`);
  }

  if (rule.overrideNameColor) {
    if (rule.nameRainbow) {
      const speed = Math.max(1, Math.min(60, rule.nameRainbowSpeed || 6));
      out.push(`${selector} .chummy-author {
  background-image: linear-gradient(90deg, #f59e0b, #ef4444, #ec4899, #8b5cf6, #38bdf8, #22c55e, #f59e0b);
  background-size: 200% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent !important;
  animation: chummy-text-rainbow ${speed}s linear infinite;
}`);
    } else if (rule.nameGradientEnabled) {
      out.push(`${selector} .chummy-author {
  background-image: linear-gradient(${rule.nameGradientAngle}deg, ${rule.nameColor}, ${rule.nameColorEnd || rule.nameColor});
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent !important;
}`);
    } else {
      out.push(`${selector} .chummy-author {\n  color: ${rule.nameColor}${bang || ' !important'};\n}`);
    }
  }

  if (rule.overrideTextColor) {
    out.push(`${selector} .chummy-text {\n  color: ${rule.textColor}${bang};\n}`);
  }

  if (rule.showRoleTag) {
    out.push(`${selector} .chummy-role-tag {\n  background: ${hexToRgba(rule.borderColor, 0.25)}${bang};\n  border: 1px solid ${hexToRgba(rule.borderColor, 0.7)}${bang};\n  color: ${rule.overrideNameColor ? rule.nameColor : '#f3f4f6'}${bang};\n}`);
  }

  return out;
}

function compileRoleRuleCss(role: ChatterRoleKey, rule: RoleStyleRule, baseFontSize: number): string[] {
  return compileStyleRuleCss(getRoleSelector(role), rule, baseFontSize);
}

function normalizeChatterName(name: string): string {
  return name.trim().replace(/^@+/, '').toLowerCase();
}

function escapeCssAttributeValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\a ');
}

/**
 * Custom-user rules get ID-level specificity via `:not(#chummy-no-such-id)`
 * so they reliably win over every role selector (including role rules that
 * use `!important`) without affecting the document.
 */
function getCustomUserSelector(rule: CustomChatterRule): string {
  const author = escapeCssAttributeValue(normalizeChatterName(rule.userName));
  const platform =
    rule.platform === 'youtube' || rule.platform === 'twitch'
      ? `[data-platform="${rule.platform}"]`
      : '';
  return `.chummy-message${platform}[data-author="${author}"]:not(#chummy-no-such-id)`;
}

interface SvgArtConfig {
  enabled: boolean;
  svg: string;
  tint: string;
  opacity: number;
  mode: 'behind' | 'front';
  fit: 'contain' | 'cover' | 'stretch';
  scale: number;
  rotation: number;
  offsetX: number;
  offsetY: number;
}

function buildSvgArtCss(selector: string, config: SvgArtConfig): string {
  if (!config.enabled) return '';
  const dataUri = svgToCssDataUri(config.svg, config.tint);
  if (!dataUri) return '';
  const fitCss =
    config.fit === 'cover' ? 'cover' : config.fit === 'stretch' ? '100% 100%' : 'contain';
  const scale = Math.max(0.1, Math.min(3, config.scale / 100)).toFixed(2);
  const rotation = Math.max(-180, Math.min(180, Math.round(config.rotation)));
  const offsetX = Math.max(-80, Math.min(80, Math.round(config.offsetX)));
  const offsetY = Math.max(-80, Math.min(80, Math.round(config.offsetY)));
  const opacity = Math.max(0, Math.min(1, config.opacity)).toFixed(2);
  return `${selector} {
  z-index: ${config.mode === 'front' ? 2 : 0};
}
${selector}::before {
  content: "";
  position: absolute;
  inset: 0;
  background-image: ${dataUri};
  background-repeat: no-repeat;
  background-position: center;
  background-size: ${fitCss};
  opacity: ${opacity};
  transform: translate(${offsetX}px, ${offsetY}px) rotate(${rotation}deg) scale(${scale});
  transform-origin: center;
}`;
}

const overlayCssCache = new WeakMap<object, string>();

/**
 * Compile CSS with a per-design-object cache. Overlay settings are treated as
 * immutable snapshots, so the same design reference (initial /overlay render,
 * settings broadcast, preview postMessage, repeated renders) compiles once.
 */
export function compileOverlayDesignCss(input?: Partial<OverlayDesignConfig>): string {
  if (input && typeof input === 'object') {
    const cached = overlayCssCache.get(input);
    if (cached !== undefined) return cached;
    const css = compileOverlayDesignCssUncached(input);
    overlayCssCache.set(input, css);
    return css;
  }
  return compileOverlayDesignCssUncached(input);
}

function compileOverlayDesignCssUncached(input?: Partial<OverlayDesignConfig>): string {
  const legacyIn = input?.animation ?? DEFAULT_ANIMATION_CONFIG.inAnimation;
  const legacyMs = input?.animationMs ?? DEFAULT_ANIMATION_CONFIG.inDurationMs;
  const anim: AnimationDesignConfig = {
    ...DEFAULT_ANIMATION_CONFIG,
    inAnimation: legacyIn,
    inDurationMs: legacyMs,
    ...(input?.anim ?? {}),
    bubbleTextAnim: {
      ...(DEFAULT_ANIMATION_CONFIG.bubbleTextAnim ?? DEFAULT_ELEMENT_ANIM),
      ...(input?.anim?.bubbleTextAnim ?? {})
    },
    bubbleTextInnerAnim: {
      ...(DEFAULT_ANIMATION_CONFIG.bubbleTextInnerAnim ?? DEFAULT_ELEMENT_ANIM),
      ...(input?.anim?.bubbleTextInnerAnim ?? {})
    },
    bubbleUsernameAnim: {
      ...(DEFAULT_ANIMATION_CONFIG.bubbleUsernameAnim ?? DEFAULT_ELEMENT_ANIM),
      ...(input?.anim?.bubbleUsernameAnim ?? {})
    },
    bubbleUsernameInnerAnim: {
      ...(DEFAULT_ANIMATION_CONFIG.bubbleUsernameInnerAnim ?? DEFAULT_ELEMENT_ANIM),
      ...(input?.anim?.bubbleUsernameInnerAnim ?? {})
    }
  };

  const highlight: HighlightDesignConfig = {
    ...DEFAULT_HIGHLIGHT_CONFIG,
    effect: input?.highlight?.effect ?? input?.anim?.highlightEffect ?? DEFAULT_HIGHLIGHT_CONFIG.effect,
    ...(input?.highlight ?? {})
  };

  const roles: RoleStylesConfig = {
    broadcaster: { ...DEFAULT_ROLE_STYLES.broadcaster, ...(input?.roles?.broadcaster ?? {}) },
    moderator: { ...DEFAULT_ROLE_STYLES.moderator, ...(input?.roles?.moderator ?? {}) },
    vip: { ...DEFAULT_ROLE_STYLES.vip, ...(input?.roles?.vip ?? {}) },
    subscriber: { ...DEFAULT_ROLE_STYLES.subscriber, ...(input?.roles?.subscriber ?? {}) },
    viewer: { ...DEFAULT_ROLE_STYLES.viewer, ...(input?.roles?.viewer ?? {}) }
  };
  const userRules: CustomChatterRule[] = Array.isArray(input?.userRules)
    ? input.userRules.filter(
        (rule): rule is CustomChatterRule =>
          Boolean(rule) && typeof rule.userName === 'string' && rule.userName.trim().length > 0
      )
    : [];

  const design: OverlayDesignConfig = {
    ...DEFAULT_OVERLAY_DESIGN,
    ...input,
    anim,
    highlight,
    roles,
    userRules,
    bubble: { ...DEFAULT_OVERLAY_DESIGN.bubble, ...(input?.bubble ?? {}) },
    typography: { ...DEFAULT_OVERLAY_DESIGN.typography, ...(input?.typography ?? {}) },
    badges: { ...DEFAULT_OVERLAY_DESIGN.badges, ...(input?.badges ?? {}) },
    vector: { ...DEFAULT_VECTOR_CONFIG, ...(input?.vector ?? {}) },
    vectors: Array.isArray(input?.vectors) ? input.vectors : [],
    filters: { ...DEFAULT_OVERLAY_DESIGN.filters, ...(input?.filters ?? {}) }
  };

  const rawElements = input?.anim?.elements;
  const defaultElements = createDefaultElementAnimations();
  const legacyElements = sanitizeElementAnimations(undefined, anim);
  const rawElementsAreDefault =
    !rawElements || stableStringify(rawElements) === stableStringify(defaultElements);
  const resolvedElements = rawElementsAreDefault
    ? legacyElements
    : sanitizeElementAnimations(rawElements, anim);
  // Legacy configs that were sanitized gain an explicit element matrix derived
  // from their legacy fields. Keep those on the legacy CSS path when nothing
  // beyond the legacy bubble tracks was customized. Compare with sorted keys
  // because saved JSON may order keyframe fields differently.
  const usesLegacyElements =
    rawElementsAreDefault ||
    stableStringify(resolvedElements) === stableStringify(legacyElements);

  const { bubble: b, typography: t, badges: bd, vector: v } = design;
  const font = resolveFontFamily(design);

  const bgSolid = hexToRgba(b.bgColor, b.bgOpacity);
  const bgMid = hexToRgba(b.gradientColorMid || b.bgColor, b.bgOpacity);
  const bgEnd = hexToRgba(b.gradientColorEnd, b.bgOpacity);
  const baseFillLayer =
    b.bgOpacity <= 0
      ? 'none'
      : b.fillMode === 'gradient'
        ? `linear-gradient(${b.gradientAngle}deg, ${bgSolid}, ${bgMid}, ${bgEnd})`
        : `linear-gradient(${bgSolid}, ${bgSolid})`;
  const fillLayerBg =
    b.fillMode === 'rainbow'
      ? `linear-gradient(${b.gradientAngle}deg, ${hexToRgba('#f59e0b', b.bgOpacity)}, ${hexToRgba('#ec4899', b.bgOpacity)}, ${hexToRgba('#8b5cf6', b.bgOpacity)}, ${hexToRgba('#38bdf8', b.bgOpacity)}, ${hexToRgba('#22c55e', b.bgOpacity)}, ${hexToRgba('#f59e0b', b.bgOpacity)})`
      : baseFillLayer;
  const fillLayerActive = b.bgOpacity > 0 && (b.fillMode === 'gradient' || b.fillMode === 'rainbow' || b.fillAnimated);
  const backgroundCss = b.bgOpacity <= 0 ? 'transparent' : baseFillLayer;

  const borderColor = hexToRgba(b.borderColor, b.borderOpacity);
  const borderColor2 = hexToRgba(b.borderColor2 || b.borderColor, b.borderOpacity);
  const borderColor3 = hexToRgba(b.borderColor3 || b.borderColor, b.borderOpacity);
  const borderRingActive =
    b.borderWidth > 0 && (b.borderMode === 'gradient' || b.borderMode === 'rainbow' || b.borderAnimated);

  const shadowX = Math.max(-40, Math.min(40, Math.round(b.shadowOffsetX || 0)));
  const shadowY = Math.max(-40, Math.min(40, Math.round(b.shadowOffsetY ?? 2)));
  const shadowColor = hexToRgba(b.shadowColor || '#000000', Math.max(0, Math.min(1, b.shadowOpacity)));
  const shadowCss = b.shadowEnabled ? `${shadowX}px ${shadowY}px ${b.shadowBlur}px ${shadowColor}` : 'none';

  const textShadowParts: string[] = [];
  if (t.textOutline) {
    const outlineWidth = Math.max(1, Math.min(8, Math.round(t.textOutlineWidth ?? 1)));
    const outlineColor = safeCssColor(t.textOutlineColor, '#000000');
    const w = outlineWidth;
    textShadowParts.push(
      `-${w}px -${w}px 0 ${outlineColor}`,
      `${w}px -${w}px 0 ${outlineColor}`,
      `-${w}px ${w}px 0 ${outlineColor}`,
      `${w}px ${w}px 0 ${outlineColor}`,
      `-${w}px 0 0 ${outlineColor}`,
      `${w}px 0 0 ${outlineColor}`,
      `0 -${w}px 0 ${outlineColor}`,
      `0 ${w}px 0 ${outlineColor}`
    );
  }
  if (t.textShadow) {
    const shadowX = Math.max(-20, Math.min(20, Math.round(t.textShadowOffsetX ?? 0)));
    const shadowY = Math.max(-20, Math.min(20, Math.round(t.textShadowOffsetY ?? 2)));
    const shadowBlur = Math.max(0, Math.min(40, Math.round(t.textShadowBlur ?? 6)));
    const shadowColor = hexToRgba(
      safeCssColor(t.textShadowColor, '#000000'),
      Math.max(0, Math.min(1, t.textShadowOpacity ?? 0.9))
    );
    textShadowParts.push(`${shadowX}px ${shadowY}px ${shadowBlur}px ${shadowColor}`);
  }
  const textShadowCss = textShadowParts.length > 0 ? textShadowParts.join(', ') : 'none';

  const badgeScale = Math.max(0.5, Math.min(2.5, bd.badgeScale ?? 1));
  const platformBadgeScale = Math.max(0.5, Math.min(2.5, bd.platformBadgeScale ?? 1));
  const badgeRadius =
    bd.badgeShape === 'square' ? '0px' : bd.badgeShape === 'rounded' ? '4px' : '999px';
  const badgeImgRadius = bd.badgeShape === 'circle' ? '50%' : badgeRadius;
  const badgeGap = Math.max(0, Math.min(20, Math.round(bd.badgeGap ?? 3)));
  const badgeBg = hexToRgba(
    safeCssColor(bd.badgeBgColor, '#ffffff'),
    Math.max(0, Math.min(1, bd.badgeBgOpacity ?? 0.14))
  );
  const userBadgeTextColor = safeCssColor(bd.badgeTextColor, '#f3f4f6');
  const platformBadgeTextColor = safeCssColor(bd.platformBadgeTextColor, '#ffffff');
  const channelTagColor = safeCssColor(bd.channelTagColor, '#cbd5e1');
  const channelTagBg = hexToRgba(
    safeCssColor(bd.channelTagBgColor, '#ffffff'),
    Math.max(0, Math.min(1, bd.channelTagBgOpacity ?? 0.12))
  );
  const timestampColor = safeCssColor(bd.timestampColor, '#94a3b8');
  const timestampSize = Math.max(8, Math.min(32, Math.round(bd.timestampSize ?? 11)));
  const letterSpacing = Math.max(-0.1, Math.min(0.5, t.letterSpacing ?? 0));
  const textTransform = ['none', 'uppercase', 'lowercase', 'capitalize'].includes(t.textTransform)
    ? t.textTransform
    : 'none';
  const textAlign = ['left', 'center', 'right'].includes(t.textAlign) ? t.textAlign : 'left';
  const authorScale = Math.max(0.7, Math.min(1.6, t.authorScale ?? 1));

  const tailMarginLeft = b.tailPosition === 'left-top' || b.tailPosition === 'left-bottom' ? b.tailSize + 2 : 0;
  const tailMarginRight = b.tailPosition === 'right-bottom' ? b.tailSize + 2 : 0;
  const tailMarginTop = b.tailPosition === 'top-left' ? b.tailSize + 2 : 0;
  const splitPillMarginTop = b.layoutMode === 'split-pill' ? 14 : 0;
  const maxWidthVal = Math.max(20, Math.min(100, b.maxWidthPct || 100));
  const maxWidthCss =
    tailMarginLeft || tailMarginRight
      ? maxWidthVal < 100
        ? `min(${maxWidthVal}%, calc(100% - ${tailMarginLeft + tailMarginRight}px))`
        : `calc(100% - ${tailMarginLeft + tailMarginRight}px)`
      : `${maxWidthVal}%`;
  const effectivePadLeft =
    b.accentStripeMode !== 'none' ? b.paddingX + Math.max(4, b.accentStripeWidth + 4) : b.paddingX;

  const lines: string[] = [
    `/* Generated by Chummy Visual OBS Studio (Theme: ${design.themeId}) */`
  ];
  if (font.googleImport) {
    lines.push(font.googleImport);
  }

  lines.push(`:root {
  --chummy-font: ${font.css};
  --chummy-font-size: ${t.fontSize}px;
  --chummy-line-height: ${t.lineHeight};
  --chummy-msg-bg: ${backgroundCss};
  --chummy-msg-border: ${borderColor};
  --chummy-msg-padding: ${b.paddingY}px ${b.paddingX}px;
  --chummy-msg-gap: ${b.gap}px;
  --chummy-text-color: ${t.textColor};
  --chummy-shadow: ${shadowCss};
  --chummy-emote-scale: ${t.emoteScale}em;
}`);

  lines.push(`.chummy-overlay {
  align-items: ${b.align === 'right' ? 'flex-end' : 'flex-start'};
  gap: ${b.gap}px;
}`);

  const msgRules: string[] = [
    'position: relative;',
    `background: ${fillLayerActive ? 'transparent !important' : backgroundCss};`,
    `border: ${b.borderWidth}px ${b.borderStyle} ${borderRingActive ? 'transparent' : borderColor};`,
    `border-radius: ${b.radiusTopLeft}px ${b.radiusTopRight}px ${b.radiusBottomRight}px ${b.radiusBottomLeft}px;`,
    `padding: ${b.paddingY}px ${b.paddingX}px ${b.paddingY}px ${effectivePadLeft}px;`,
    `box-shadow: ${shadowCss};`,
    `font-size: ${t.fontSize}px;`,
    `font-weight: ${t.fontWeight};`,
    `line-height: ${t.lineHeight};`,
    `letter-spacing: ${letterSpacing}em;`,
    `text-transform: ${textTransform};`,
    `text-align: ${textAlign};`,
    `color: ${t.textColor};`,
    `text-shadow: ${textShadowCss};`,
    `width: ${b.widthMode === 'full' ? '100%' : 'fit-content'};`,
    `max-width: ${maxWidthCss};`,
    `transform-origin: ${anim.inTransformOrigin ?? 'bottom left'};`
  ];

  if (b.backdropBlur > 0) {
    msgRules.push(`backdrop-filter: blur(${b.backdropBlur}px);`, `-webkit-backdrop-filter: blur(${b.backdropBlur}px);`);
  }
  if (tailMarginLeft > 0) msgRules.push(`margin-left: ${tailMarginLeft}px;`);
  if (tailMarginRight > 0) msgRules.push(`margin-right: ${tailMarginRight}px;`);
  if (tailMarginTop + splitPillMarginTop > 0) {
    msgRules.push(`margin-top: ${tailMarginTop + splitPillMarginTop}px;`);
  }

  if (b.layoutMode === 'stacked') {
    msgRules.push('display: flex;', 'flex-direction: column;', 'align-items: flex-start;', 'gap: 5px;');
  } else if (b.layoutMode === 'split-pill') {
    msgRules.push(
      'display: flex;',
      'flex-direction: column;',
      'align-items: flex-start;',
      `padding-top: ${Math.max(16, b.paddingY + 6)}px;`
    );
  } else {
    msgRules.push('display: block;');
  }

  const inEaseCss = resolveEasingCss(anim.inEasing, anim.inCustomBezier);
  const bubbleEntranceTrack = resolvedElements.bubble.entrance;
  const bubbleExitTrack = resolvedElements.bubble.exit;
  const useLegacyBubble = usesLegacyElements;

  const bubbleContinuousKeyframes: string[] = [];

  if (useLegacyBubble) {
    if (anim.inAnimation === 'none') {
      msgRules.push('animation: none;');
    } else {
      const animName = `chummy-in-${anim.inAnimation}`;
      const fillMode = anim.inFillMode ?? 'both';
      const iteration = anim.inIterationCount ?? '1';
      const direction = anim.inDirection ?? 'normal';
      if (anim.staggerMs > 0) {
        msgRules.push(
          `animation: ${animName} ${anim.inDurationMs}ms ${inEaseCss} ${iteration} ${direction} ${fillMode};`,
          `animation-delay: calc(var(--chummy-stagger-index, 0) * ${anim.staggerMs}ms + ${anim.inDelayMs ?? 0}ms);`
        );
      } else if ((anim.inDelayMs ?? 0) > 0) {
        msgRules.push(
          `animation: ${animName} ${anim.inDurationMs}ms ${inEaseCss} ${anim.inDelayMs}ms ${iteration} ${direction} ${fillMode};`
        );
      } else {
        msgRules.push(
          `animation: ${animName} ${anim.inDurationMs}ms ${inEaseCss} ${iteration} ${direction} ${fillMode};`
        );
      }
    }
  } else {
    const entranceToken = compileTrackToken('bubble', 'entrance', bubbleEntranceTrack);
    const bubbleTokens: CompiledAnimationToken[] = [];
    if (entranceToken) {
      if (bubbleEntranceTrack.staggerMs > 0) {
        entranceToken.token.delayCss = `calc(var(--chummy-stagger-index, 0) * ${bubbleEntranceTrack.staggerMs}ms + ${Math.max(0, bubbleEntranceTrack.delayMs)}ms)`;
      }
      bubbleTokens.push(entranceToken.token);
      bubbleContinuousKeyframes.push(...entranceToken.keyframes);
    }
    for (const key of ['idle', 'loop', 'rotate'] as const) {
      const spec = resolvedElements.bubble[key];
      if (!spec.enabled || spec.animation === 'none') continue;
      const token = compileTrackToken('bubble', key, spec);
      if (!token) continue;
      if (spec.chainAfterEntrance && bubbleEntranceTrack.enabled && bubbleEntranceTrack.animation !== 'none') {
        const rate = Math.max(0.1, bubbleEntranceTrack.playbackRate || 1);
        const dur =
          bubbleEntranceTrack.animation === 'vector-placement'
            ? Math.max(
                0,
                Math.round(
                  (bubbleEntranceTrack.vector.durationMs || bubbleEntranceTrack.durationMs || 0) /
                    rate /
                    Math.max(0.1, bubbleEntranceTrack.vector.speed || 1)
                )
              )
            : Math.max(0, Math.round(bubbleEntranceTrack.durationMs / rate));
        const trackDelay = Math.max(
          0,
          spec.animation === 'vector-placement' ? spec.vector.delayMs : spec.delayMs
        );
        token.token.delayCss = `calc(${Math.max(0, bubbleEntranceTrack.delayMs)}ms + ${dur}ms + ${trackDelay}ms)`;
      }
      bubbleTokens.push(token.token);
      bubbleContinuousKeyframes.push(...token.keyframes);
    }
    if (bubbleTokens.length > 0) {
      msgRules.push(`animation: ${bubbleTokens.map(tokenToCss).join(',\n  ')};`);
      if (bubbleTokens.some((token) => token.playState === 'paused')) {
        msgRules.push(`animation-play-state: ${bubbleTokens.map((token) => token.playState).join(', ')};`);
      }
    } else {
      msgRules.push('animation: none;');
    }
    if (bubbleEntranceTrack.enabled) {
      msgRules.push(`transform-origin: ${bubbleEntranceTrack.transformOrigin};`);
    }
  }

  lines.push(`.chummy-message {\n  ${msgRules.join('\n  ')}\n}`);

  if (fillLayerActive) {
    const fillSpeed = Math.max(1, Math.min(60, b.fillAnimationSpeed || 8));
    const fillSize = b.fillAnimated || b.fillMode === 'rainbow' ? '200% 200%' : '100% 100%';
    lines.push(`.chummy-message .chummy-fill-layer {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: ${fillLayerBg};
  background-size: ${fillSize};
  pointer-events: none;
  z-index: 0;${b.fillAnimated || b.fillMode === 'rainbow' ? `\n  animation: chummy-fill-flow ${fillSpeed}s linear infinite;` : ''}
}`);
    if (b.fillAnimated || b.fillMode === 'rainbow') {
      lines.push(`@keyframes chummy-fill-flow {
  0% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}`);
    }
  } else {
    lines.push(`.chummy-message .chummy-fill-layer { display: none; }`);
  }

  if (borderRingActive) {
    const borderSpeed = Math.max(1, Math.min(60, b.borderAnimationSpeed || 6));
    const borderRingBg =
      b.borderMode === 'rainbow'
        ? `linear-gradient(135deg, ${hexToRgba('#f59e0b', b.borderOpacity)}, ${hexToRgba('#ef4444', b.borderOpacity)}, ${hexToRgba('#ec4899', b.borderOpacity)}, ${hexToRgba('#8b5cf6', b.borderOpacity)}, ${hexToRgba('#38bdf8', b.borderOpacity)}, ${hexToRgba('#22c55e', b.borderOpacity)}, ${hexToRgba('#f59e0b', b.borderOpacity)}) border-box`
        : `linear-gradient(135deg, ${borderColor}, ${borderColor2}, ${borderColor3}) border-box`;
    lines.push(`.chummy-message .chummy-border-ring {
  position: absolute;
  inset: -${b.borderWidth}px;
  border-radius: inherit;
  border: ${b.borderWidth}px solid transparent;
  background: ${borderRingBg};
  background-size: 200% 200%;
  -webkit-mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
  z-index: 2;${b.borderAnimated || b.borderMode === 'rainbow' || b.borderMode === 'gradient' ? `\n  animation: chummy-border-flow ${borderSpeed}s linear infinite;` : ''}
}
@keyframes chummy-border-flow {
  0% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}`);
  } else {
    lines.push(`.chummy-message .chummy-border-ring { display: none; }`);
  }

  // Legacy bubble entrance keyframes
  if (useLegacyBubble) {
    const inKf = buildInKeyframeCss(`chummy-in-${anim.inAnimation}`, anim.inAnimation, anim.inDistancePx);
    if (inKf) lines.push(inKf);
  } else {
    lines.push(...bubbleContinuousKeyframes);
  }

  if (useLegacyBubble) {
    if (anim.outAnimation !== 'none') {
      const outEaseCss = resolveEasingCss(anim.outEasing, anim.outCustomBezier);
      const outAnimName = `chummy-out-${anim.outAnimation}`;
      const delayCss = (anim.outDelayMs ?? 0) > 0 ? ` ${anim.outDelayMs}ms` : '';
      lines.push(`.chummy-message.is-exiting {
  overflow: hidden;
  pointer-events: none;
  transform-origin: ${anim.outTransformOrigin ?? 'center'};
  animation: ${outAnimName} ${anim.outDurationMs}ms ${outEaseCss}${delayCss} forwards !important;
}`);
      const outKf = buildOutKeyframeCss(anim.outAnimation, anim.outDistancePx, anim.smoothExitCollapse);
      if (outKf) lines.push(outKf);
    }
  } else if (bubbleExitTrack.enabled && bubbleExitTrack.animation !== 'none') {
    const exitCompiled = compileTrackToken('bubble', 'exit', bubbleExitTrack);
    if (exitCompiled) {
      const exitLines = [
        'overflow: hidden;',
        'pointer-events: none;',
        `transform-origin: ${bubbleExitTrack.transformOrigin};`,
        `animation: ${tokenToCss(exitCompiled.token)} !important;`
      ];
      if (exitCompiled.token.playState === 'paused') {
        exitLines.push('animation-play-state: paused !important;');
      }
      lines.push(`.chummy-message.is-exiting {\n  ${exitLines.join('\n  ')}\n}`);
      lines.push(...exitCompiled.keyframes);
    }
  }

  // Independent element animation tracks (bubble continuous tracks are emitted above)
  const legacyNonBubble = usesLegacyElements;
  for (const element of ANIMATION_ELEMENT_KEYS) {
    if (element === 'bubble') continue;
    const compiled = compileElementSet(element, resolvedElements[element], legacyNonBubble);
    lines.push(...compiled.rules);
    lines.push(...compiled.keyframes);
  }
  // Extra keyframe-only tracks for bubble did not need rules (already in msgRules)
  if (!useLegacyBubble) {
    // Idle/loop/rotate keyframes already included in bubbleContinuousKeyframes.
  }

  // Accent stripe modes
  if (b.accentStripeMode !== 'none') {
    const stripeSpeed = Math.max(1, Math.min(60, b.accentStripeAnimationSpeed || 4));
    const stripeBase = `position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: ${b.accentStripeWidth}px;
  border-radius: ${b.radiusTopLeft}px 0 0 ${b.radiusBottomLeft}px;
  pointer-events: none;
  z-index: 2;`;
    if (b.accentStripeMode === 'custom') {
      lines.push(`.chummy-message .chummy-accent-stripe {\n  ${stripeBase}\n  background: ${b.accentStripeColor};\n}`);
    } else if (b.accentStripeMode === 'platform') {
      lines.push(
        `.chummy-message .chummy-accent-stripe {\n  ${stripeBase}\n  background: var(--chummy-channel-color, #f59e0b);\n}`,
        `.chummy-message[data-platform="youtube"] .chummy-accent-stripe { background: #dc2626; }`,
        `.chummy-message[data-platform="twitch"] .chummy-accent-stripe { background: #7c3aed; }`
      );
    } else if (b.accentStripeMode === 'channel') {
      lines.push(`.chummy-message .chummy-accent-stripe {\n  ${stripeBase}\n  background: var(--chummy-channel-color, #f59e0b);\n}`);
    } else if (b.accentStripeMode === 'gradient') {
      lines.push(`.chummy-message .chummy-accent-stripe {
  ${stripeBase}
  background: linear-gradient(180deg, ${b.accentStripeColor}, ${b.accentStripeColor2 || b.accentStripeColor});
  background-size: 100% 200%;${b.accentStripeAnimated ? `\n  animation: chummy-stripe-flow ${stripeSpeed}s linear infinite;` : ''}
}`);
    } else if (b.accentStripeMode === 'rainbow') {
      lines.push(`.chummy-message .chummy-accent-stripe {
  ${stripeBase}
  background: linear-gradient(180deg, #f59e0b, #ef4444, #ec4899, #8b5cf6, #38bdf8, #22c55e, #f59e0b);
  background-size: 100% 200%;
  animation: chummy-stripe-flow ${stripeSpeed}s linear infinite;
}`);
    }
    if (b.accentStripeAnimated || b.accentStripeMode === 'rainbow') {
      lines.push(`@keyframes chummy-stripe-flow {
  0% { background-position: 0% 0%; }
  50% { background-position: 0% 100%; }
  100% { background-position: 0% 0%; }
}`);
    }
  } else {
    lines.push(`.chummy-message .chummy-accent-stripe { display: none; }`);
  }

  // Event tint layering
  const metaBg = hexToRgba(b.metaBubbleBgColor || b.headerBgColor, b.metaBubbleBgOpacity ?? b.headerBgOpacity);
  const metaBorder = hexToRgba(b.metaBubbleBorderColor || b.borderColor, b.metaBubbleBorderOpacity ?? 0.14);
  const metaPillCss = `background: ${metaBg};
  border: ${Math.max(0, Math.min(8, Math.round(b.metaBubbleBorderWidth)))}px solid ${metaBorder};
  border-radius: ${Math.max(0, Math.min(999, Math.round(b.metaBubbleRadius)))}px;
  padding: ${Math.max(0, Math.min(24, Math.round(b.metaBubblePaddingY)))}px ${Math.max(0, Math.min(32, Math.round(b.metaBubblePaddingX)))}px;
  color: ${safeCssColor(b.metaBubbleTextColor, '#f3f4f6')};
  box-shadow: ${
    b.metaBubbleShadowEnabled
      ? `0 2px ${b.metaBubbleShadowBlur}px rgba(0, 0, 0, ${Math.max(0, Math.min(1, b.metaBubbleShadowOpacity)).toFixed(2)})`
      : 'none'
  };`;

  const highlightEvents = [
    { type: 'superchat', enabled: highlight.applyToSuperchat, color: design.superchatBgColor },
    { type: 'cheer', enabled: highlight.applyToCheer, color: design.cheerBgColor },
    { type: 'membership', enabled: highlight.applyToMembership, color: design.membershipBgColor }
  ] as const;
  const activeHighlightEvents = highlightEvents.filter((entry) => entry.enabled);
  const highlightSelector = activeHighlightEvents
    .map((entry) => `.chummy-message[data-event-type="${entry.type}"]`)
    .join(', ');
  const fxLayerSelector = activeHighlightEvents
    .map(
      (entry) => `.chummy-message[data-event-type="${entry.type}"] .chummy-fx-layer::before`
    )
    .join(',\n');

  const tAlpha = Math.max(0.04, Math.min(0.8, highlight.tintOpacity));
  const accentWidth = Math.max(0, Math.min(12, Math.round(highlight.accentBorderWidth)));
  for (const entry of activeHighlightEvents) {
    const accentColor = safeCssColor(entry.color, '#f59e0b');
    const props: string[] = [];
    if (highlight.tintBubble) {
      const tintLayer = `linear-gradient(${hexToRgba(accentColor, tAlpha)}, ${hexToRgba(accentColor, tAlpha)})`;
      props.push(
        `background-image: ${baseFillLayer === 'none' ? tintLayer : `${tintLayer}, ${baseFillLayer}`};`
      );
    }
    if (accentWidth > 0) {
      props.push(`border-left: ${accentWidth}px solid ${accentColor};`);
    }
    if (props.length > 0) {
      lines.push(`.chummy-message[data-event-type="${entry.type}"] {\n  ${props.join('\n  ')}\n}`);
    }
  }

  const badgeTextColor = safeCssColor(highlight.badgeTextColor, '#ffffff');
  if (highlight.badgeStyle === 'outline') {
    lines.push(`.chummy-highlight-amount {
  background: transparent;
  border: 1.5px solid var(--chummy-highlight-color, #d97706);
  color: ${badgeTextColor};
}`);
  } else if (highlight.badgeStyle === 'glow') {
    lines.push(`.chummy-highlight-amount {
  color: ${badgeTextColor};
  box-shadow: 0 0 12px var(--chummy-highlight-color, #d97706);
}`);
  } else {
    lines.push(`.chummy-highlight-amount {
  color: ${badgeTextColor};
}`);
  }

  // FX layer + highlight effects with explicit longhand animations
  const hlDur = Math.max(300, Math.min(4000, Math.round(highlight.durationMs)));
  const hlDelay = Math.max(0, Math.min(5000, Math.round(highlight.delayMs)));
  const hlRepeat: '1' | '2' | '3' | 'infinite' =
    highlight.repeatCount === 'infinite' || highlight.repeatCount === '2' || highlight.repeatCount === '3'
      ? highlight.repeatCount
      : '1';
  const hlAlpha = Math.max(0.1, Math.min(0.95, highlight.intensity * 0.6));
  const shimmerColor = safeCssColor(highlight.shimmerColor, '#ffffff');
  const shimmerAngle = Math.max(-45, Math.min(45, Math.round(highlight.shimmerAngle)));
  const glowColor = safeCssColor(highlight.glowColor, '#f59e0b');
  const glowSpread = Math.round(14 + highlight.intensity * 18);

  lines.push(`.chummy-fx-layer {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}
.chummy-message > :not(.chummy-fx-layer):not(.chummy-fill-layer):not(.chummy-bubble-art):not(.chummy-accent-stripe):not(.chummy-border-ring):not(.chummy-vector):not(.chummy-meta) {
  position: relative;
  z-index: 1;
}
.chummy-bubble-art {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}`);

  const staggerExpression =
    anim.inAnimation !== 'none' && anim.staggerMs > 0
      ? `var(--chummy-stagger-index, 0) * ${anim.staggerMs}ms`
      : '0ms';
  const enterDelay = staggerExpression === '0ms' ? '0ms' : `calc(${staggerExpression})`;
  const effectDelay = `calc(${staggerExpression} + ${anim.inAnimation !== 'none' ? anim.inDurationMs : 0}ms + ${hlDelay}ms)`;
  const entranceAnimation =
    anim.inAnimation !== 'none'
      ? `chummy-in-${anim.inAnimation} ${anim.inDurationMs}ms ${inEaseCss} both`
      : '';

  if (highlight.effect === 'shimmer-sweep' && highlightSelector) {
    lines.push(`${fxLayerSelector} {
  content: "";
  position: absolute;
  top: -20%;
  bottom: -20%;
  left: 0;
  width: 48%;
  background: linear-gradient(${90 + shimmerAngle}deg, transparent 0%, ${hexToRgba(shimmerColor, hlAlpha)} 50%, transparent 100%);
  transform: translateX(-140%) skewX(${shimmerAngle}deg);
  animation-name: chummy-fx-shimmer;
  animation-duration: ${hlDur}ms;
  animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
  animation-delay: ${effectDelay};
  animation-iteration-count: ${hlRepeat};
  animation-fill-mode: forwards;
  animation-direction: normal;
  will-change: transform, opacity;
}
@keyframes chummy-fx-shimmer {
  0% { transform: translateX(-140%) skewX(${shimmerAngle}deg); opacity: 0; }
  12% { opacity: 1; }
  88% { opacity: 1; }
  100% { transform: translateX(320%) skewX(${shimmerAngle}deg); opacity: 0; }
}`);
  } else if (highlight.effect === 'double-pop' && highlightSelector) {
    const popDuration = Math.min(1000, hlDur);
    const animations = entranceAnimation
      ? `${entranceAnimation}, chummy-highlight-double-pop ${popDuration}ms cubic-bezier(0.34, 1.56, 0.64, 1) ${hlRepeat} forwards`
      : `chummy-highlight-double-pop ${popDuration}ms cubic-bezier(0.34, 1.56, 0.64, 1) ${hlRepeat} forwards`;
    const delays = entranceAnimation ? `${enterDelay}, ${effectDelay}` : effectDelay;
    lines.push(`${highlightSelector} {
  animation: ${animations};
  animation-delay: ${delays};
}
@keyframes chummy-highlight-double-pop {
  0% { transform: scale(0.94); }
  42% { transform: scale(1.05); }
  70% { transform: scale(0.985); }
  100% { transform: scale(1); }
}`);
  } else if (highlight.effect === 'glow-flash' && highlightSelector) {
    const animations = entranceAnimation
      ? `${entranceAnimation}, chummy-highlight-glow ${hlDur}ms ease-out ${hlRepeat} forwards`
      : `chummy-highlight-glow ${hlDur}ms ease-out ${hlRepeat} forwards`;
    const delays = entranceAnimation ? `${enterDelay}, ${effectDelay}` : effectDelay;
    lines.push(`${highlightSelector} {
  animation: ${animations};
  animation-delay: ${delays};
}
@keyframes chummy-highlight-glow {
  0% { box-shadow: 0 0 0 0 ${hexToRgba(glowColor, 0)}; }
  45% { box-shadow: 0 0 ${glowSpread}px 4px ${hexToRgba(glowColor, 0.85)}; }
  100% { box-shadow: ${shadowCss}; }
}`);
  } else if (highlight.effect === 'border-pulse' && highlightSelector) {
    const animations = entranceAnimation
      ? `${entranceAnimation}, chummy-highlight-border-pulse ${hlDur}ms ease-in-out ${hlRepeat} forwards`
      : `chummy-highlight-border-pulse ${hlDur}ms ease-in-out ${hlRepeat} forwards`;
    const delays = entranceAnimation ? `${enterDelay}, ${effectDelay}` : effectDelay;
    lines.push(`${highlightSelector} {
  animation: ${animations};
  animation-delay: ${delays};
}
@keyframes chummy-highlight-border-pulse {
  0%, 100% { box-shadow: ${shadowCss}; }
  50% { box-shadow: inset 0 0 0 2px ${glowColor}, 0 0 14px ${hexToRgba(glowColor, hlAlpha)}; }
}`);
  } else if (highlight.effect === 'rainbow-edge' && highlightSelector) {
    lines.push(`${fxLayerSelector} {
  content: "";
  position: absolute;
  inset: 0;
  padding: 2px;
  border-radius: inherit;
  background: linear-gradient(90deg, ${glowColor}, #ef4444, #a855f7, #38bdf8, ${shimmerColor});
  background-size: 200% 100%;
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  opacity: ${Math.max(0.3, highlight.intensity).toFixed(2)};
  animation-name: chummy-fx-rainbow;
  animation-duration: ${hlDur}ms;
  animation-timing-function: linear;
  animation-delay: ${effectDelay};
  animation-iteration-count: ${hlRepeat};
  animation-fill-mode: forwards;
  will-change: background-position;
}
@keyframes chummy-fx-rainbow {
  0% { background-position: 0% 50%; }
  100% { background-position: 200% 50%; }
}`);
  }

  // Username / author pill styling
  const metaGap = Math.max(0, Math.min(24, Math.round(b.metaGap)));
  const metaOffsetX = Math.max(-40, Math.min(40, Math.round(Number.isFinite(b.metaBubbleOffsetX) ? b.metaBubbleOffsetX : 0)));
  const metaOffsetY = Math.max(-40, Math.min(40, Math.round(Number.isFinite(b.metaBubbleOffsetY) ? b.metaBubbleOffsetY : 0)));
  const metaRotation = Math.max(-180, Math.min(180, Math.round(Number.isFinite(b.metaBubbleRotation) ? b.metaBubbleRotation : 0)));
  const metaRotationOrigin =
    b.metaBubbleRotationOrigin === 'left'
      ? 'left center'
      : b.metaBubbleRotationOrigin === 'right'
        ? 'right center'
        : 'center center';
  const metaRotationCss =
    metaRotation !== 0
      ? `transform: rotate(${metaRotation}deg);\n  transform-origin: ${metaRotationOrigin};`
      : '';
  lines.push(`.chummy-meta {
  position: relative;
  z-index: 1;
  gap: ${metaGap}px;
}`);
  if (b.layoutMode === 'split-pill') {
    const metaTl = b.metaBubbleRadiusTopLeft ?? b.metaBubbleRadius;
    const metaTr = b.metaBubbleRadiusTopRight ?? b.metaBubbleRadius;
    const metaBr = b.metaBubbleRadiusBottomRight ?? b.metaBubbleRadius;
    const metaBl = b.metaBubbleRadiusBottomLeft ?? b.metaBubbleRadius;
    const pillCss = `background: ${metaBg};
  border: ${Math.max(0, Math.min(8, Math.round(b.metaBubbleBorderWidth)))}px solid ${metaBorder};
  border-radius: ${metaTl}px ${metaTr}px ${metaBr}px ${metaBl}px;
  padding: ${Math.max(0, Math.min(24, Math.round(b.metaBubblePaddingY)))}px ${Math.max(0, Math.min(32, Math.round(b.metaBubblePaddingX)))}px;
  color: ${safeCssColor(b.metaBubbleTextColor, '#f3f4f6')};
  box-shadow: ${b.metaBubbleShadowEnabled ? `0 2px ${b.metaBubbleShadowBlur}px rgba(0, 0, 0, ${Math.max(0, Math.min(1, b.metaBubbleShadowOpacity)).toFixed(2)})` : 'none'};`;
    const behindLayer = b.metaBubbleLayer === 'behind';
    lines.push(`.chummy-meta {
  ${behindLayer ? `position: relative;\n  z-index: 0;\n  margin-bottom: -8px;` : `position: absolute;\n  top: ${-13 + metaOffsetY}px;\n  left: ${12 + metaOffsetX}px;`}
  z-index: ${behindLayer ? 0 : 1};
  width: max-content;
  max-width: calc(100vw - 44px);
  flex-wrap: nowrap;
  white-space: nowrap;
  ${metaRotationCss}
  ${pillCss}
  margin-right: 0;
}
.chummy-meta .chummy-author {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}`);
  } else {
    lines.push(`.chummy-meta {
  display: inline-flex;
  margin-right: 0;
}`);
    if (b.metaBubbleEnabled) {
      lines.push(`.chummy-meta {
  ${metaRotationCss}
  ${metaPillCss}
}`);
    }
  }

  if (b.layoutMode === 'split-pill' || b.metaBubbleEnabled) {
    lines.push(`.chummy-meta .chummy-timestamp {
  color: ${safeCssColor(b.metaBubbleTextColor, '#f3f4f6')};
  opacity: 0.8;
}
.chummy-meta .chummy-channel-tag {
  color: ${safeCssColor(b.metaBubbleTextColor, '#f3f4f6')};
}`);
  }

  lines.push(`.chummy-meta-art {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}
.chummy-meta > :not(.chummy-meta-art) {
  position: relative;
  z-index: 1;
}`);

  const bubbleSvgCss = buildSvgArtCss('.chummy-bubble-art', {
    enabled: b.customSvgEnabled,
    svg: b.customSvg,
    tint: b.customSvgTint,
    opacity: b.customSvgOpacity,
    mode: b.customSvgMode,
    fit: b.customSvgFit,
    scale: b.customSvgScale,
    rotation: b.customSvgRotation,
    offsetX: b.customSvgOffsetX,
    offsetY: b.customSvgOffsetY
  });
  if (bubbleSvgCss) lines.push(bubbleSvgCss);

  const metaSvgCss = buildSvgArtCss('.chummy-meta-art', {
    enabled: b.metaSvgEnabled,
    svg: b.metaSvg,
    tint: b.metaSvgTint,
    opacity: b.metaSvgOpacity,
    mode: b.metaSvgMode,
    fit: b.metaSvgFit,
    scale: b.metaSvgScale,
    rotation: b.metaSvgRotation,
    offsetX: 0,
    offsetY: 0
  });
  if (metaSvgCss) lines.push(metaSvgCss);

  lines.push(`.chummy-text {
  display: inline-block;
  color: ${t.textColor};
}
.chummy-emote {
  height: ${t.emoteScale}em;
}
.chummy-author {
  font-weight: ${t.authorBold ? 700 : 500};
  font-size: ${authorScale}em;
  font-style: ${t.authorItalic ? 'italic' : 'normal'};
  text-decoration: ${t.authorUnderline ? 'underline' : 'none'};${t.authorColorMode === 'custom' ? `\n  color: ${t.authorCustomColor} !important;` : ''}
}
.chummy-badges {
  gap: ${badgeGap}px;
}
.chummy-badge {
  font-size: ${(10 * badgeScale).toFixed(1)}px;
  padding: ${(1 * badgeScale).toFixed(1)}px ${(4 * badgeScale).toFixed(1)}px;
  border-radius: ${badgeRadius};
  background: ${badgeBg};
  color: ${userBadgeTextColor};
}
.chummy-badge-img {
  width: ${(15 * badgeScale).toFixed(1)}px;
  height: ${(15 * badgeScale).toFixed(1)}px;
  border-radius: ${badgeImgRadius};
}
.chummy-role-tag {
  border-radius: ${badgeRadius};
}
.chummy-platform-badge {
  font-size: ${(10 * platformBadgeScale).toFixed(1)}px;
  color: ${platformBadgeTextColor};
}
.chummy-platform-badge .chummy-platform-logo {
  width: ${(13 * platformBadgeScale).toFixed(1)}px;
  height: ${(13 * platformBadgeScale).toFixed(1)}px;
}
.chummy-platform-badge[data-style="custom"] img {
  width: ${(15 * platformBadgeScale).toFixed(1)}px;
  height: ${(15 * platformBadgeScale).toFixed(1)}px;
}
.chummy-channel-tag,
.chummy-meta .chummy-channel-tag {
  color: ${channelTagColor};
  background: ${channelTagBg};
}
.chummy-timestamp,
.chummy-meta .chummy-timestamp {
  color: ${timestampColor};
  font-size: ${timestampSize}px;
}`);

  const roleKeys: ChatterRoleKey[] = ['viewer', 'subscriber', 'vip', 'moderator', 'broadcaster'];
  for (const rKey of roleKeys) {
    lines.push(...compileRoleRuleCss(rKey, roles[rKey], t.fontSize));
  }
  const activeUserRules = userRules.filter((rule) => rule.enabled !== false);
  const userVisibleDisplay = b.layoutMode === 'inline' ? 'block' : 'flex';
  for (const rule of activeUserRules) {
    lines.push(
      ...compileStyleRuleCss(getCustomUserSelector(rule), rule, t.fontSize, {
        important: true,
        visibleDisplay: userVisibleDisplay
      })
    );
  }
  const anyNameRainbow =
    roleKeys.some((k) => roles[k]?.nameRainbow) ||
    activeUserRules.some((rule) => rule.overrideNameColor && rule.nameRainbow);
  if (anyNameRainbow) {
    lines.push(`@keyframes chummy-text-rainbow {
  0% { background-position: 0% 50%; }
  100% { background-position: 200% 50%; }
}`);
  }
  const anyRoleBorderAnimation =
    roleKeys.some(
      (k) =>
        roles[k]?.overrideBorder &&
        (roles[k].borderAnimated || roles[k].borderMode === 'rainbow' || roles[k].borderMode === 'gradient')
    ) ||
    activeUserRules.some(
      (rule) =>
        rule.overrideBorder &&
        (rule.borderAnimated || rule.borderMode === 'rainbow' || rule.borderMode === 'gradient')
    );
  if (!borderRingActive && anyRoleBorderAnimation) {
    lines.push(`@keyframes chummy-border-flow {
  0% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}`);
  }

  // Speech bubble tail
  if (b.tailPosition !== 'none' && b.bgOpacity > 0) {
    const size = Math.max(6, Math.min(24, b.tailSize));
    const tailFill = b.fillMode === 'gradient' ? bgSolid : backgroundCss;
    let posCss = '';
    if (b.tailPosition === 'left-top') {
      posCss = `left: -${size}px; top: 12px; clip-path: polygon(100% 0, 0 50%, 100% 100%);`;
    } else if (b.tailPosition === 'left-bottom') {
      posCss = `left: -${size}px; bottom: 12px; clip-path: polygon(100% 0, 0 100%, 100% 100%);`;
    } else if (b.tailPosition === 'right-bottom') {
      posCss = `right: -${size}px; bottom: 12px; clip-path: polygon(0 0, 100% 100%, 0 100%);`;
    } else if (b.tailPosition === 'top-left') {
      posCss = `top: -${size}px; left: 18px; clip-path: polygon(0 100%, 50% 0, 100% 100%);`;
    }
    lines.push(`.chummy-message::before {
  content: "";
  position: absolute;
  width: ${size}px;
  height: ${size}px;
  background: ${tailFill};
  pointer-events: none;
  ${posCss}
}`);
  }

  // Multi-vector ornaments (span elements)
  let emittedColorLoopKeyframes = false;
  if (design.vectors.length > 0) {
    design.vectors.forEach((item, index) => {
      if (!item || !item.enabled) return;
      const presetSvg = VECTOR_PRESETS.find((p) => p.id === item.presetId)?.svg ?? '';
      const rawSvg = item.presetId === 'custom' ? item.customSvg : presetSvg;
      const dataUri = svgToCssDataUri(rawSvg, item.color);
      if (!dataUri) return;

      const safeId = (item.id || `ornament-${index + 1}`).replace(/[^a-zA-Z0-9_-]/g, '');
      let selector = `.chummy-message .chummy-vector[data-vector-id="${safeId}"]`;
      if (item.target === 'overlay') {
        selector = `.chummy-overlay-ornaments .chummy-vector[data-vector-id="${safeId}"]`;
      } else if (item.condition === 'youtube') {
        selector = `.chummy-message[data-platform="youtube"] .chummy-vector[data-vector-id="${safeId}"]`;
      } else if (item.condition === 'twitch') {
        selector = `.chummy-message[data-platform="twitch"] .chummy-vector[data-vector-id="${safeId}"]`;
      } else if (item.condition === 'highlight') {
        selector =
          `.chummy-message[data-event-type="superchat"] .chummy-vector[data-vector-id="${safeId}"], .chummy-message[data-event-type="cheer"] .chummy-vector[data-vector-id="${safeId}"], .chummy-message[data-event-type="membership"] .chummy-vector[data-vector-id="${safeId}"]`;
      }

      const { pos, baseTranslateY } = getAnchorCss(item.anchor, item.offsetX, item.offsetY);
      const { animationRule, keyframes } = compileVectorAnimations(item, baseTranslateY, safeId);
      if (item.colorLoopEnabled) emittedColorLoopKeyframes = true;

      lines.push(`${selector} {
  position: absolute;
  width: ${item.size}px;
  height: ${item.size}px;
  background-image: ${dataUri};
  background-repeat: no-repeat;
  background-size: contain;
  background-position: center;
  opacity: ${Math.max(0, Math.min(1, item.opacity)).toFixed(2)};
  pointer-events: none;
  z-index: 2;
  ${pos}
  transform: translateY(${baseTranslateY}) rotate(${item.rotation}deg);${animationRule ? `\n  ${animationRule}` : ''}
}`);
      lines.push(...keyframes);
    });
  } else if (v.enabled) {
    const presetSvg = VECTOR_PRESETS.find((p) => p.id === v.presetId)?.svg ?? '';
    const rawSvg = v.presetId === 'custom' ? v.customSvg : presetSvg;
    const dataUri = svgToCssDataUri(rawSvg, v.color);
    if (dataUri) {
      let targetSelector = '.chummy-message::after';
      if (v.target === 'overlay') {
        targetSelector = '.chummy-overlay::before';
      } else if (v.condition === 'youtube') {
        targetSelector = '.chummy-message[data-platform="youtube"]::after';
      } else if (v.condition === 'twitch') {
        targetSelector = '.chummy-message[data-platform="twitch"]::after';
      } else if (v.condition === 'highlight') {
        targetSelector =
          '.chummy-message[data-event-type="superchat"]::after, .chummy-message[data-event-type="cheer"]::after, .chummy-message[data-event-type="membership"]::after';
      }

      const anchor = getAnchorCss(v.anchor, v.offsetX, v.offsetY);
      const transformCss =
        v.anchor === 'center-left' || v.anchor === 'center-right'
          ? `${anchor.anchorText} rotate(${v.rotation}deg);`
          : `${anchor.pos}\n  transform: translateY(${anchor.baseTranslateY}) rotate(${v.rotation}deg);`;
      const { animationRule, keyframes } = compileVectorAnimations(v, anchor.baseTranslateY, 'legacy');
      if (v.colorLoopEnabled) emittedColorLoopKeyframes = true;

      lines.push(`${targetSelector} {
  content: "";
  position: absolute;
  width: ${v.size}px;
  height: ${v.size}px;
  background-image: ${dataUri};
  background-repeat: no-repeat;
  background-size: contain;
  background-position: center;
  opacity: ${Math.max(0, Math.min(1, v.opacity)).toFixed(2)};
  pointer-events: none;
  z-index: 2;
  ${transformCss}${animationRule ? `\n  ${animationRule}` : ''}
}`);
      lines.push(...keyframes);
    }
  }

  if (emittedColorLoopKeyframes) {
    lines.push(`@keyframes chummy-vector-hue {
  from { filter: hue-rotate(0deg); }
  to { filter: hue-rotate(360deg); }
}`);
  }

  return lines.join('\n\n');
}

// ---------------------------------------------------------------------------
// Legacy vector ornament animations
// ---------------------------------------------------------------------------

function compileVectorAnimations(
  v: VectorLayerConfig,
  baseTranslateY: string,
  idSuffix = 'legacy'
): {
  animationRule: string;
  keyframes: string[];
} {
  const animParts: string[] = [];
  const keyframes: string[] = [];
  const amp = Math.max(0.4, Math.min(2.5, Number(v.loopAmplitude) || 1));
  const rot = Number(v.rotation) || 0;
  const baseTransform = `translateY(${baseTranslateY}) rotate(${rot}deg)`;
  const inName = `chummy-vec-in-${idSuffix}`;
  const loopName = `chummy-vec-loop-${idSuffix}`;

  if (v.inAnimation && v.inAnimation !== 'none') {
    const dur = Math.max(80, Math.min(2000, v.inDurationMs || 280));
    const del = Math.max(0, Math.min(1000, v.inDelayMs || 0));
    animParts.push(`${inName} ${dur}ms cubic-bezier(0.34, 1.56, 0.64, 1) ${del}ms both`);
    if (v.inAnimation === 'fade') {
      keyframes.push(
        `@keyframes ${inName} { from { opacity: 0; } to { opacity: ${v.opacity.toFixed(2)}; } }`
      );
    } else if (v.inAnimation === 'pop') {
      keyframes.push(
        `@keyframes ${inName} { from { opacity: 0; transform: ${baseTransform} scale(0.3); } to { opacity: ${v.opacity.toFixed(2)}; transform: ${baseTransform} scale(1); } }`
      );
    } else if (v.inAnimation === 'scale-bounce') {
      keyframes.push(
        `@keyframes ${inName} { 0% { opacity: 0; transform: ${baseTransform} scale(0.2); } 65% { opacity: ${v.opacity.toFixed(2)}; transform: ${baseTransform} scale(1.22); } 100% { opacity: ${v.opacity.toFixed(2)}; transform: ${baseTransform} scale(1); } }`
      );
    } else if (v.inAnimation === 'slide-drop') {
      keyframes.push(
        `@keyframes ${inName} { from { opacity: 0; transform: translateY(calc(${baseTranslateY} - 14px)) rotate(${rot}deg); } to { opacity: ${v.opacity.toFixed(2)}; transform: ${baseTransform}; } }`
      );
    } else if (v.inAnimation === 'spin-in') {
      keyframes.push(
        `@keyframes ${inName} { from { opacity: 0; transform: translateY(${baseTranslateY}) rotate(${rot - 180}deg) scale(0.4); } to { opacity: ${v.opacity.toFixed(2)}; transform: ${baseTransform} scale(1); } }`
      );
    }
  }

  if (v.loopAnimation && v.loopAnimation !== 'none') {
    const lDur = Math.max(300, Math.min(15000, v.loopDurationMs || 2400));
    const lEase =
      v.loopEasing === 'linear'
        ? 'linear'
        : v.loopEasing === 'spring'
          ? 'cubic-bezier(0.34, 1.56, 0.64, 1)'
          : v.loopEasing === 'smooth'
            ? 'cubic-bezier(0.45, 0, 0.55, 1)'
            : 'ease-in-out';
    const delayAfterIn = v.inAnimation !== 'none' ? (v.inDurationMs || 280) + (v.inDelayMs || 0) : 0;
    animParts.push(`${loopName} ${lDur}ms ${lEase} ${delayAfterIn}ms infinite`);

    const pxFloat = Math.round(5 * amp);
    const degSway = Math.round(10 * amp);
    const scaleBoost = (1 + 0.16 * amp).toFixed(2);
    const minOpacity = Math.max(0.2, v.opacity * (1 - 0.35 * amp)).toFixed(2);

    switch (v.loopAnimation) {
      case 'idle-float':
        keyframes.push(
          `@keyframes ${loopName} { 0%, 100% { transform: ${baseTransform}; } 50% { transform: translateY(calc(${baseTranslateY} - ${pxFloat}px)) rotate(${rot}deg); } }`
        );
        break;
      case 'idle-breathe':
        keyframes.push(
          `@keyframes ${loopName} { 0%, 100% { opacity: ${v.opacity.toFixed(2)}; transform: ${baseTransform} scale(1); } 50% { opacity: ${minOpacity}; transform: ${baseTransform} scale(${(1 + 0.08 * amp).toFixed(2)}); } }`
        );
        break;
      case 'idle-sway':
        keyframes.push(
          `@keyframes ${loopName} { 0%, 100% { transform: translateY(${baseTranslateY}) rotate(${rot - degSway}deg); } 50% { transform: translateY(${baseTranslateY}) rotate(${rot + degSway}deg); } }`
        );
        break;
      case 'loop-pulse':
        keyframes.push(
          `@keyframes ${loopName} { 0%, 100% { transform: ${baseTransform} scale(1); } 45% { transform: ${baseTransform} scale(${scaleBoost}); } 70% { transform: ${baseTransform} scale(0.95); } }`
        );
        break;
      case 'loop-bounce':
        keyframes.push(
          `@keyframes ${loopName} { 0%, 100% { transform: ${baseTransform}; } 40% { transform: translateY(calc(${baseTranslateY} - ${pxFloat * 2}px)) rotate(${rot}deg) scale(1.06); } 75% { transform: translateY(${baseTranslateY}) rotate(${rot}deg) scale(0.94); } }`
        );
        break;
      case 'loop-wiggle':
        keyframes.push(
          `@keyframes ${loopName} { 0%, 100% { transform: ${baseTransform}; } 20% { transform: translateY(${baseTranslateY}) rotate(${rot + degSway * 1.4}deg); } 40% { transform: translateY(${baseTranslateY}) rotate(${rot - degSway * 1.4}deg); } 60% { transform: translateY(${baseTranslateY}) rotate(${rot + degSway}deg); } 80% { transform: translateY(${baseTranslateY}) rotate(${rot - degSway}deg); } }`
        );
        break;
      case 'rotate-cw':
        keyframes.push(
          `@keyframes ${loopName} { from { transform: translateY(${baseTranslateY}) rotate(${rot}deg); } to { transform: translateY(${baseTranslateY}) rotate(${rot + 360}deg); } }`
        );
        break;
      case 'rotate-ccw':
        keyframes.push(
          `@keyframes ${loopName} { from { transform: translateY(${baseTranslateY}) rotate(${rot}deg); } to { transform: translateY(${baseTranslateY}) rotate(${rot - 360}deg); } }`
        );
        break;
      case 'rotate-pendulum':
        keyframes.push(
          `@keyframes ${loopName} { 0%, 100% { transform: translateY(${baseTranslateY}) rotate(${rot - degSway * 2.2}deg); } 50% { transform: translateY(${baseTranslateY}) rotate(${rot + degSway * 2.2}deg); } }`
        );
        break;
    }
  }

  if (v.colorLoopEnabled) {
    const hueSec = Math.max(1, Math.min(60, Number(v.colorLoopSpeed) || 6));
    animParts.push(`chummy-vector-hue ${hueSec}s linear infinite`);
  }

  return {
    animationRule: animParts.length > 0 ? `animation: ${animParts.join(', ')};` : '',
    keyframes
  };
}
