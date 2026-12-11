import React from 'react';
import {
  BubbleDesignConfig,
  BubbleLayoutMode,
  BubbleTailPosition
} from '../../../shared/types';

interface BubbleDesignerPanelProps {
  bubble: BubbleDesignConfig;
  onChange: (patch: Partial<BubbleDesignConfig>) => void;
}

export const BubbleDesignerPanel: React.FC<BubbleDesignerPanelProps> = ({
  bubble,
  onChange
}) => {
  const setAllRadii = (val: number) => {
    onChange({
      radiusTopLeft: val,
      radiusTopRight: val,
      radiusBottomRight: val,
      radiusBottomLeft: val
    });
  };

  return (
    <div className="studio-section-stack">
      <div className="studio-card">
        <h3>Bubble Structure &amp; Tail</h3>
        <div className="option-grid">
          <label>
            <span className="setting-desc">Message layout</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.layoutMode}
              onChange={(e) =>
                onChange({ layoutMode: e.target.value as BubbleLayoutMode })
              }
            >
              <option value="inline">Inline (Author + Text)</option>
              <option value="stacked">Stacked Author Header</option>
              <option value="split-pill">Split Floating Author Pill</option>
            </select>
          </label>
          <label>
            <span className="setting-desc">Bubble width</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.widthMode}
              onChange={(e) =>
                onChange({ widthMode: e.target.value as 'full' | 'hug' })
              }
            >
              <option value="full">Full Container Width</option>
              <option value="hug">Hug Message Content</option>
            </select>
          </label>
          <label>
            <span className="setting-desc">Horizontal alignment</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.align}
              onChange={(e) =>
                onChange({ align: e.target.value as 'left' | 'right' })
              }
            >
              <option value="left">Align Left</option>
              <option value="right">Align Right</option>
            </select>
          </label>
          <label>
            <span className="setting-desc">Speech tail position</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.tailPosition}
              onChange={(e) =>
                onChange({ tailPosition: e.target.value as BubbleTailPosition })
              }
            >
              <option value="none">No Tail</option>
              <option value="left-top">Left Top Pointer</option>
              <option value="left-bottom">Left Bottom Pointer</option>
              <option value="right-bottom">Right Bottom Pointer</option>
              <option value="top-left">Top Left Pointer</option>
            </select>
          </label>
        </div>

        {bubble.tailPosition !== 'none' && (
          <label className="range-row">
            <span>Tail size: {bubble.tailSize}px</span>
            <input
              type="range"
              min={6}
              max={24}
              value={bubble.tailSize}
              onChange={(e) => onChange({ tailSize: Number(e.target.value) })}
            />
          </label>
        )}

        {bubble.layoutMode === 'split-pill' && (
          <div className="option-grid" style={{ marginTop: '6px' }}>
            <label>
              <span className="setting-desc">Author pill background</span>
              <input
                type="color"
                className="color-input"
                value={bubble.headerBgColor}
                onChange={(e) => onChange({ headerBgColor: e.target.value })}
              />
            </label>
            <label className="range-row">
              <span>Pill opacity: {Math.round(bubble.headerBgOpacity * 100)}%</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(bubble.headerBgOpacity * 100)}
                onChange={(e) =>
                  onChange({ headerBgOpacity: Number(e.target.value) / 100 })
                }
              />
            </label>
          </div>
        )}
      </div>

      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <h3>Corner Radii</h3>
          <div className="toggle-group">
            <button type="button" className="icon-action-btn" onClick={() => setAllRadii(0)}>
              Square
            </button>
            <button type="button" className="icon-action-btn" onClick={() => setAllRadii(10)}>
              Rounded
            </button>
            <button
              type="button"
              className="icon-action-btn"
              onClick={() =>
                onChange({
                  radiusTopLeft: 2,
                  radiusTopRight: 18,
                  radiusBottomRight: 18,
                  radiusBottomLeft: 18
                })
              }
            >
              Chat Tail Corner
            </button>
          </div>
        </div>
        <div className="option-grid">
          <label className="range-row">
            <span>Top-Left: {bubble.radiusTopLeft}px</span>
            <input
              type="range"
              min={0}
              max={32}
              value={bubble.radiusTopLeft}
              onChange={(e) => onChange({ radiusTopLeft: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Top-Right: {bubble.radiusTopRight}px</span>
            <input
              type="range"
              min={0}
              max={32}
              value={bubble.radiusTopRight}
              onChange={(e) => onChange({ radiusTopRight: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Bottom-Left: {bubble.radiusBottomLeft}px</span>
            <input
              type="range"
              min={0}
              max={32}
              value={bubble.radiusBottomLeft}
              onChange={(e) => onChange({ radiusBottomLeft: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Bottom-Right: {bubble.radiusBottomRight}px</span>
            <input
              type="range"
              min={0}
              max={32}
              value={bubble.radiusBottomRight}
              onChange={(e) => onChange({ radiusBottomRight: Number(e.target.value) })}
            />
          </label>
        </div>
      </div>

      <div className="studio-card">
        <h3>Fill, Border &amp; Spacing</h3>
        <div className="option-grid">
          <label>
            <span className="setting-desc">Fill type</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.fillMode}
              onChange={(e) =>
                onChange({ fillMode: e.target.value as 'solid' | 'gradient' })
              }
            >
              <option value="solid">Solid Color</option>
              <option value="gradient">Two-Color Gradient</option>
            </select>
          </label>
          <label>
            <span className="setting-desc">Primary fill</span>
            <input
              type="color"
              className="color-input"
              value={bubble.bgColor}
              onChange={(e) => onChange({ bgColor: e.target.value })}
            />
          </label>
          {bubble.fillMode === 'gradient' && (
            <>
              <label>
                <span className="setting-desc">Gradient end color</span>
                <input
                  type="color"
                  className="color-input"
                  value={bubble.gradientColorEnd}
                  onChange={(e) => onChange({ gradientColorEnd: e.target.value })}
                />
              </label>
              <label className="range-row">
                <span>Angle: {bubble.gradientAngle}deg</span>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={bubble.gradientAngle}
                  onChange={(e) => onChange({ gradientAngle: Number(e.target.value) })}
                />
              </label>
            </>
          )}
          <label className="range-row">
            <span>Background opacity: {Math.round(bubble.bgOpacity * 100)}%</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(bubble.bgOpacity * 100)}
              onChange={(e) => onChange({ bgOpacity: Number(e.target.value) / 100 })}
            />
          </label>
          <label className="range-row">
            <span>Backdrop blur: {bubble.backdropBlur}px</span>
            <input
              type="range"
              min={0}
              max={20}
              value={bubble.backdropBlur}
              onChange={(e) => onChange({ backdropBlur: Number(e.target.value) })}
            />
          </label>
        </div>

        <div className="option-grid">
          <label>
            <span className="setting-desc">Border style</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.borderStyle}
              onChange={(e) =>
                onChange({ borderStyle: e.target.value as 'solid' | 'dashed' | 'double' })
              }
            >
              <option value="solid">Solid</option>
              <option value="dashed">Dashed</option>
              <option value="double">Double</option>
            </select>
          </label>
          <label className="range-row">
            <span>Border width: {bubble.borderWidth}px</span>
            <input
              type="range"
              min={0}
              max={6}
              value={bubble.borderWidth}
              onChange={(e) => onChange({ borderWidth: Number(e.target.value) })}
            />
          </label>
          <label>
            <span className="setting-desc">Border color</span>
            <input
              type="color"
              className="color-input"
              value={bubble.borderColor}
              onChange={(e) => onChange({ borderColor: e.target.value })}
            />
          </label>
          <label className="range-row">
            <span>Border opacity: {Math.round(bubble.borderOpacity * 100)}%</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(bubble.borderOpacity * 100)}
              onChange={(e) => onChange({ borderOpacity: Number(e.target.value) / 100 })}
            />
          </label>
        </div>

        <div className="option-grid">
          <label>
            <span className="setting-desc">Left accent stripe</span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.accentStripeMode}
              onChange={(e) =>
                onChange({
                  accentStripeMode: e.target.value as 'none' | 'platform' | 'channel' | 'custom'
                })
              }
            >
              <option value="none">None</option>
              <option value="platform">Platform Color (YT / TW)</option>
              <option value="channel">Channel Color</option>
              <option value="custom">Custom Color</option>
            </select>
          </label>
          {bubble.accentStripeMode !== 'none' && (
            <label className="range-row">
              <span>Stripe width: {bubble.accentStripeWidth}px</span>
              <input
                type="range"
                min={2}
                max={10}
                value={bubble.accentStripeWidth}
                onChange={(e) => onChange({ accentStripeWidth: Number(e.target.value) })}
              />
            </label>
          )}
          {bubble.accentStripeMode === 'custom' && (
            <label>
              <span className="setting-desc">Stripe color</span>
              <input
                type="color"
                className="color-input"
                value={bubble.accentStripeColor}
                onChange={(e) => onChange({ accentStripeColor: e.target.value })}
              />
            </label>
          )}
        </div>

        <div className="option-grid">
          <label className="range-row">
            <span>Padding X: {bubble.paddingX}px</span>
            <input
              type="range"
              min={2}
              max={28}
              value={bubble.paddingX}
              onChange={(e) => onChange({ paddingX: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Padding Y: {bubble.paddingY}px</span>
            <input
              type="range"
              min={2}
              max={24}
              value={bubble.paddingY}
              onChange={(e) => onChange({ paddingY: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Message gap: {bubble.gap}px</span>
            <input
              type="range"
              min={0}
              max={24}
              value={bubble.gap}
              onChange={(e) => onChange({ gap: Number(e.target.value) })}
            />
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={bubble.shadowEnabled}
              onChange={(e) => onChange({ shadowEnabled: e.target.checked })}
            />
            <span>Drop shadow</span>
          </label>
        </div>
      </div>
    </div>
  );
};
