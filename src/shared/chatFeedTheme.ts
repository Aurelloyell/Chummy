import { hexToRgba } from './appearancePresets.js';
import {
  ChatFeedEnterAnimation,
  ChatFeedFontPreset,
  ChatFeedPopupSettings,
  ChatFeedProfile
} from './types.js';

export interface ChatFeedCssOptions {
  /** Tauri frameless windows paint their background transparently. */
  transparent?: boolean;
  /** Adds the inset drag/close chrome used by the floating Tauri popup. */
  tauri?: boolean;
}

const FEED_FONT_STACKS: Record<ChatFeedFontPreset, string> = {
  sans: "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif",
  rounded: "'Nunito', 'Segoe UI', system-ui, sans-serif",
  mono: "'IBM Plex Mono', Consolas, monospace",
  serif: "Georgia, 'Times New Roman', serif",
  pixel: "'Courier New', 'Lucida Console', monospace"
};

function isLightHex(hex: string): boolean {
  const normalized = hex.trim().replace('#', '');
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((c) => c + c)
          .join('')
      : normalized;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  if (![r, g, b].every(Number.isFinite)) return false;
  return (r * 299 + g * 587 + b * 114) / 1000 > 150;
}

function inkFor(hex: string): string {
  return isLightHex(hex) ? '#0e1116' : '#ffffff';
}

function enterAnimationCss(
  animation: ChatFeedEnterAnimation,
  durationMs: number
): string {
  if (animation === 'none') return '';
  const keyframes: Record<Exclude<ChatFeedEnterAnimation, 'none'>, string> = {
    fade: `@keyframes feed-row-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}`,
    'slide-up': `@keyframes feed-row-slide-up {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: none; }
}`,
    pop: `@keyframes feed-row-pop {
  0% { opacity: 0; transform: scale(0.94); }
  60% { transform: scale(1.02); }
  100% { opacity: 1; transform: none; }
}`
  };
  const name = animation;
  return `${keyframes[name]}
.feed-row.is-new {
  animation: feed-row-${name} ${durationMs}ms ease both;
}
@media (prefers-reduced-motion: reduce) {
  .feed-row.is-new {
    animation: none !important;
  }
}`;
}

/**
 * CSS for the standalone /feed chat-feed monitor popup. Controls are inset
 * from the window border so the frameless resize border never covers the
 * close button, and the reveal state makes a fully transparent popup locatable.
 */
export function buildChatFeedCss(
  settings: ChatFeedPopupSettings,
  options: ChatFeedCssOptions = {}
): string {
  const transparent = Boolean(options.transparent);
  const accent = settings.accentColor;
  const borderWidth = Math.max(0, Math.min(12, Math.round(settings.borderWidth)));
  const borderColor = hexToRgba(settings.borderColor, settings.borderOpacity);
  const cornerRadius = Math.max(0, Math.min(32, Math.round(settings.cornerRadius)));
  const backgroundLayer = hexToRgba(settings.backgroundColor, settings.backgroundOpacity);
  const contentOpacity =
    typeof settings.contentOpacity === 'number' && Number.isFinite(settings.contentOpacity)
      ? Math.max(0, Math.min(1, settings.contentOpacity))
      : 1;
  const fontSize = Math.max(9, Math.min(28, Math.round(settings.fontSize)));
  const muted = hexToRgba(settings.textColor, 0.68);
  const wash = transparent
    ? 'none'
    : `radial-gradient(120% 82% at 50% -12%, ${hexToRgba(accent, 0.16)}, transparent 62%), linear-gradient(165deg, #1a212b 0%, #0b0f15 100%)`;

  const fontStack = FEED_FONT_STACKS[settings.fontPreset] ?? FEED_FONT_STACKS.sans;
  const messageStyle = settings.messageStyle;
  const messageColor = settings.messageColor;
  const messageBg = hexToRgba(messageColor, settings.messageOpacity);
  const messageBorder = hexToRgba(
    settings.messageBorderColor,
    settings.messageBorderOpacity
  );
  const messageBorderWidth = Math.max(
    0,
    Math.min(8, Math.round(settings.messageBorderWidth))
  );
  let rowRadius = Math.max(0, Math.min(32, Math.round(settings.messageCornerRadius)));
  let rowBackground = messageBg;
  let rowBorder = `${messageBorderWidth}px solid ${messageBorder}`;
  let rowExtraCss = '';
  if (messageStyle === 'bubbles') {
    rowRadius = Math.max(14, rowRadius);
    rowExtraCss = `  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
  border-left: 3px solid ${hexToRgba(accent, 0.75)};
`;
  } else if (messageStyle === 'plain') {
    rowRadius = 0;
    rowBackground = 'transparent';
    rowBorder = '0 solid transparent';
    rowExtraCss = `  border-bottom: ${messageBorderWidth}px solid ${messageBorder};
`;
  } else if (messageStyle === 'glass') {
    const blur = Math.max(6, Math.round(settings.backdropBlur || 0));
    rowExtraCss = `  backdrop-filter: blur(${blur}px);
  -webkit-backdrop-filter: blur(${blur}px);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09);
`;
  }
  const eventBackground = hexToRgba(
    messageColor,
    Math.min(1, settings.messageOpacity * 1.8 + 0.015)
  );
  const eventCss = settings.highlightEvents
    ? `.feed-row.is-event {
  border-left: 3px solid var(--feed-row-accent, ${hexToRgba(accent, 0.95)});
  background: ${eventBackground};
}
`
    : '';
  const keywordCss = `.feed-row.is-keyword {
  border-color: ${hexToRgba(accent, 0.72)};
}
.feed-row.is-mention {
  box-shadow: 0 0 0 1px ${hexToRgba(accent, 0.65)};
}
.feed-keyword {
  padding: 0 2px;
  border-radius: 3px;
  background: ${hexToRgba(accent, 0.32)};
  color: inherit;
  font-weight: 800;
}
.feed-author.is-keyword {
  color: ${accent};
}
`;
  const splitCss = `.feed-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
}
#chummy-feed.is-split {
  overflow: hidden;
}
.feed-column {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid ${hexToRgba(settings.textColor, 0.14)};
  border-radius: ${Math.min(16, cornerRadius)}px;
  background: ${hexToRgba(settings.backgroundColor, Math.min(0.5, settings.backgroundOpacity))};
}
.feed-column-head {
  flex: 0 0 auto;
  padding: 5px 8px;
  border-bottom: 1px solid ${hexToRgba(settings.textColor, 0.14)};
  color: ${hexToRgba(settings.textColor, 0.82)};
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.feed-column-list {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: ${Math.max(0, Math.min(24, Math.round(settings.messageGap)))}px;
  min-height: 0;
  padding: 6px;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: ${hexToRgba(accent, 0.45)} transparent;
}
.feed-column-empty {
  margin: auto;
  padding: 12px 6px;
  color: ${muted};
  font-size: 0.86em;
  text-align: center;
}
@media (max-width: 280px) {
  .feed-split {
    gap: 4px;
  }
  .feed-column-head {
    padding: 4px;
    font-size: 9px;
  }
  .feed-column-list {
    padding: 4px;
  }
}
`;
  const ghostBlurDisable =
    settings.backdropBlur > 0 || settings.messageStyle === 'glass'
      ? `  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
`
      : '';
  const ghostCss = `body.feed-ghost {
  background-color: transparent !important;
  background-image: none !important;
}
body.feed-ghost::before {
  background: transparent !important;
${ghostBlurDisable}}
body.feed-ghost::after {
  border-color: transparent !important;
}
body.feed-ghost #chummy-feed {
  padding: 8px;
  opacity: 0.58;
  transition: opacity 160ms ease;
}
body.feed-ghost:hover #chummy-feed {
  opacity: 0.96;
}
body.feed-ghost .feed-avatar,
body.feed-ghost .feed-badge,
body.feed-ghost .feed-time,
body.feed-ghost .feed-platform,
body.feed-ghost .feed-channel,
body.feed-ghost .feed-role {
  display: none;
}
body.feed-ghost .feed-row {
  padding: 2px 4px;
  border-color: transparent !important;
  background: transparent !important;
  box-shadow: none !important;
${ghostBlurDisable}}
body.feed-ghost .chummy-feed-chrome {
  opacity: 0;
  pointer-events: none;
}
body.feed-ghost:hover .chummy-feed-chrome {
  opacity: 0.55;
  pointer-events: auto;
}
`;
  const bodyBackdropCss =
    settings.backdropBlur > 0
      ? `  backdrop-filter: blur(${Math.round(settings.backdropBlur)}px);
  -webkit-backdrop-filter: blur(${Math.round(settings.backdropBlur)}px);
`
      : '';
  const avatarSize = Math.max(12, Math.min(64, Math.round(settings.avatarSize)));
  const avatarRadius = Math.max(0, Math.min(32, Math.round(settings.avatarRadius)));
  const avatarInitialSize = Math.max(9, Math.round(avatarSize * 0.42));
  const chromeOpacity = Math.max(0, Math.min(1, settings.chromeOpacity));
  const accentInk = inkFor(accent);
  const colorScheme = isLightHex(settings.backgroundColor) ? 'light' : 'dark';
  const reducedMotionCss = enterAnimationCss(
    settings.enterAnimation,
    Math.max(60, Math.min(1500, Math.round(settings.animationDurationMs)))
  );

  return `/* Chummy chat feed monitor */
html, body {
  margin: 0 !important;
  padding: 0 !important;
  width: 100% !important;
  height: 100% !important;
  background: transparent !important;
  overflow: hidden !important;
}
body {
  position: relative;
  color-scheme: ${colorScheme};
  font-family: ${fontStack};
  color: ${settings.textColor};
  background-color: ${transparent ? 'transparent' : '#0b0f15'} !important;
  background-image: ${wash} !important;
  background-repeat: no-repeat !important;
  background-size: 100% 100% !important;
  border-radius: ${cornerRadius}px;
}
body::before {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 0;
  border-radius: ${cornerRadius}px;
  background: ${backgroundLayer};
${bodyBackdropCss}  pointer-events: none;
}
body::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 9000;
  box-sizing: border-box;
  border: ${borderWidth}px solid ${borderColor};
  border-radius: ${cornerRadius}px;
  pointer-events: none;
}
#chummy-feed {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: ${Math.max(0, Math.min(24, Math.round(settings.messageGap)))}px;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  padding: 12px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: ${hexToRgba(accent, 0.45)} transparent;
  opacity: ${contentOpacity};
}
body.feed-tauri #chummy-feed {
  padding-top: 54px;
}
#chummy-feed::-webkit-scrollbar {
  width: 6px;
}
#chummy-feed::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: ${hexToRgba(accent, 0.4)};
}
.feed-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  flex: 0 0 auto;
  padding: ${Math.max(0, Math.min(24, Math.round(settings.messagePaddingY)))}px ${Math.max(2, Math.min(32, Math.round(settings.messagePaddingX)))}px;
  border: ${rowBorder};
  border-radius: ${rowRadius}px;
  background: ${rowBackground};
  font-size: ${fontSize}px;
  line-height: 1.4;
  overflow-wrap: anywhere;
${rowExtraCss}}
.feed-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 auto;
  min-width: 0;
}
.feed-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: ${avatarSize}px;
  height: ${avatarSize}px;
  border-radius: ${avatarRadius}px;
  overflow: hidden;
  background: ${hexToRgba(accent, 0.2)};
  color: ${accent};
  font-size: ${avatarInitialSize}px;
  font-weight: 800;
  line-height: 1;
  user-select: none;
}
.feed-avatar img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
${eventCss}${keywordCss}${splitCss}${ghostCss}.feed-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 0.82em;
  color: ${muted};
}
.feed-time {
  font-family: 'IBM Plex Mono', Consolas, monospace;
  font-size: 0.9em;
  opacity: 0.78;
}
.feed-platform {
  display: inline-flex;
  align-items: center;
  padding: 0 4px;
  border-radius: 3px;
  color: #ffffff;
  font-size: 0.72em;
  font-weight: 800;
  letter-spacing: 0.03em;
}
.feed-platform[data-platform="youtube"] {
  background: #dc2626;
}
.feed-platform[data-platform="twitch"] {
  background: #7c3aed;
}
.feed-channel {
  padding: 0 5px;
  border-radius: 4px;
  background: ${hexToRgba(settings.textColor, 0.12)};
  color: ${hexToRgba(settings.textColor, 0.82)};
  font-size: 0.78em;
}
.feed-role {
  padding: 0 4px;
  border-radius: 3px;
  background: ${hexToRgba(accent, 0.2)};
  color: ${accent};
  font-size: 0.72em;
  font-weight: 800;
  text-transform: uppercase;
}
.feed-badge {
  width: auto;
  height: 1.1em;
  max-width: 2.4em;
  border-radius: 2px;
  object-fit: contain;
  vertical-align: middle;
}
.feed-author {
  font-weight: 700;
}
.feed-amount {
  padding: 0 5px;
  border-radius: 3px;
  background: ${hexToRgba(accent, 0.92)};
  color: ${accentInk};
  font-weight: 800;
}
.feed-text {
  color: ${settings.textColor};
  word-break: break-word;
}
.feed-emote {
  height: 1.35em;
  width: auto;
  margin: 0 1px;
  vertical-align: middle;
}
.feed-empty {
  margin: auto;
  padding: 18px;
  color: ${muted};
  font-size: 0.92em;
  line-height: 1.5;
  text-align: center;
}
${reducedMotionCss}
.chummy-feed-chrome {
  position: fixed;
  top: 10px;
  left: 10px;
  right: 10px;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 32px;
  padding: 3px 4px 3px 10px;
  border: 1px solid ${hexToRgba(settings.textColor, 0.14)};
  border-radius: 8px;
  background: ${hexToRgba(settings.backgroundColor, 0.88)};
  color: ${hexToRgba(settings.textColor, 0.82)};
  font: 700 10px 'Segoe UI', sans-serif;
  letter-spacing: 0.04em;
  pointer-events: auto;
  opacity: ${chromeOpacity};
  transition: opacity 140ms ease;
  user-select: none;
}
.chummy-feed-chrome:hover,
.chummy-feed-chrome:focus-within {
  opacity: 1;
}
.chummy-feed-drag {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  height: 26px;
  min-width: 0;
  overflow: hidden;
  color: ${hexToRgba(accent, 0.95)};
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: grab;
  touch-action: none;
}
.chummy-feed-drag:active {
  cursor: grabbing;
}
.chummy-feed-actions {
  position: relative;
  z-index: 10001;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  pointer-events: auto;
}
.chummy-feed-actions button {
  min-width: 32px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid ${hexToRgba(settings.textColor, 0.22)};
  border-radius: 6px;
  background: ${hexToRgba(settings.backgroundColor, 0.94)};
  color: ${settings.textColor};
  font: 700 11px/1 'Segoe UI', sans-serif;
  cursor: pointer;
  pointer-events: auto;
}
.chummy-feed-actions button:hover {
  border-color: ${accent};
  color: ${accent};
}
.chummy-feed-actions button[aria-pressed="true"] {
  border-color: ${accent};
  color: ${accent};
  background: ${hexToRgba(settings.backgroundColor, 0.98)};
  box-shadow: 0 0 0 1px ${hexToRgba(accent, 0.35)};
}
.chummy-feed-actions button[data-feed-action="close"] {
  min-width: 34px;
}
body:not(.feed-tauri) .chummy-feed-chrome {
  display: none;
}
body.feed-locked,
body.feed-locked * {
  pointer-events: none !important;
}
body.feed-locked .chummy-feed-chrome {
  opacity: 0 !important;
  cursor: default;
}
body.feed-locked .chummy-feed-drag,
body.feed-locked .chummy-feed-drag:active {
  cursor: default;
  color: ${hexToRgba(settings.textColor, 0.55)};
}
body.feed-locked .chummy-feed-actions button {
  opacity: 0.55;
}
/* Locator state used by the global find/summon shortcut. */
body.chummy-feed-reveal::before {
  background: ${hexToRgba(settings.backgroundColor, 0.94)} !important;
}
body.chummy-feed-reveal::after {
  z-index: 9999;
  border: 3px solid ${accent} !important;
  box-shadow:
    0 0 0 4px ${hexToRgba(accent, 0.32)},
    inset 0 0 0 1px rgba(255, 255, 255, 0.45);
}
body.chummy-feed-reveal #chummy-feed {
  opacity: 1 !important;
}
body.chummy-feed-reveal .chummy-feed-chrome {
  opacity: 1 !important;
}
`;
}

export function buildChatFeedProfileCssMap(
  profiles: readonly ChatFeedProfile[],
  options: ChatFeedCssOptions = {}
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const profile of profiles) {
    map[profile.id] = buildChatFeedCss(profile.settings, options);
  }
  return map;
}
