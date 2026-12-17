import React, { useState } from 'react';
import { DesignRangeInput } from './DesignRangeInput';
import { sanitizeSvgMarkup } from '../../../shared/svgSanitizer';
import {
  BubbleDesignConfig,
  BubbleLayoutMode,
  BubbleTailPosition
} from '../../../shared/types';

interface BubbleDesignerPanelProps {
  bubble: BubbleDesignConfig;
  onChange: (patch: Partial<BubbleDesignConfig>) => void;
}

const Hint: React.FC<{ text: string }> = ({ text }) => (
  <span className="setting-help" title={text} aria-label={text} role="img">
    ?
  </span>
);

async function readSvgFile(file: File): Promise<string> {
  const text = await file.text();
  return sanitizeSvgMarkup(text) || text;
}

const SvgSource: React.FC<{
  value: string;
  label: string;
  onChange: (svg: string) => void;
}> = ({ value, label, onChange }) => {
  const valid = !value.trim() || Boolean(sanitizeSvgMarkup(value));

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) onChange(await readSvgFile(file));
    e.target.value = '';
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <label className="btn" style={{ cursor: 'pointer' }}>
          Upload .svg
          <input
            type="file"
            accept=".svg,image/svg+xml"
            style={{ display: 'none' }}
            onChange={handleUpload}
          />
        </label>
        <span className="setting-desc">
          Use fill=&quot;currentColor&quot; or stroke=&quot;currentColor&quot; to tint it.
        </span>
      </div>
      <textarea
        aria-label={label}
        className="css-textarea"
        style={{ minHeight: '96px' }}
        placeholder='<svg viewBox="0 0 120 40"><path d="..." fill="currentColor"/></svg>'
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
      {!valid && (
        <p className="form-error" role="alert">
          Enter valid &lt;svg&gt;...&lt;/svg&gt; markup. Scripts and event attributes are stripped
          automatically.
        </p>
      )}
    </div>
  );
};

const BubbleSvgEditor: React.FC<{
  bubble: BubbleDesignConfig;
  onChange: (patch: Partial<BubbleDesignConfig>) => void;
}> = ({ bubble, onChange }) => (
  <div className="studio-card">
    <div className="rail-title-row" style={{ marginBottom: 0 }}>
      <h3>Custom Bubble SVG</h3>
      <label className="inline-check">
        <input
          type="checkbox"
          checked={bubble.customSvgEnabled}
          onChange={(e) => onChange({ customSvgEnabled: e.target.checked })}
        />
        <span>{bubble.customSvgEnabled ? 'Enabled' : 'Disabled'}</span>
      </label>
    </div>
    <p className="setting-desc studio-note">
      Draw or upload an SVG that sits inside the message bubble. Use it as a textured backdrop,
      a decorative frame, or a sticker placed above the text. This is separate from the Vector
      Placement ornament.
    </p>

    {bubble.customSvgEnabled && (
      <>
        <div className="option-grid">
          <label>
            <span className="setting-desc">
              Artwork layer <Hint text="Behind keeps the SVG under the message text. Front draws it over the text, so keep that artwork transparent." />
            </span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.customSvgMode}
              onChange={(e) =>
                onChange({ customSvgMode: e.target.value as 'behind' | 'front' })
              }
            >
              <option value="behind">Behind text</option>
              <option value="front">In front of text</option>
            </select>
          </label>
          <label>
            <span className="setting-desc">
              Fit <Hint text="Contain keeps the SVG fully visible. Cover fills the bubble. Stretch fills the bubble and may distort the artwork." />
            </span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.customSvgFit}
              onChange={(e) =>
                onChange({
                  customSvgFit: e.target.value as 'contain' | 'cover' | 'stretch'
                })
              }
            >
              <option value="contain">Contain (no crop)</option>
              <option value="cover">Cover (crop edges)</option>
              <option value="stretch">Stretch to bubble</option>
            </select>
          </label>
          <label>
            <span className="setting-desc">Tint color</span>
            <input
              type="color"
              className="color-input"
              value={bubble.customSvgTint}
              onChange={(e) => onChange({ customSvgTint: e.target.value })}
            />
          </label>
          <label className="range-row">
            <span>Opacity: {Math.round(bubble.customSvgOpacity * 100)}%</span>
            <DesignRangeInput
              min={0}
              max={100}
              value={Math.round(bubble.customSvgOpacity * 100)}
              onChange={(e) => onChange({ customSvgOpacity: Number(e.target.value) / 100 })}
            />
          </label>
          <label className="range-row">
            <span>Scale: {bubble.customSvgScale}%</span>
            <DesignRangeInput
              min={25}
              max={200}
              value={bubble.customSvgScale}
              onChange={(e) => onChange({ customSvgScale: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Rotation: {bubble.customSvgRotation}deg</span>
            <DesignRangeInput
              min={-180}
              max={180}
              value={bubble.customSvgRotation}
              onChange={(e) => onChange({ customSvgRotation: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Offset X: {bubble.customSvgOffsetX}px</span>
            <DesignRangeInput
              min={-60}
              max={60}
              value={bubble.customSvgOffsetX}
              onChange={(e) => onChange({ customSvgOffsetX: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Offset Y: {bubble.customSvgOffsetY}px</span>
            <DesignRangeInput
              min={-60}
              max={60}
              value={bubble.customSvgOffsetY}
              onChange={(e) => onChange({ customSvgOffsetY: Number(e.target.value) })}
            />
          </label>
        </div>
        <SvgSource
          label="Custom bubble SVG markup"
          value={bubble.customSvg}
          onChange={(svg) => onChange({ customSvg: svg })}
        />
      </>
    )}
  </div>
);

const MetaSvgEditor: React.FC<{
  bubble: BubbleDesignConfig;
  onChange: (patch: Partial<BubbleDesignConfig>) => void;
}> = ({ bubble, onChange }) => (
  <div className="studio-card">
    <div className="rail-title-row" style={{ marginBottom: 0 }}>
      <h3>Custom Username SVG</h3>
      <label className="inline-check">
        <input
          type="checkbox"
          checked={bubble.metaSvgEnabled}
          onChange={(e) => onChange({ metaSvgEnabled: e.target.checked })}
        />
        <span>{bubble.metaSvgEnabled ? 'Enabled' : 'Disabled'}</span>
      </label>
    </div>
    <p className="setting-desc studio-note">
      Put artwork inside the username pill, such as a badge outline, crown, or channel mark.
      It scales with the pill.
    </p>

    {bubble.metaSvgEnabled && (
      <>
        <div className="option-grid">
          <label>
            <span className="setting-desc">
              Artwork layer <Hint text="Behind keeps the SVG under the author name. Front draws it above the pill contents." />
            </span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.metaSvgMode}
              onChange={(e) => onChange({ metaSvgMode: e.target.value as 'behind' | 'front' })}
            >
              <option value="behind">Behind name</option>
              <option value="front">In front of name</option>
            </select>
          </label>
          <label>
            <span className="setting-desc">
              Fit <Hint text="Contain keeps the whole SVG visible. Cover fills the pill. Stretch fills it exactly." />
            </span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.metaSvgFit}
              onChange={(e) =>
                onChange({
                  metaSvgFit: e.target.value as 'contain' | 'cover' | 'stretch'
                })
              }
            >
              <option value="contain">Contain (no crop)</option>
              <option value="cover">Cover (crop edges)</option>
              <option value="stretch">Stretch to pill</option>
            </select>
          </label>
          <label>
            <span className="setting-desc">Tint color</span>
            <input
              type="color"
              className="color-input"
              value={bubble.metaSvgTint}
              onChange={(e) => onChange({ metaSvgTint: e.target.value })}
            />
          </label>
          <label className="range-row">
            <span>Opacity: {Math.round(bubble.metaSvgOpacity * 100)}%</span>
            <DesignRangeInput
              min={0}
              max={100}
              value={Math.round(bubble.metaSvgOpacity * 100)}
              onChange={(e) => onChange({ metaSvgOpacity: Number(e.target.value) / 100 })}
            />
          </label>
          <label className="range-row">
            <span>Scale: {bubble.metaSvgScale}%</span>
            <DesignRangeInput
              min={25}
              max={200}
              value={bubble.metaSvgScale}
              onChange={(e) => onChange({ metaSvgScale: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Rotation: {bubble.metaSvgRotation}deg</span>
            <DesignRangeInput
              min={-180}
              max={180}
              value={bubble.metaSvgRotation}
              onChange={(e) => onChange({ metaSvgRotation: Number(e.target.value) })}
            />
          </label>
        </div>
        <SvgSource
          label="Custom username SVG markup"
          value={bubble.metaSvg}
          onChange={(svg) => onChange({ metaSvg: svg })}
        />
      </>
    )}
  </div>
);

export const BubbleDesignerPanel: React.FC<BubbleDesignerPanelProps> = ({
  bubble,
  onChange
}) => {
  const [showAdvancedMeta, setShowAdvancedMeta] = useState(() => bubble.metaSvgEnabled);

  const setAllRadii = (val: number) => {
    onChange({
      radiusTopLeft: val,
      radiusTopRight: val,
      radiusBottomRight: val,
      radiusBottomLeft: val
    });
  };

  const setAllMetaRadii = (val: number) => {
    const radius = Math.max(0, Math.min(999, val));
    onChange({
      metaBubbleRadius: radius,
      metaBubbleRadiusTopLeft: radius,
      metaBubbleRadiusTopRight: radius,
      metaBubbleRadiusBottomRight: radius,
      metaBubbleRadiusBottomLeft: radius
    });
  };

  return (
    <div className="studio-section-stack">
      <div className="studio-card">
        <h3>Bubble Structure &amp; Tail</h3>
        <p className="setting-desc studio-note">
          The bubble is the message card itself. Pick how the author and text sit inside it, how
          wide it grows, and whether it gets a speech pointer.
        </p>
        <div className="option-grid">
          <label>
            <span className="setting-desc">
              Message layout{' '}
              <Hint text="Inline puts the author and message on one line. Stacked places the author above the text. Split-pill floats the author in its own pill over the bubble." />
            </span>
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
            <span className="setting-desc">
              Bubble width{' '}
              <Hint text="Full stretches the card across the overlay. Hug shrinks the card to fit its text so short messages stay compact." />
            </span>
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
            <span className="setting-desc">
              Horizontal alignment{' '}
              <Hint text="Places the bubble on the left or right edge of the overlay. Pair it with Hug width for side-anchored chat." />
            </span>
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
            <span className="setting-desc">
              Speech tail position{' '}
              <Hint text="Adds a pointer to make the card read as a speech bubble. Choose which corner or edge the pointer grows from." />
            </span>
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
            <span>
              Tail size: {bubble.tailSize}px{' '}
              <Hint text="Controls how far the speech pointer sticks out from the bubble." />
            </span>
            <DesignRangeInput
              min={6}
              max={24}
              value={bubble.tailSize}
              onChange={(e) => onChange({ tailSize: Number(e.target.value) })}
            />
          </label>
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
        <p className="setting-desc studio-note">
          Round each corner separately. Start from a preset above, then fine-tune the sliders.
        </p>
        <div className="option-grid">
          <label className="range-row">
            <span>Top-Left: {bubble.radiusTopLeft}px</span>
            <DesignRangeInput
              min={0}
              max={32}
              value={bubble.radiusTopLeft}
              onChange={(e) => onChange({ radiusTopLeft: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Top-Right: {bubble.radiusTopRight}px</span>
            <DesignRangeInput
              min={0}
              max={32}
              value={bubble.radiusTopRight}
              onChange={(e) => onChange({ radiusTopRight: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Bottom-Left: {bubble.radiusBottomLeft}px</span>
            <DesignRangeInput
              min={0}
              max={32}
              value={bubble.radiusBottomLeft}
              onChange={(e) => onChange({ radiusBottomLeft: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Bottom-Right: {bubble.radiusBottomRight}px</span>
            <DesignRangeInput
              min={0}
              max={32}
              value={bubble.radiusBottomRight}
              onChange={(e) => onChange({ radiusBottomRight: Number(e.target.value) })}
            />
          </label>
        </div>
      </div>

      <div className="studio-card">
        <h3>Fill, Border, Shadow &amp; Spacing</h3>
        <p className="setting-desc studio-note">
          Colors the bubble, adds an inner spacer, and controls how much room each message takes.
        </p>
        <div className="option-grid">
          <label>
            <span className="setting-desc">
              Fill type{' '}
              <Hint text="Solid uses one color. Gradient blends through up to three colors. Rainbow loops the full spectrum with an optional speed control." />
            </span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.fillMode}
              onChange={(e) =>
                onChange({ fillMode: e.target.value as BubbleDesignConfig['fillMode'] })
              }
            >
              <option value="solid">Solid Color</option>
              <option value="gradient">Multi-Stop Gradient</option>
              <option value="rainbow">Animated Rainbow</option>
            </select>
          </label>
          {bubble.fillMode !== 'rainbow' && (
            <label>
              <span className="setting-desc">Primary fill</span>
              <input
                type="color"
                className="color-input"
                value={bubble.bgColor}
                onChange={(e) => onChange({ bgColor: e.target.value })}
              />
            </label>
          )}
          {bubble.fillMode === 'gradient' && (
            <>
              <label>
                <span className="setting-desc">Gradient middle color</span>
                <input
                  type="color"
                  className="color-input"
                  value={bubble.gradientColorMid}
                  onChange={(e) => onChange({ gradientColorMid: e.target.value })}
                />
              </label>
              <label>
                <span className="setting-desc">Gradient end color</span>
                <input
                  type="color"
                  className="color-input"
                  value={bubble.gradientColorEnd}
                  onChange={(e) => onChange({ gradientColorEnd: e.target.value })}
                />
              </label>
            </>
          )}
          {bubble.fillMode !== 'solid' && (
            <>
              <label className="range-row">
                <span>Gradient angle: {bubble.gradientAngle}deg</span>
                <DesignRangeInput
                  min={0}
                  max={360}
                  value={bubble.gradientAngle}
                  onChange={(e) => onChange({ gradientAngle: Number(e.target.value) })}
                />
              </label>
              <label className="range-row">
                <span>Fill loop speed: {bubble.fillAnimationSpeed}s</span>
                <DesignRangeInput
                  min={1}
                  max={20}
                  step={0.5}
                  value={bubble.fillAnimationSpeed}
                  onChange={(e) => onChange({ fillAnimationSpeed: Number(e.target.value) })}
                />
              </label>
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={bubble.fillAnimated}
                  onChange={(e) => onChange({ fillAnimated: e.target.checked })}
                />
                <span>Loop fill color animation</span>
              </label>
            </>
          )}
          <label className="range-row">
            <span>Background opacity: {Math.round(bubble.bgOpacity * 100)}%</span>
            <DesignRangeInput
              min={0}
              max={100}
              value={Math.round(bubble.bgOpacity * 100)}
              onChange={(e) => onChange({ bgOpacity: Number(e.target.value) / 100 })}
            />
          </label>
          <label className="range-row">
            <span>
              Backdrop blur: {bubble.backdropBlur}px{' '}
              <Hint text="Blurs whatever is behind the bubble, which gives a frosted glass look over gameplay." />
            </span>
            <DesignRangeInput
              min={0}
              max={20}
              value={bubble.backdropBlur}
              onChange={(e) => onChange({ backdropBlur: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>
              Max width: {bubble.maxWidthPct}%{' '}
              <Hint text="Caps how wide a message can grow, even when Bubble width is set to Full." />
            </span>
            <DesignRangeInput
              min={20}
              max={100}
              value={bubble.maxWidthPct}
              onChange={(e) => onChange({ maxWidthPct: Number(e.target.value) })}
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
          <label>
            <span className="setting-desc">
              Border paint{' '}
              <Hint text="Solid uses one color. Gradient blends three colors. Rainbow loops the spectrum around the bubble. Dashed and double border styles are strongest with solid paint." />
            </span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.borderMode}
              onChange={(e) =>
                onChange({ borderMode: e.target.value as BubbleDesignConfig['borderMode'] })
              }
            >
              <option value="solid">Solid color</option>
              <option value="gradient">Multi-color gradient</option>
              <option value="rainbow">Animated rainbow</option>
            </select>
          </label>
          <label className="range-row">
            <span>Border width: {bubble.borderWidth}px</span>
            <DesignRangeInput
              min={0}
              max={12}
              value={bubble.borderWidth}
              onChange={(e) => onChange({ borderWidth: Number(e.target.value) })}
            />
          </label>
          {bubble.borderMode !== 'rainbow' && (
            <label>
              <span className="setting-desc">Border color</span>
              <input
                type="color"
                className="color-input"
                value={bubble.borderColor}
                onChange={(e) => onChange({ borderColor: e.target.value })}
              />
            </label>
          )}
          {bubble.borderMode === 'gradient' && (
            <>
              <label>
                <span className="setting-desc">Border color 2</span>
                <input
                  type="color"
                  className="color-input"
                  value={bubble.borderColor2}
                  onChange={(e) => onChange({ borderColor2: e.target.value })}
                />
              </label>
              <label>
                <span className="setting-desc">Border color 3</span>
                <input
                  type="color"
                  className="color-input"
                  value={bubble.borderColor3}
                  onChange={(e) => onChange({ borderColor3: e.target.value })}
                />
              </label>
            </>
          )}
          <label className="range-row">
            <span>Border opacity: {Math.round(bubble.borderOpacity * 100)}%</span>
            <DesignRangeInput
              min={0}
              max={100}
              value={Math.round(bubble.borderOpacity * 100)}
              onChange={(e) => onChange({ borderOpacity: Number(e.target.value) / 100 })}
            />
          </label>
          {bubble.borderMode !== 'solid' && (
            <>
              <label className="range-row">
                <span>Border loop speed: {bubble.borderAnimationSpeed}s</span>
                <DesignRangeInput
                  min={1}
                  max={20}
                  step={0.5}
                  value={bubble.borderAnimationSpeed}
                  onChange={(e) =>
                    onChange({ borderAnimationSpeed: Number(e.target.value) })
                  }
                />
              </label>
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={bubble.borderAnimated}
                  onChange={(e) => onChange({ borderAnimated: e.target.checked })}
                />
                <span>Loop border color animation</span>
              </label>
            </>
          )}
        </div>

        <div className="option-grid">
          <label>
            <span className="setting-desc">
              Left accent stripe{' '}
              <Hint text="Platform uses YouTube red or Twitch purple. Channel uses each channel's accent color. Custom, Gradient, and Rainbow paint the left edge yourself." />
            </span>
            <select
              className="select"
              style={{ width: '100%', marginTop: '4px' }}
              value={bubble.accentStripeMode}
              onChange={(e) =>
                onChange({
                  accentStripeMode: e.target
                    .value as BubbleDesignConfig['accentStripeMode']
                })
              }
            >
              <option value="none">None</option>
              <option value="platform">Platform Color (YT / TW)</option>
              <option value="channel">Channel Color</option>
              <option value="custom">Custom Color</option>
              <option value="gradient">Two-Color Gradient</option>
              <option value="rainbow">Animated Rainbow</option>
            </select>
          </label>
          {bubble.accentStripeMode !== 'none' && (
            <label className="range-row">
              <span>Stripe width: {bubble.accentStripeWidth}px</span>
              <DesignRangeInput
                min={1}
                max={24}
                value={bubble.accentStripeWidth}
                onChange={(e) => onChange({ accentStripeWidth: Number(e.target.value) })}
              />
            </label>
          )}
          {bubble.accentStripeMode !== 'none' && bubble.accentStripeMode !== 'rainbow' && (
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
          {bubble.accentStripeMode === 'gradient' && (
            <label>
              <span className="setting-desc">Stripe end color</span>
              <input
                type="color"
                className="color-input"
                value={bubble.accentStripeColor2}
                onChange={(e) => onChange({ accentStripeColor2: e.target.value })}
              />
            </label>
          )}
          {(bubble.accentStripeMode === 'gradient' ||
            bubble.accentStripeMode === 'rainbow') && (
            <>
              <label className="range-row">
                <span>Stripe loop speed: {bubble.accentStripeAnimationSpeed}s</span>
                <DesignRangeInput
                  min={1}
                  max={20}
                  step={0.5}
                  value={bubble.accentStripeAnimationSpeed}
                  onChange={(e) =>
                    onChange({ accentStripeAnimationSpeed: Number(e.target.value) })
                  }
                />
              </label>
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={bubble.accentStripeAnimated}
                  onChange={(e) => onChange({ accentStripeAnimated: e.target.checked })}
                />
                <span>Loop stripe color animation</span>
              </label>
            </>
          )}
        </div>

        <div className="option-grid">
          <label className="range-row">
            <span>Padding X: {bubble.paddingX}px</span>
            <DesignRangeInput
              min={2}
              max={28}
              value={bubble.paddingX}
              onChange={(e) => onChange({ paddingX: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Padding Y: {bubble.paddingY}px</span>
            <DesignRangeInput
              min={2}
              max={24}
              value={bubble.paddingY}
              onChange={(e) => onChange({ paddingY: Number(e.target.value) })}
            />
          </label>
          <label className="range-row">
            <span>Message gap: {bubble.gap}px</span>
            <DesignRangeInput
              min={0}
              max={24}
              value={bubble.gap}
              onChange={(e) => onChange({ gap: Number(e.target.value) })}
            />
          </label>
          <label className="inline-check" title="Adds a drop shadow behind each message bubble.">
            <input
              type="checkbox"
              checked={bubble.shadowEnabled}
              onChange={(e) => onChange({ shadowEnabled: e.target.checked })}
            />
            <span>Drop shadow</span>
          </label>
        </div>

        {bubble.shadowEnabled && (
          <div className="option-grid">
            <label>
              <span className="setting-desc">Shadow color</span>
              <input
                type="color"
                className="color-input"
                value={bubble.shadowColor}
                onChange={(e) => onChange({ shadowColor: e.target.value })}
              />
            </label>
            <label className="range-row">
              <span>Shadow blur: {bubble.shadowBlur}px</span>
              <DesignRangeInput
                min={0}
                max={40}
                value={bubble.shadowBlur}
                onChange={(e) => onChange({ shadowBlur: Number(e.target.value) })}
              />
            </label>
            <label className="range-row">
              <span>Shadow opacity: {Math.round(bubble.shadowOpacity * 100)}%</span>
              <DesignRangeInput
                min={0}
                max={100}
                value={Math.round(bubble.shadowOpacity * 100)}
                onChange={(e) => onChange({ shadowOpacity: Number(e.target.value) / 100 })}
              />
            </label>
            <label className="range-row">
              <span>Shadow X: {bubble.shadowOffsetX}px</span>
              <DesignRangeInput
                min={-30}
                max={30}
                value={bubble.shadowOffsetX}
                onChange={(e) => onChange({ shadowOffsetX: Number(e.target.value) })}
              />
            </label>
            <label className="range-row">
              <span>Shadow Y: {bubble.shadowOffsetY}px</span>
              <DesignRangeInput
                min={-30}
                max={30}
                value={bubble.shadowOffsetY}
                onChange={(e) => onChange({ shadowOffsetY: Number(e.target.value) })}
              />
            </label>
          </div>
        )}
      </div>

      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <h3>Username Pill</h3>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={bubble.metaBubbleEnabled}
              onChange={(e) => onChange({ metaBubbleEnabled: e.target.checked })}
            />
            <span>{bubble.metaBubbleEnabled ? 'Pill on' : 'Pill off'}</span>
          </label>
        </div>
        <p className="setting-desc studio-note">
          Styles the author row separately from the message card. Split Floating Author Pill always
          uses this pill. Inline and Stacked layouts show it only when the pill switch is on.
        </p>

        <div className="pill-control-section">
          <h4 className="pill-control-title">Surface</h4>
          <div className="pill-control-grid">
            <label className="pill-color-field">
              <span className="setting-desc">Pill background</span>
              <span className="pill-color-line">
                <input
                  type="color"
                  className="color-input pill-color-swatch"
                  value={bubble.metaBubbleBgColor}
                  onChange={(e) => onChange({ metaBubbleBgColor: e.target.value })}
                />
                <span className="pill-color-value">{bubble.metaBubbleBgColor}</span>
              </span>
            </label>
            <label className="range-row">
              <span>Pill opacity: {Math.round(bubble.metaBubbleBgOpacity * 100)}%</span>
              <DesignRangeInput
                min={0}
                max={100}
                value={Math.round(bubble.metaBubbleBgOpacity * 100)}
                onChange={(e) =>
                  onChange({ metaBubbleBgOpacity: Number(e.target.value) / 100 })
                }
              />
            </label>
            <label className="pill-color-field">
              <span className="setting-desc">Pill border color</span>
              <span className="pill-color-line">
                <input
                  type="color"
                  className="color-input pill-color-swatch"
                  value={bubble.metaBubbleBorderColor}
                  onChange={(e) => onChange({ metaBubbleBorderColor: e.target.value })}
                />
                <span className="pill-color-value">{bubble.metaBubbleBorderColor}</span>
              </span>
            </label>
            <label className="range-row">
              <span>Border opacity: {Math.round(bubble.metaBubbleBorderOpacity * 100)}%</span>
              <DesignRangeInput
                min={0}
                max={100}
                value={Math.round(bubble.metaBubbleBorderOpacity * 100)}
                onChange={(e) =>
                  onChange({ metaBubbleBorderOpacity: Number(e.target.value) / 100 })
                }
              />
            </label>
            <label className="range-row">
              <span>Border width: {bubble.metaBubbleBorderWidth}px</span>
              <DesignRangeInput
                min={0}
                max={6}
                value={bubble.metaBubbleBorderWidth}
                onChange={(e) =>
                  onChange({ metaBubbleBorderWidth: Number(e.target.value) })
                }
              />
            </label>
            <label className="range-row">
              <span>
                Link all corners: {bubble.metaBubbleRadius >= 999 ? 'full' : `${bubble.metaBubbleRadius}px`}
              </span>
              <DesignRangeInput
                min={0}
                max={40}
                value={Math.min(40, bubble.metaBubbleRadius)}
                onChange={(e) => {
                  const value = Number(e.target.value);
                  setAllMetaRadii(value >= 40 ? 999 : value);
                }}
              />
            </label>
            <label>
              <span className="setting-desc">
                Pill layer <Hint text="Front draws the username pill above the bubble surface. Behind tucks it under the message layer for a stamped look." />
              </span>
              <select
                className="select"
                style={{ width: '100%', marginTop: '4px' }}
                value={bubble.metaBubbleLayer}
                onChange={(e) =>
                  onChange({ metaBubbleLayer: e.target.value as 'behind' | 'front' })
                }
              >
                <option value="front">In front of bubble</option>
                <option value="behind">Behind bubble content</option>
              </select>
            </label>
          </div>
          <div className="pill-control-grid">
            <label className="range-row">
              <span>Top-left: {bubble.metaBubbleRadiusTopLeft}px</span>
              <DesignRangeInput
                min={0}
                max={999}
                value={bubble.metaBubbleRadiusTopLeft}
                onChange={(e) => onChange({ metaBubbleRadiusTopLeft: Number(e.target.value) })}
              />
            </label>
            <label className="range-row">
              <span>Top-right: {bubble.metaBubbleRadiusTopRight}px</span>
              <DesignRangeInput
                min={0}
                max={999}
                value={bubble.metaBubbleRadiusTopRight}
                onChange={(e) => onChange({ metaBubbleRadiusTopRight: Number(e.target.value) })}
              />
            </label>
            <label className="range-row">
              <span>Bottom-right: {bubble.metaBubbleRadiusBottomRight}px</span>
              <DesignRangeInput
                min={0}
                max={999}
                value={bubble.metaBubbleRadiusBottomRight}
                onChange={(e) =>
                  onChange({ metaBubbleRadiusBottomRight: Number(e.target.value) })
                }
              />
            </label>
            <label className="range-row">
              <span>Bottom-left: {bubble.metaBubbleRadiusBottomLeft}px</span>
              <DesignRangeInput
                min={0}
                max={999}
                value={bubble.metaBubbleRadiusBottomLeft}
                onChange={(e) =>
                  onChange({ metaBubbleRadiusBottomLeft: Number(e.target.value) })
                }
              />
            </label>
          </div>
        </div>

        <div className="pill-control-section">
          <h4 className="pill-control-title">Text &amp; spacing</h4>
          <div className="pill-control-grid">
            <label className="pill-color-field">
              <span className="setting-desc">
                Pill text color{' '}
                <Hint text="Colors the timestamp, channel tag, role tag, and fallback text. Individual author colors still win." />
              </span>
              <span className="pill-color-line">
                <input
                  type="color"
                  className="color-input pill-color-swatch"
                  value={bubble.metaBubbleTextColor}
                  onChange={(e) => onChange({ metaBubbleTextColor: e.target.value })}
                />
                <span className="pill-color-value">{bubble.metaBubbleTextColor}</span>
              </span>
            </label>
            <label className="range-row">
              <span>Item gap: {bubble.metaGap}px</span>
              <DesignRangeInput
                min={0}
                max={16}
                value={bubble.metaGap}
                onChange={(e) => onChange({ metaGap: Number(e.target.value) })}
              />
            </label>
            <label className="range-row">
              <span>Padding X: {bubble.metaBubblePaddingX}px</span>
              <DesignRangeInput
                min={0}
                max={24}
                value={bubble.metaBubblePaddingX}
                onChange={(e) =>
                  onChange({ metaBubblePaddingX: Number(e.target.value) })
                }
              />
            </label>
            <label className="range-row">
              <span>Padding Y: {bubble.metaBubblePaddingY}px</span>
              <DesignRangeInput
                min={0}
                max={16}
                value={bubble.metaBubblePaddingY}
                onChange={(e) =>
                  onChange({ metaBubblePaddingY: Number(e.target.value) })
                }
              />
            </label>
            <label className="inline-check pill-colon-toggle">
              <input
                type="checkbox"
                checked={bubble.metaShowColon}
                onChange={(e) => onChange({ metaShowColon: e.target.checked })}
              />
              <span>
                Show &quot;:&quot; after username{' '}
                <Hint text="Turns the colon after the author name on or off in the OBS overlay and pinned chat." />
              </span>
            </label>
            <label className="inline-check pill-colon-toggle">
              <input
                type="checkbox"
                checked={bubble.metaShowAtPrefix}
                onChange={(e) => onChange({ metaShowAtPrefix: e.target.checked })}
              />
              <span>
                Show &quot;@&quot; before YouTube usernames{' '}
                <Hint text="Adds or removes the YouTube handle prefix in the hub chat, pinned chat, and OBS overlay. Twitch names are unchanged." />
              </span>
            </label>
          </div>
        </div>

        <div className="pill-control-section">
          <h4 className="pill-control-title">Position &amp; rotation</h4>
          <div className="pill-control-grid">
            <label className="range-row">
              <span>
                Pill offset X: {bubble.metaBubbleOffsetX}px{' '}
                <Hint text="Moves the floating username pill left or right. Most visible with the Split Floating Author Pill layout." />
              </span>
              <DesignRangeInput
                min={-60}
                max={60}
                value={bubble.metaBubbleOffsetX}
                onChange={(e) =>
                  onChange({ metaBubbleOffsetX: Number(e.target.value) })
                }
              />
            </label>
            <label className="range-row">
              <span>Pill offset Y: {bubble.metaBubbleOffsetY}px</span>
              <DesignRangeInput
                min={-40}
                max={40}
                value={bubble.metaBubbleOffsetY}
                onChange={(e) =>
                  onChange({ metaBubbleOffsetY: Number(e.target.value) })
                }
              />
            </label>
            <label className="pill-field">
              <span className="setting-desc">
                Rotation pivot{' '}
                <Hint text="Chooses the point the pill rotates around. Left and right keep the pill anchored to that side." />
              </span>
              <select
                className="select"
                value={bubble.metaBubbleRotationOrigin}
                onChange={(e) =>
                  onChange({
                    metaBubbleRotationOrigin: e.target.value as 'left' | 'center' | 'right'
                  })
                }
              >
                <option value="left">Left edge</option>
                <option value="center">Center</option>
                <option value="right">Right edge</option>
              </select>
            </label>
          </div>

          <div className="pill-rotation-row">
            <label className="range-row pill-rotation-range">
              <span>
                Rotation: {bubble.metaBubbleRotation}&deg;{' '}
                <Hint text="Rotates the whole username pill, including its background, avatar, badge, and text. The custom username SVG keeps its own rotation control." />
              </span>
              <DesignRangeInput
                min={-180}
                max={180}
                value={bubble.metaBubbleRotation}
                onChange={(e) =>
                  onChange({ metaBubbleRotation: Number(e.target.value) })
                }
              />
            </label>
            <label className="pill-angle-field">
              <span className="setting-desc">Angle</span>
              <input
                type="number"
                className="input"
                min={-180}
                max={180}
                value={bubble.metaBubbleRotation}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  onChange({
                    metaBubbleRotation: Number.isFinite(next)
                      ? Math.max(-180, Math.min(180, next))
                      : 0
                  });
                }}
              />
            </label>
            <button
              type="button"
              className="pill-reset-btn"
              title="Reset the angle to 0 and the pivot to center"
              aria-label="Reset pill rotation"
              disabled={
                bubble.metaBubbleRotation === 0 &&
                bubble.metaBubbleRotationOrigin === 'center'
              }
              onClick={() =>
                onChange({
                  metaBubbleRotation: 0,
                  metaBubbleRotationOrigin: 'center'
                })
              }
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 12a8 8 0 1 1 2.3 5.7l1.5-1.5A6 6 0 1 0 6 12H3l4-4 4 4H8a4 4 0 1 1 4 4" />
              </svg>
              Reset
            </button>
          </div>

          <label className="inline-check pill-shadow-toggle">
            <input
              type="checkbox"
              checked={bubble.metaBubbleShadowEnabled}
              onChange={(e) =>
                onChange({ metaBubbleShadowEnabled: e.target.checked })
              }
            />
            <span>Pill shadow</span>
          </label>
        </div>

        {bubble.metaBubbleShadowEnabled && (
          <div className="pill-control-grid">
            <label className="range-row">
              <span>Shadow blur: {bubble.metaBubbleShadowBlur}px</span>
              <DesignRangeInput
                min={0}
                max={30}
                value={bubble.metaBubbleShadowBlur}
                onChange={(e) =>
                  onChange({ metaBubbleShadowBlur: Number(e.target.value) })
                }
              />
            </label>
            <label className="range-row">
              <span>Shadow opacity: {Math.round(bubble.metaBubbleShadowOpacity * 100)}%</span>
              <DesignRangeInput
                min={0}
                max={100}
                value={Math.round(bubble.metaBubbleShadowOpacity * 100)}
                onChange={(e) =>
                  onChange({ metaBubbleShadowOpacity: Number(e.target.value) / 100 })
                }
              />
            </label>
          </div>
        )}

        <button
          type="button"
          className="btn"
          style={{ marginTop: '6px', alignSelf: 'flex-start' }}
          onClick={() => setShowAdvancedMeta((open) => !open)}
        >
          {showAdvancedMeta
            ? 'Hide username SVG'
            : bubble.metaSvgEnabled
              ? 'Show username SVG (active)'
              : 'Add username SVG artwork'}
        </button>
      </div>

      <BubbleSvgEditor bubble={bubble} onChange={onChange} />
      {showAdvancedMeta && <MetaSvgEditor bubble={bubble} onChange={onChange} />}
    </div>
  );
};
