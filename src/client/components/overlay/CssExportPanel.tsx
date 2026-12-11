import React from 'react';

interface CssExportPanelProps {
  compiledCss: string;
  extraCss: string;
  fullCss: string;
  onExtraCssChange: (css: string) => void;
  onCopyFullCss: () => void;
  onResetDesign: () => void;
}

export const CssExportPanel: React.FC<CssExportPanelProps> = ({
  compiledCss,
  extraCss,
  fullCss,
  onExtraCssChange,
  onCopyFullCss,
  onResetDesign
}) => {
  return (
    <div className="studio-section-stack">
      <div className="studio-card">
        <div className="rail-title-row" style={{ marginBottom: 0 }}>
          <h3>Extra Custom CSS Overrides</h3>
          <div className="toggle-group">
            <button type="button" className="btn" onClick={onResetDesign}>
              Reset Design
            </button>
            <button type="button" className="btn btn-primary" onClick={onCopyFullCss}>
              Copy Full CSS for OBS
            </button>
          </div>
        </div>
        <p className="setting-desc" style={{ margin: 0 }}>
          Write any manual CSS rules here. They append after the visual designer rules and are included in /overlay and Copy Full CSS.
        </p>
        <textarea
          aria-label="Extra Custom CSS Editor"
          className="css-textarea"
          style={{ minHeight: '140px' }}
          placeholder="/* Optional manual overrides, e.g. .chummy-message[data-channel='@MyYT'] { ... } */"
          value={extraCss}
          onChange={(e) => onExtraCssChange(e.target.value)}
          spellCheck={false}
        />
      </div>

      <div className="studio-card">
        <h3>Generated OBS CSS (Read-Only Output)</h3>
        <textarea
          aria-label="Generated OBS CSS Output"
          className="css-textarea"
          style={{ minHeight: '220px' }}
          readOnly
          value={fullCss || compiledCss}
          spellCheck={false}
        />
        <ul className="selector-cheatsheet">
          <li>.chummy-overlay, .chummy-message, .chummy-meta, .chummy-author, .chummy-text</li>
          <li>.chummy-message::before (speech tail), .chummy-message::after (vector ornament)</li>
          <li>.chummy-message[data-platform=&quot;youtube&quot;] / [data-platform=&quot;twitch&quot;]</li>
          <li>.chummy-message[data-event-type=&quot;superchat&quot;] / [data-channel=&quot;...&quot;]</li>
        </ul>
      </div>
    </div>
  );
};
