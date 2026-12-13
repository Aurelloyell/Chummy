import React from 'react';
import { VECTOR_PRESETS } from '../../../shared/overlayPresets';
import { sanitizeSvgMarkup } from '../../../shared/svgSanitizer';
import {
  VectorAnchor,
  VectorCondition,
  VectorLayerConfig,
  VectorTarget
} from '../../../shared/types';

interface VectorDesignerPanelProps {
  vector: VectorLayerConfig;
  onChange: (patch: Partial<VectorLayerConfig>) => void;
}

const ANCHORS: Array<{ id: VectorAnchor; label: string }> = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'center-left', label: 'Center Left' },
  { id: 'center-right', label: 'Center Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-right', label: 'Bottom Right' }
];

export const VectorDesignerPanel: React.FC<VectorDesignerPanelProps> = ({
  vector,
  onChange
}) => {
  const customPreviewValid =
    vector.presetId !== 'custom' || Boolean(sanitizeSvgMarkup(vector.customSvg));

  async function handleSvgUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const cleaned = sanitizeSvgMarkup(text);
    onChange({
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
          <h3>Custom Vector Ornament</h3>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={vector.enabled}
              onChange={(e) => onChange({ enabled: e.target.checked })}
            />
            <span>{vector.enabled ? 'Enabled' : 'Disabled'}</span>
          </label>
        </div>
        <p className="setting-desc" style={{ margin: 0 }}>
          Attach a scalable SVG ornament to every chat bubble or the overlay frame. Compiles directly into OBS Custom CSS.
        </p>

        <div className="vector-preset-grid">
          {VECTOR_PRESETS.map((preset) => {
            const active = vector.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={`vector-preset-btn ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={() => onChange({ enabled: true, presetId: preset.id })}
              >
                <span
                  className="vector-thumb"
                  style={{ color: vector.color }}
                  dangerouslySetInnerHTML={{
                    __html: sanitizeSvgMarkup(preset.svg, vector.color)
                  }}
                />
                <span>{preset.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            className={`vector-preset-btn ${vector.presetId === 'custom' ? 'is-active' : ''}`}
            aria-pressed={vector.presetId === 'custom'}
            onClick={() => onChange({ enabled: true, presetId: 'custom' })}
          >
            <span className="vector-thumb" style={{ fontSize: '11px', fontWeight: 700 }}>
              SVG
            </span>
            <span>Custom SVG</span>
          </button>
        </div>

        {vector.presetId === 'custom' && (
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
                Use fill=&quot;currentColor&quot; or stroke=&quot;currentColor&quot; to tint dynamically.
              </span>
            </div>
            <textarea
              aria-label="Custom SVG markup"
              className="css-textarea"
              style={{ minHeight: '110px' }}
              placeholder='<svg viewBox="0 0 48 48"><path d="..." fill="currentColor"/></svg>'
              value={vector.customSvg}
              onChange={(e) => onChange({ customSvg: e.target.value })}
              spellCheck={false}
            />
            {!customPreviewValid && vector.customSvg.trim().length > 0 && (
              <p className="form-error" role="alert">
                Enter valid &lt;svg&gt;...&lt;/svg&gt; markup with vector shapes. Scripts and event attributes are stripped automatically.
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
              value={vector.target}
              onChange={(e) => onChange({ target: e.target.value as VectorTarget })}
            >
              <option value="message">Each Message Bubble</option>
              <option value="overlay">Overlay Frame Corner</option>
            </select>
          </label>
          {vector.target === 'message' && (
            <label>
              <span className="setting-desc">Apply to messages</span>
              <select
                className="select"
                style={{ width: '100%', marginTop: '4px' }}
                value={vector.condition}
                onChange={(e) =>
                  onChange({ condition: e.target.value as VectorCondition })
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
              value={vector.color}
              onChange={(e) => onChange({ color: e.target.value })}
            />
          </label>
        </div>

        <span className="setting-desc">Anchor corner / edge</span>
        <div className="anchor-grid">
          {ANCHORS.map((a) => (
            <button
              key={a.id}
              type="button"
              className={`switch-btn ${vector.anchor === a.id ? 'is-selected-btn' : ''}`}
              aria-pressed={vector.anchor === a.id}
              onClick={() => onChange({ anchor: a.id })}
            >
              {a.label}
            </button>
          ))}
        </div>

        <div className="option-grid" style={{ marginTop: '6px' }}>
          <label className="range-row">
            <span>Size: {vector.size}px</span>
            <input
              type="range"
              min={10}
              max={120}
              value={vector.size}
              onChange={(e) => onChange({ size: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Opacity: {Math.round(vector.opacity * 100)}%</span>
            <input
              type="range"
              min={10}
              max={100}
              value={Math.round(vector.opacity * 100)}
              onChange={(e) => onChange({ opacity: Number(e.target.value) / 100 })}
            />
          </label>
          <label className="range-row">
            <span>Offset X: {vector.offsetX}px</span>
            <input
              type="range"
              min={-40}
              max={40}
              value={vector.offsetX}
              onChange={(e) => onChange({ offsetX: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Offset Y: {vector.offsetY}px</span>
            <input
              type="range"
              min={-40}
              max={40}
              value={vector.offsetY}
              onChange={(e) => onChange({ offsetY: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Rotation: {vector.rotation}deg</span>
            <input
              type="range"
              min={-180}
              max={180}
              value={vector.rotation}
              onChange={(e) => onChange({ rotation: Number(e.target.value) })}
            />
          </label>
        </div>
      </div>
    </div>
  );
};
