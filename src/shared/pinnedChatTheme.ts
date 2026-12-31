import { hexToRgba } from './appearancePresets.js';
import { PinnedChatSettings } from './types.js';

export interface PinnedChatCssOptions {
  /** Tauri transparent windows show the desktop through the colour layers. */
  transparent?: boolean;
  /** Adds the hover drag bar used by the frameless Tauri window. */
  tauri?: boolean;
}

/**
 * Surface-only CSS for the /pin standalone renderer. Message styling comes from
 * compileOverlayDesignCss(), so pinned chat follows every Overlay Studio setting.
 * This sheet only layers the pinned background, compact spacing, scrollbars and
 * the optional Tauri window chrome on top.
 */
export function buildPinnedChatCss(
  settings: PinnedChatSettings,
  options: PinnedChatCssOptions = {}
): string {
  const transparent = Boolean(options.transparent);
  const tauri = Boolean(options.tauri);
  const accent = settings.accentColor;
  const borderWidth = Math.max(0, Math.min(12, Math.round(settings.borderWidth)));
  const borderColor = hexToRgba(settings.borderColor, settings.borderOpacity);
  const cornerRadius = Math.max(0, Math.min(32, Math.round(settings.cornerRadius)));
  const windowLayer = hexToRgba(settings.backgroundColor, settings.backgroundOpacity);
  const chatLayer = hexToRgba(settings.chatColor, settings.chatOpacity);
  const chatContentOpacity =
    typeof settings.chatContentOpacity === 'number' && Number.isFinite(settings.chatContentOpacity)
      ? Math.max(0, Math.min(1, settings.chatContentOpacity))
      : 1;
  const wash = transparent
    ? 'none'
    : `radial-gradient(120% 82% at 50% -12%, ${hexToRgba(accent, settings.seamless ? 0.12 : 0.18)}, transparent 62%), linear-gradient(165deg, #1a212b 0%, #0b0f15 100%)`;
  const horizontalPadding = settings.seamless ? 4 : 8;
  const verticalPadding = settings.seamless ? 3 : 7;

  return `/* Chummy pinned chat surface */
html, body {
  margin: 0 !important;
  padding: 0 !important;
  width: 100% !important;
  height: 100% !important;
  background: transparent !important;
  overflow: hidden !important;
}
body {
  background-color: ${transparent ? 'transparent' : '#0b0f15'} !important;
  background-image: ${wash} !important;
  background-repeat: no-repeat !important;
  background-size: 100% 100% !important;
}
body::before {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 0;
  border-radius: ${cornerRadius}px;
  background: ${windowLayer};
  pointer-events: none;
}
body::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 9998;
  box-sizing: border-box;
  border: ${borderWidth}px solid ${borderColor};
  border-radius: ${cornerRadius}px;
  pointer-events: none;
}
body .chummy-overlay {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  padding: ${tauri ? '24px' : '8px'} ${horizontalPadding}px ${horizontalPadding}px;
  gap: ${settings.seamless ? 2 : 6}px;
  justify-content: flex-start !important;
  border-radius: ${cornerRadius}px;
  overflow-x: hidden;
  overflow-y: auto;
  background: ${chatLayer};
  opacity: ${chatContentOpacity};
  scrollbar-width: none;
  -ms-overflow-style: none;
  overscroll-behavior: contain;
}
body .chummy-overlay::-webkit-scrollbar {
  width: 0;
  height: 0;
  display: none;
}
body .chummy-overlay .chummy-message {
  font-size: ${settings.fontSize}px;
  margin-bottom: ${settings.seamless ? 0 : 1}px;
}
body.pin-seamless .chummy-message {
  background: transparent !important;
  border-color: transparent !important;
  box-shadow: none !important;
  padding: ${verticalPadding}px ${horizontalPadding}px !important;
  border-radius: 0 !important;
  border-left-width: 0 !important;
}
body.pin-seamless .chummy-message .chummy-fill-layer,
body.pin-seamless .chummy-message .chummy-border-ring,
body.pin-seamless .chummy-message .chummy-bubble-art,
body.pin-seamless .chummy-message .chummy-accent-stripe {
  display: none !important;
}
body.pin-seamless .chummy-message[data-event-type]:not([data-event-type="chat"]) {
  border-left: 3px solid var(--chummy-highlight-color, ${accent}) !important;
  background: rgba(255, 255, 255, 0.05) !important;
  padding-left: ${Math.max(horizontalPadding, 8)}px !important;
}
body.pin-seamless .chummy-message.is-exiting {
  overflow: hidden;
}
/* Corner resize grips stay invisible until the pinned window is hovered. */
body .chummy-pin-handle {
  position: fixed;
  z-index: 10000;
  width: 20px;
  height: 20px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 140ms ease;
  touch-action: none;
}
body .chummy-pin-handle::after {
  content: "";
  position: absolute;
  width: 11px;
  height: 11px;
  box-sizing: border-box;
  border: 2px solid ${hexToRgba(accent, 0.92)};
  border-radius: 3px;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.45));
}
body .chummy-pin-handle[data-pin-resize="NorthWest"] { top: 2px; left: 2px; cursor: nwse-resize; }
body .chummy-pin-handle[data-pin-resize="NorthEast"] { top: 2px; right: 2px; cursor: nesw-resize; }
body .chummy-pin-handle[data-pin-resize="SouthWest"] { bottom: 2px; left: 2px; cursor: nesw-resize; }
body .chummy-pin-handle[data-pin-resize="SouthEast"] { bottom: 2px; right: 2px; cursor: nwse-resize; }
body .chummy-pin-handle[data-pin-resize="NorthWest"]::after { top: 4px; left: 4px; border-right: 0; border-bottom: 0; }
body .chummy-pin-handle[data-pin-resize="NorthEast"]::after { top: 4px; right: 4px; border-left: 0; border-bottom: 0; }
body .chummy-pin-handle[data-pin-resize="SouthWest"]::after { bottom: 4px; left: 4px; border-right: 0; border-top: 0; }
body .chummy-pin-handle[data-pin-resize="SouthEast"]::after { bottom: 4px; right: 4px; border-left: 0; border-top: 0; }
body:hover .chummy-pin-handle {
  opacity: 1;
  pointer-events: auto;
}
body.pin-locked .chummy-pin-handle,
body.pin-locked:hover .chummy-pin-handle {
  opacity: 0 !important;
  visibility: hidden;
  pointer-events: none !important;
}
body.pin-locked,
body.pin-locked * {
  pointer-events: none !important;
}
body .chummy-tauri-bar {
  position: fixed;
  top: 10px;
  left: 10px;
  right: 10px;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 32px;
  padding: 3px 4px 3px 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 8px;
  background: rgba(11, 15, 21, 0.82);
  opacity: 0;
  pointer-events: auto;
  transition: opacity 140ms ease;
  color: #cbd5e1;
  font: 600 10px var(--chummy-font, 'Segoe UI', sans-serif);
  letter-spacing: 0.04em;
  user-select: none;
  cursor: grab;
}
body .chummy-tauri-bar:hover,
body .chummy-tauri-bar:focus-within {
  opacity: 1;
  background: linear-gradient(180deg, rgba(11, 15, 21, 0.94), rgba(11, 15, 21, 0.78));
}
.chummy-tauri-grip {
  flex: 1 1 auto;
  height: 100%;
  display: flex;
  align-items: center;
  cursor: grab;
  touch-action: none;
}
.chummy-tauri-grip:active {
  cursor: grabbing;
}
.chummy-tauri-grip::before {
  content: "CHUMMY PIN  ·  DRAG";
  color: ${hexToRgba(accent, 0.92)};
}
.chummy-tauri-actions {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  pointer-events: auto;
}
body .chummy-tauri-actions button {
  min-width: 30px;
  height: 26px;
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 6px;
  background: rgba(11, 15, 21, 0.9);
  color: #e2e8f0;
  font: 700 11px/1 'Segoe UI', sans-serif;
  cursor: pointer;
  pointer-events: auto;
}
body .chummy-tauri-actions button[data-pin-action="close"] {
  min-width: 34px;
}
body .chummy-tauri-actions button:hover {
  border-color: ${accent};
  color: ${accent};
}
body .chummy-tauri-actions button[aria-pressed="true"] {
  border-color: ${accent};
  color: ${accent};
  background: rgba(11, 15, 21, 0.94);
  box-shadow: 0 0 0 1px ${hexToRgba(accent, 0.35)};
}
body .chummy-tauri-actions button[aria-pressed="true"]::before {
  content: "";
  display: inline-block;
  width: 5px;
  height: 5px;
  margin-right: 4px;
  border-radius: 50%;
  background: currentColor;
  vertical-align: 1px;
}
/* Locator state used by the find pinned chat shortcut. */
body.chummy-pin-reveal::before {
  background: ${hexToRgba(settings.backgroundColor, 0.94)} !important;
}
body.chummy-pin-reveal::after {
  z-index: 9999;
  border: 3px solid ${accent} !important;
  box-shadow:
    0 0 0 4px ${hexToRgba(accent, 0.32)},
    inset 0 0 0 1px rgba(255, 255, 255, 0.45);
}
body.chummy-pin-reveal .chummy-overlay {
  opacity: 1 !important;
}
body.chummy-pin-reveal .chummy-tauri-bar {
  opacity: 1 !important;
}
body.pin-locked .chummy-tauri-bar {
  cursor: default;
}
body.pin-locked .chummy-tauri-grip {
  cursor: default;
  pointer-events: none;
}
body.pin-locked .chummy-tauri-grip:active {
  cursor: default;
}
body.pin-locked .chummy-tauri-grip::before {
  content: "CHUMMY PIN  ·  LOCKED";
  color: #94a3b8;
}`;
}
