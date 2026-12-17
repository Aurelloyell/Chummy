import React from 'react';
import { DesignRangeInput } from './DesignRangeInput';
import { VECTOR_PRESETS } from '../../../shared/overlayPresets';
import { sanitizeSvgMarkup } from '../../../shared/svgSanitizer';
import {
  VectorAnchor,
  VectorCondition,
  VectorLayerConfig,
  VectorTarget
} from '../../../shared/types';

interface VectorDesignerPanelProps {
  vectors: VectorLayerConfig[];
  activeId: string;
  onChange: (id: string, patch: Partial<VectorLayerConfig>) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onSelect: (id: string) => void;
}

const ANCHORS: Array<{ id: VectorAnchor; label: string }> = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'center-left', label: 'Center Left' },
  { id: 'center-right', label: 'Center Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-right', label: 'Bottom Right' }
];

function presetLabel(presetId: string): string {
  if (presetId === 'custom') return 'Custom SVG';
  return VECTOR_PRESETS.find((preset) => preset.id === presetId)?.label ?? 'Ornament';
}

export const VectorDesignerPanel: React.FC<VectorDesignerPanelProps> = ({
  vectors,
  activeId,
  onChange,
  onAdd,
  onRemove,
  onMove,
  onSelect
}) => {
  const active = vectors.find((vector) => vector.id === activeId) ?? vectors[0];
  const activeIndex = active ? vectors.findIndex((vector) => vector.id === active.id) : -1;
  const customPreviewValid =
    !active || active.presetId !== 'custom' || Boolean(sanitizeSvgMarkup(active.customSvg));

  async function handleSvgUpload(e: React.ChangeEvent<HTMLInputElement>) {
    if (!active) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const cleaned = sanitizeSvgMarkup(text);
    onChange(active.id, {
      enabled: true,
      presetId: 'custom',
      customSvg: cleaned || text
    });
    e.target.value = '';
  }

  return (
    <div className="studio-section-stack">
      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <div>
            <h3>Custom Vector Ornaments</h3>
            <span className="setting-desc">
              Stack up to 8 SVG ornaments, each with its own anchor, target, tint, and color loop.
            </span>
          </div>
          <button type="button" className="btn" onClick={onAdd} disabled={vectors.length >= 8}>
            + Add ornament
          </button>
        </div>

        <div className="vector-list" role="list">
          {vectors.map((vector, index) => {
            const selected = active && vector.id === active.id;
            return (
              <div
                key={vector.id}
                role="listitem"
                className={`vector-list-item ${selected ? 'is-active' : ''}`}
              >
                <button
                  type="button"
                  className="vector-list-select"
                  onClick={() => onSelect(vector.id)}
                  aria-pressed={selected}
                >
                  <span
                    className={`vector-list-dot ${vector.enabled ? 'is-on' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="vector-list-name">
                    {index + 1}. {presetLabel(vector.presetId)}
                  </span>
                  <span className="vector-list-meta">
                    {vector.target === 'overlay' ? 'Overlay' : vector.condition}
                  </span>
                </button>
                <span className="vector-list-actions">
                  <button
                    type="button"
                    className="icon-action-btn"
                    onClick={() => onMove(vector.id, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${presetLabel(vector.presetId)} up`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="icon-action-btn"
                    onClick={() => onMove(vector.id, 1)}
                    disabled={index === vectors.length - 1}
                    aria-label={`Move ${presetLabel(vector.presetId)} down`}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="icon-action-btn danger"
                    onClick={() => onRemove(vector.id)}
                    aria-label={`Remove ${presetLabel(vector.presetId)}`}
                  >
                    ×
                  </button>
                </span>
              </div>
            );
          })}
          {vectors.length === 0 && (
            <p className="setting-desc studio-note">
              No ornaments yet. Add one to place artwork on every message or around the overlay
              frame.
            </p>
          )}
        </div>
      </div>

      {active && (
        <>
          <div className="studio-card">
            <div className="rail-title-row" style={{ marginBottom: 0 }}>
              <h3>Ornament {activeIndex + 1}</h3>
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={active.enabled}
                  onChange={(e) => onChange(active.id, { enabled: e.target.checked })}
                />
                <span>{active.enabled ? 'Enabled' : 'Disabled'}</span>
              </label>
            </div>
            <p className="setting-desc studio-note">
              A disabled ornament keeps all of its settings and simply stops rendering.
            </p>

            <div className="vector-preset-grid">
              {VECTOR_PRESETS.map((preset) => {
                const isActive = active.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`vector-preset-btn ${isActive ? 'is-active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => onChange(active.id, { enabled: true, presetId: preset.id })}
                  >
                    <span
                      className="vector-thumb"
                      style={{ color: active.color }}
                      dangerouslySetInnerHTML={{
                        __html: sanitizeSvgMarkup(preset.svg, active.color)
                      }}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className={`vector-preset-btn ${active.presetId === 'custom' ? 'is-active' : ''}`}
                aria-pressed={active.presetId === 'custom'}
                onClick={() => onChange(active.id, { enabled: true, presetId: 'custom' })}
              >
                <span className="vector-thumb" style={{ fontSize: '11px', fontWeight: 700 }}>
                  SVG
                </span>
                <span>Custom SVG</span>
              </button>
            </div>

            {active.presetId === 'custom' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <label className="btn" style={{ cursor: 'pointer' }}>
                    Upload .svg file
                    <input
                      type="file"
                      accept=".svg,image/svg+xml"
                      style={{ display: 'none' }}
                      onChange={handleSvgUpload}
                    />
                  </label>
                  <span className="setting-desc">
                    Use fill=&quot;currentColor&quot; or stroke=&quot;currentColor&quot; to tint
                    dynamically.
                  </span>
                </div>
                <textarea
                  aria-label="Custom SVG markup"
                  className="css-textarea"
                  style={{ minHeight: '110px' }}
                  placeholder='<svg viewBox="0 0 48 48"><path d="..." fill="currentColor"/></svg>'
                  value={active.customSvg}
                  onChange={(e) => onChange(active.id, { customSvg: e.target.value })}
                  spellCheck={false}
                />
                {!customPreviewValid && active.customSvg.trim().length > 0 && (
                  <p className="form-error" role="alert">
                    Enter valid &lt;svg&gt;...&lt;/svg&gt; markup with vector shapes. Scripts and
                    event attributes are stripped automatically.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="studio-card">
            <h3>Placement &amp; Target</h3>
            <div className="option-grid">
              <label>
                <span className="setting-desc">Place vector on</span>
                <select
                  className="select"
                  style={{ width: '100%', marginTop: '4px' }}
                  value={active.target}
                  onChange={(e) =>
                    onChange(active.id, { target: e.target.value as VectorTarget })
                  }
                >
                  <option value="message">Each Message Bubble</option>
                  <option value="overlay">Overlay Frame Corner</option>
                </select>
              </label>
              {active.target === 'message' && (
                <label>
                  <span className="setting-desc">Apply to messages</span>
                  <select
                    className="select"
                    style={{ width: '100%', marginTop: '4px' }}
                    value={active.condition}
                    onChange={(e) =>
                      onChange(active.id, { condition: e.target.value as VectorCondition })
                    }
                  >
                    <option value="all">All messages</option>
                    <option value="youtube">YouTube only</option>
                    <option value="twitch">Twitch only</option>
                    <option value="highlight">Super Chats, Cheers &amp; Subs</option>
                  </select>
                </label>
              )}
              <label>
                <span className="setting-desc">Vector tint color</span>
                <input
                  type="color"
                  className="color-input"
                  value={active.color}
                  onChange={(e) => onChange(active.id, { color: e.target.value })}
                />
              </label>
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={active.colorLoopEnabled}
                  onChange={(e) =>
                    onChange(active.id, { colorLoopEnabled: e.target.checked })
                  }
                />
                <span>Loop color animation</span>
              </label>
              {active.colorLoopEnabled && (
                <label className="range-row">
                  <span>Color loop speed: {active.colorLoopSpeed}s</span>
                  <DesignRangeInput
                    min={1}
                    max={20}
                    step={0.5}
                    value={active.colorLoopSpeed}
                    onChange={(e) =>
                      onChange(active.id, { colorLoopSpeed: Number(e.target.value) })
                    }
                  />
                </label>
              )}
            </div>

            <span className="setting-desc">Anchor corner / edge</span>
            <div className="anchor-grid">
              {ANCHORS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`switch-btn ${active.anchor === a.id ? 'is-selected-btn' : ''}`}
                  aria-pressed={active.anchor === a.id}
                  onClick={() => onChange(active.id, { anchor: a.id })}
                >
                  {a.label}
                </button>
              ))}
            </div>

            <div className="option-grid" style={{ marginTop: '6px' }}>
              <label className="range-row">
                <span>Size: {active.size}px</span>
                <DesignRangeInput
                  min={10}
                  max={200}
                  value={active.size}
                  onChange={(e) => onChange(active.id, { size: Number(e.target.value) })}
                />
              </label>
              <label className="range-row">
                <span>Opacity: {Math.round(active.opacity * 100)}%</span>
                <DesignRangeInput
                  min={10}
                  max={100}
                  value={Math.round(active.opacity * 100)}
                  onChange={(e) => onChange(active.id, { opacity: Number(e.target.value) / 100 })}
                />
              </label>
              <label className="range-row">
                <span>Offset X: {active.offsetX}px</span>
                <DesignRangeInput
                  min={-200}
                  max={200}
                  value={active.offsetX}
                  onChange={(e) => onChange(active.id, { offsetX: Number(e.target.value) })}
                />
              </label>
              <label className="range-row">
                <span>Offset Y: {active.offsetY}px</span>
                <DesignRangeInput
                  min={-200}
                  max={200}
                  value={active.offsetY}
                  onChange={(e) => onChange(active.id, { offsetY: Number(e.target.value) })}
                />
              </label>
              <label className="range-row">
                <span>Rotation: {active.rotation}deg</span>
                <DesignRangeInput
                  min={-180}
                  max={180}
                  value={active.rotation}
                  onChange={(e) => onChange(active.id, { rotation: Number(e.target.value) })}
                />
              </label>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
