export interface CssPreset {
  id: string;
  label: string;
  css: string;
}

export const OBS_CSS_PRESETS: CssPreset[] = [
  {
    id: 'broadcast-pill',
    label: 'Broadcast Dark Card',
    css: `:root {
  --chummy-font: 'Plus Jakarta Sans', 'Segoe UI', sans-serif;
  --chummy-font-size: 15px;
  --chummy-line-height: 1.4;
  --chummy-msg-bg: rgba(14, 17, 22, 0.86);
  --chummy-msg-border: rgba(255, 255, 255, 0.14);
  --chummy-msg-radius: 8px;
  --chummy-msg-padding: 8px 12px;
  --chummy-msg-gap: 8px;
  --chummy-text-color: #f3f4f6;
  --chummy-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
}`
  },
  {
    id: 'shadow-text',
    label: 'Text Outline (No Box)',
    css: `:root {
  --chummy-font: 'Plus Jakarta Sans', 'Segoe UI', sans-serif;
  --chummy-font-size: 18px;
  --chummy-msg-bg: transparent;
  --chummy-msg-border: transparent;
  --chummy-msg-padding: 2px 4px;
  --chummy-msg-gap: 6px;
  --chummy-shadow: none;
  --chummy-text-color: #ffffff;
}
.chummy-message {
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.85);
}`
  },
  {
    id: 'platform-stripe',
    label: 'Platform Accent Edge',
    css: `:root {
  --chummy-msg-bg: rgba(16, 20, 28, 0.9);
  --chummy-msg-border: rgba(255, 255, 255, 0.08);
  --chummy-msg-radius: 4px;
}
.chummy-message[data-platform="youtube"] {
  border-left: 4px solid #dc2626;
}
.chummy-message[data-platform="twitch"] {
  border-left: 4px solid #7c3aed;
}`
  },
  {
    id: 'compact-hud',
    label: 'Compact HUD',
    css: `:root {
  --chummy-font-size: 13px;
  --chummy-msg-bg: rgba(9, 11, 15, 0.78);
  --chummy-msg-radius: 4px;
  --chummy-msg-padding: 5px 9px;
  --chummy-msg-gap: 4px;
}
.chummy-channel-tag {
  font-size: 10px;
}`
  }
];
