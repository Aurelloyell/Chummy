import React from 'react';
import {
  AnimationDesignConfig,
  AnimationEasingId,
  HighlightAnimationEffect,
  HighlightDesignConfig,
  OutAnimationType,
  OverlayAnimationType,
  OverlayDesignConfig,
  OverlaySettings
} from '../../../shared/types';

interface AnimationDesignerPanelProps {
  overlay: OverlaySettings;
  onUpdateOverlay: (patch: Partial<OverlaySettings>) => void;
  onUpdateAnim: (patch: Partial<AnimationDesignConfig>) => void;
  onUpdateHighlight: (patch: Partial<HighlightDesignConfig>) => void;
  onUpdateDesign: (patch: Partial<OverlayDesignConfig>) => void;
  onReplayIn: () => void;
  onTriggerExit: () => void;
}

const IN_ANIMATIONS: Array<{ id: OverlayAnimationType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'fade', label: 'Fade In' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'slide-down', label: 'Slide Down' },
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'pop', label: 'Pop Scale' },
  { id: 'bounce', label: 'Spring Bounce' },
  { id: 'flip-x', label: '3D Flip' },
  { id: 'zoom-blur', label: 'Zoom Blur' }
];

const OUT_ANIMATIONS: Array<{ id: OutAnimationType; label: string }> = [
  { id: 'none', label: 'Instant Remove' },
  { id: 'fade', label: 'Fade Out' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'slide-down', label: 'Slide Down' },
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'shrink', label: 'Shrink Scale' },
  { id: 'blur-out', label: 'Blur Dissolve' },
  { id: 'flip-out', label: '3D Flip Out' }
];

const EASING_OPTIONS: Array<{ id: AnimationEasingId; label: string }> = [
  { id: 'smooth', label: 'Smooth Out' },
  { id: 'spring', label: 'Spring Overshoot' },
  { id: 'snappy', label: 'Snappy Fast' },
  { id: 'ease-in-out', label: 'Ease In-Out' },
  { id: 'linear', label: 'Linear' }
];

export const AnimationDesignerPanel: React.FC<AnimationDesignerPanelProps> = ({
  overlay,
  onUpdateOverlay,
  onUpdateAnim,
  onUpdateHighlight,
  onUpdateDesign,
  onReplayIn,
  onTriggerExit
}) => {
  const { design } = overlay;
  const { anim, highlight } = design;

  return (
    <div className="studio-section-stack">
      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <h3>Entrance (In) Animation</h3>
          <button type="button" className="btn" onClick={onReplayIn}>
            Replay In
          </button>
        </div>

        <div className="anim-chip-grid">
          {IN_ANIMATIONS.map((item) => {
            const active = anim.inAnimation === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`switch-btn ${active ? 'is-selected-btn' : ''}`}
                aria-pressed={active}
                onClick={() => onUpdateAnim({ inAnimation: item.id })}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="option-grid">
          <label className="range-row">
            <span>In duration: {anim.inDurationMs}ms</span>
            <input
              type="range"
              min={80}
              max={1200}
              step={20}
              value={anim.inDurationMs}
              onChange={(e) => onUpdateAnim({ inDurationMs: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Slide distance: {anim.inDistancePx}px</span>
            <input
              type="range"
              min={4}
              max={64}
              value={anim.inDistancePx}
              onChange={(e) => onUpdateAnim({ inDistancePx: Number(e.target.value) })}
            />
          </label>
          <label>
            <span className="setting-desc">In easing curve</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={anim.inEasing}
              onChange={(e) =>
                onUpdateAnim({ inEasing: e.target.value as AnimationEasingId })
              }
            >
              {EASING_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="range-row">
            <span>Burst stagger delay: {anim.staggerMs}ms</span>
            <input
              type="range"
              min={0}
              max={150}
              step={10}
              value={anim.staggerMs}
              onChange={(e) => onUpdateAnim({ staggerMs: Number(e.target.value) })}
            />
          </label>
        </div>
      </div>

      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <h3>Exit (Out) Animation &amp; Timer</h3>
          <button type="button" className="btn" onClick={onTriggerExit}>
            Test Out
          </button>
        </div>
        <p className="setting-desc" style={{ margin: 0 }}>
          Auto-hide messages after a set number of seconds with a custom exit motion. Set to 0 to keep messages on screen.
        </p>

        <div className="option-grid">
          <label className="range-row">
            <span>
              Auto-exit timer: {overlay.fadeSeconds === 0 ? 'Off (Stay)' : `${overlay.fadeSeconds}s`}
            </span>
            <input
              type="range"
              min={0}
              max={120}
              value={Math.min(120, overlay.fadeSeconds)}
              onChange={(e) => onUpdateOverlay({ fadeSeconds: Number(e.target.value) })}
            />
          </label>
          <label>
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
        </div>

        <div className="anim-chip-grid">
          {OUT_ANIMATIONS.map((item) => {
            const active = anim.outAnimation === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`switch-btn ${active ? 'is-selected-btn' : ''}`}
                aria-pressed={active}
                onClick={() => onUpdateAnim({ outAnimation: item.id })}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="option-grid">
          <label className="range-row">
            <span>Out duration: {anim.outDurationMs}ms</span>
            <input
              type="range"
              min={100}
              max={1500}
              step={20}
              value={anim.outDurationMs}
              onChange={(e) => onUpdateAnim({ outDurationMs: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Out slide distance: {anim.outDistancePx}px</span>
            <input
              type="range"
              min={4}
              max={64}
              value={anim.outDistancePx}
              onChange={(e) => onUpdateAnim({ outDistancePx: Number(e.target.value) })}
            />
          </label>
          <label>
            <span className="setting-desc">Out easing curve</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={anim.outEasing}
              onChange={(e) =>
                onUpdateAnim({ outEasing: e.target.value as AnimationEasingId })
              }
            >
              {EASING_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={anim.smoothExitCollapse}
              onChange={(e) =>
                onUpdateAnim({ smoothExitCollapse: e.target.checked })
              }
            />
            <span>Collapse row height smoothly on exit</span>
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
            <input
              type="range"
              min={400}
              max={2500}
              step={50}
              value={highlight.durationMs}
              onChange={(e) => onUpdateHighlight({ durationMs: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Intensity: {Math.round(highlight.intensity * 100)}%</span>
            <input
              type="range"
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
            <input
              type="range"
              min={0}
              max={3000}
              step={50}
              value={highlight.delayMs}
              onChange={(e) => onUpdateHighlight({ delayMs: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Event accent border: {highlight.accentBorderWidth}px</span>
            <input
              type="range"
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
              <input
                type="range"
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
            <input
              type="range"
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
