# Chummy: Multi-Channel YouTube & Twitch Chat Combiner

Combine chat from **multiple YouTube channels** and **multiple Twitch channels** into one unified feed and an OBS Browser Source overlay, with **zero sign-in required**.

## Features
- **No Sign-In Required:** Reads public YouTube live chat (via InnerTube) and Twitch chat (via anonymous IRC) with no OAuth login or API keys.
- **Multiple YouTube Accounts Simultaneously:** Add as many YouTube `@handle`, channel URL, or live URL entries as you want alongside Twitch channels.
- **Auto-Detect & Auto-Select Live Channels:** Periodically checks enabled channels, detects when any channel goes live, and automatically selects it into the combined chat.
- **Toggle ON/OFF & Manual Selection (Streaming or Offline):** Turn any channel completely ON or OFF, or toggle **In Chat** at any time whether the channel is live or offline.
- **Visual OBS Studio Overlay & Custom CSS Designer:**
  - 8 themes (`Broadcast Dark`, `Classic Stream`, `Speech Bubbles`, `Outline`, `Neon Edge`, `Light Cards`, `Pixel Arcade`, `Split Author Pill`).
  - **Text Bubble Designer:** inline/stacked/split-pill layouts, speech bubble tails, independent 4-corner radii, solid/gradient fills, backdrop blur, borders, and platform/channel accent stripes.
  - **Custom Vector Design Placement:** built-in SVG ornaments or custom `.svg` upload/paste with interactive corner/edge anchoring, X/Y offset, size, rotation, opacity, tint color, and per-platform/highlight targeting.
  - **In & Out Animation Studio:** 10 entrance animations (`Bounce`, `3D Flip`, `Zoom Blur`, `Pop`, `Slides`, `Fade`), 9 exit animations (`Blur Dissolve`, `Shrink`, `3D Flip Out`, `Slides`, `Fade`), timed auto-exit after N seconds, custom duration/distance/easing, burst stagger delay, smooth height collapse, and customizable Super Chat/Cheer/Sub attention effects (`Shimmer Light Sweep`, `Double Bounce Pop`, `Glow Flash`, `Border Pulse`, `Animated Prism Edge`) with repeat count, speed, intensity, and bubble tinting.
  - **Who's Chatting (Role & Custom User Styling):** Independently show/hide or style `Streamer / Host`, `Moderator`, `VIP`, `Subscriber / Member`, and `Regular Viewer` messages with custom role label chips, username colors, bubble fills, borders, text colors, and message scale. Add as many **Custom Users** as you like to give one specific username its own colors, bubble, border, tag, scale, or visibility override (optionally limited to YouTube or Twitch); matching is case-insensitive and a custom user rule wins over the role rule.
  - **Type & Badges Studio:** Fine-tune typography with font weight, line height, letter spacing, text case, alignment, text color, multi-direction text outline width/color, and drop-shadow color, opacity, blur, and X/Y offsets. Style usernames independently with bold, italic, underline, and size scale. Style badges and metadata with badge scale, square/rounded/pill/circle shapes, text and background colors, background opacity, badge spacing, platform badge scale/text color, channel tag colors/opacity, and timestamp color/size — all live-previewed and sanitized.
  - **Twitch 7TV / BTTV / FFZ Emotes & Clutter Filters:** hide bot accounts and `!` commands, configure avatars (with fallback initials), timestamps, and copy the compiled CSS straight into OBS Studio.
- **Pinned Chat Everywhere:**
  - Standalone `/pin` page shares the Overlay Studio renderer. Roles, Custom Users, typography, colors, borders, highlights, filters and visibility all apply there too.
  - Pinned settings (font size, colors, window/chat area/chat content opacity, seamless mode, window border thickness/color/opacity and corner radius) preview live while you drag sliders. Cancel reverts; Save persists.
  - Browser pinned chat opens in Document Picture-in-Picture or a normal popup.
  - Resize from any corner while the pinned chat is hovered; the corner grips stay invisible until hover and fade away when not hovered. Lock the position and size with the lock button or the default `Ctrl+Alt+L` shortcut: locking hides the corner grips, blocks mouse dragging/resizing, and makes the Tauri pin window click-through so you can interact with the app behind it while the chat stays visible. Unlock with `Ctrl+Alt+L` or the dashboard setting.
  - Find the pinned chat with `Ctrl+Alt+P` by default (or the controller's `Find Pinned Chat` button / tray menu): it creates or restores the window, focuses it, and briefly highlights it even when the window background and chat content opacity are both 0%. Enable `Use Chat feed find shortcut` in Pinned Chat settings to reuse the Chat feed shortcut for pinned find too; when both are linked, one key press locates both. Tauri captures these shortcuts globally; browser mode handles them while the dashboard or pinned chat is focused.
  - **Chummy Controller + Pin** Tauri desktop app: native controller window and tray manage the local server. The dashboard opens in your default browser. Pinned chat is a frameless, translucent, always-on-top window with hover-only drag bar controls (LOCK, TOP, close) and hover-only corner resize grips. Global shortcuts toggle visibility (`Ctrl+Alt+M`), lock/unlock (`Ctrl+Alt+L`), and find/highlight (`Ctrl+Alt+P`, shared with the feed shortcut when linked).
- **Floating Chat Feed Monitor:** A separate frameless, resizable popup mirrors the combined chat feed for monitoring streams.
  - Open it from the desktop controller (`Open Chat Feed`) or tray, or load `/feed` directly in a browser (supports `?mode=selected|all|live`). It follows the same YouTube and Twitch channel selection as the dashboard and OBS overlay.
  - The Tauri popup has an inset top chrome (brightening on hover) with drag, `TOP`, and close controls, so the close button stays clickable near the frameless window border. Settings control width, height, font size, visible message count, colors, background/content/border opacity, border thickness, corner radius, always-on-top, timestamps, and the shortcut (default `Ctrl+Alt+N`).
  - **Deep Chat Feed Style Customization:** Five one-click style presets (`Midnight Cards`, `Neon Glass`, `Paper Light`, `Compact OBS`, `Pixel Arcade`) apply a look without changing window size, shortcut, or always-on-top. Fine-tune font family, row layout (`Cards`, `Bubbles`, `Plain rows`, `Glass`), message card color/opacity/border/radius, spacing and padding, avatar image/initials style, size and corner radius, visibility of platform pills, channel labels, role tags and chat badge icons, Super Chat/Cheer/membership highlighting, timestamp format (locale, 12-hour, 24-hour), new-message animation (fade, slide-up, pop) with reduced-motion support, window backdrop blur, and popup chrome opacity. Every change previews live in open feed popups; Cancel reverts and Save persists. Light themes automatically switch native controls and accent ink for contrast.
  - Press `Ctrl+Alt+N` (or use the controller's `Find Chat Feed` button / tray menu) to create, restore, focus, and briefly highlight the popup, even if its background and content opacity are both 0%. Pinned Chat settings can optionally link `Find Pinned Chat` to this same shortcut so one key press locates both windows. Changes from the dashboard's Chat feed settings preview live in open popups; Cancel reverts and Save persists.
  - Lock the chat feed with the chrome `LOCK` button, the dashboard setting, or the default `Ctrl+Alt+Shift+L` shortcut. Locking freezes position and size, disables drag/resize, hides the controls behind the `LOCKED` state, and in Tauri makes the feed window click-through so mouse clicks reach apps behind it. Unlock with `Ctrl+Alt+Shift+L`, the dashboard setting, or the controller. The lock state and shortcut are persisted with the feed settings and the shortcut can be changed in the dashboard.
  - **Keyword & Mention Highlighting:** Add up to 40 keywords, usernames (`@name`) or plain terms in the Chat feed settings. Matches are highlighted and @mentions are styled distinctly; enable filtering to show only matching messages, or turn on **Mentions only** to show just messages that mention someone. Filtering leaves the OBS overlay untouched.
  - **Feed Windows & Profiles:** Save up to 20 named feed profiles, each with its own size, filters, style, mode (`selected`/`all`/`live`), channel filter and layout. Open each profile in its own window from the dashboard or Chummy Controller (`/feed?profile=<id>`), or change the default `/feed` mode directly. Profile settings are sanitized, persisted, live-previewed and updated through `PATCH /api/feed-profiles/:id`.
  - **Split-Platform Layout:** Switch the feed layout to side-by-side YouTube and Twitch columns, each scrolling independently, or keep the combined single-column stream. Split mode works in browser and Tauri windows and is available per profile.
  - **Opacity & Ghost Shortcuts:** Press `Ctrl+Alt+O` (configurable) to cycle feed opacity through 100/75/50/25%, and `Ctrl+Alt+G` (configurable) to toggle a minimal ghost mode that dims the feed and reveals it on hover. Both bindings are editable in Chat feed settings, work as global shortcuts in Tauri, and never override lock or reveal behavior.
  - **Appearance Preset Export / Import:** Export the Chat feed and Pinned Chat themes as a versioned JSON file from Settings and import it on another machine. Imported JSON is validated and clamped before applying; shortcuts, lock/ghost runtime state, keyword filters, always-on-top and profile definitions are intentionally excluded from the shared preset.

## Quick Start

Requires **Node.js 18 or newer**. Once the Tauri app is built (`npm run desktop:build`), the bat launchers start **Chummy Controller** as the primary host. The controller starts and watches the server, opens the dashboard in your default browser, and stays in the system tray. Use `--console` to force the classic terminal host.

- **Local (`127.0.0.1:4848`):** double-click `start-chummy.bat`.
- **LAN / Other Devices (`0.0.0.0:4848`):** double-click `start-chummy-lan.bat`. The controller shows LAN dashboard and OBS overlay URLs.
- **Desktop Pinned Chat:** first run `npm run desktop:build` once. Then double-click `start-chummy-pin.bat`, use the controller's **Open Pinned Chat** button, or press `Pin chat` in the dashboard. Hover the pinned window for the `CHUMMY PIN` drag bar (LOCK, TOP and close) and the four corner resize grips. Press `Ctrl+Alt+L` (or use LOCK) to freeze position and size; while locked the pin window becomes click-through so clicks reach the app behind it, and the drag bar, corner grips and mouse resizing stay disabled until you unlock again with `Ctrl+Alt+L` or the dashboard setting. Press `Ctrl+Alt+P` (or **Find Pinned Chat** on the controller/tray) to restore, focus, and briefly highlight the pinned window, even at 0% background and content opacity. Toggle, lock, and find shortcuts can be changed from the dashboard's Pinned Chat settings, including an option to reuse the Chat feed find shortcut.
- **Control Menu:** double-click `start-chummy-menu.bat` for the interactive terminal menu (local, LAN, desktop pin, rebuild, diagnostics, status). The terminal host is also available with `--console`.

Launcher flags: `--port 4849`, `--rebuild`, `--no-browser`, `--pin`, `--console`, `--doctor`, `--status`, `--menu`. Example: `start-chummy.bat --port 4849`.

Chummy desktop app:

- `npm run desktop:build` builds the Tauri v2 controller and pinned chat app, then copies it to `bin/Chummy.exe`.
- `npm run desktop:bundle` also builds the NSIS installer (`bin/Chummy_<version>_x64-setup.exe`).
- Requires Rust stable with MSVC toolchain and WebView2 runtime (already included with modern Windows).
- Controller features: start / stop / restart managed server, attach to an already-running server, live channel and live counts, copy dashboard / OBS / pinned / chat feed URLs, LAN URL display, open dashboard in browser, open or find pinned chat, open or find chat feed monitor, open individual feed profiles from the Feed Profiles card, tray menu (Show Controller, Open Dashboard, Open Pinned Chat, Find Pinned Chat, Hide Pinned Chat, Open Chat Feed Monitor, Find Chat Feed Monitor, Quit), and global pin toggle/lock/find plus chat feed find/lock/opacity-cycle/ghost shortcuts.
- Closing the controller window hides it to the tray and keeps the server alive. Use **Quit Chummy** in the tray menu to stop the managed server and exit. On Windows 11, Chummy marks its existing `NotifyIconSettings` entry as promoted so the tray icon stays visible in the taskbar instead of being hidden in the overflow flyout.
- The launcher stages the app in `%LOCALAPPDATA%\Chummy` before running it, avoiding WebView2 low-integrity directory problems and locked-file update issues.

Node-only alternatives: `npm start`, `npm run launch`, `npm run launch:lan`, `npm run pin`.

## Reliability and Data Safety
- Settings and saved config are sanitized on load and on update: invalid numbers (including `NaN`/`Infinity`), wrong types, unsupported fields and unsupported platforms are rejected or clamped before they reach polling, buffers, or the overlay.
- A corrupt config file is backed up beside the original (`config.json.corrupt-*.bak`) before Chummy falls back to defaults. Saves are written to a temporary file and serialized so concurrent saves cannot leave partial config files.
- Channel updates through the API are allowlisted and validated; unknown channel IDs return `404`, invalid values return `400`, and platform, ID, handle and live-state fields cannot be overwritten by a patch.
- Upstream YouTube and Twitch requests use bounded timeouts so a stalled network call cannot freeze a channel check or chat connection.
- Message deletions carry author IDs end to end, so moderation deletes remove the right author's messages in the dashboard, OBS overlay and chat feed popup.
- Unsaved Settings drafts stay intact when another browser or controller updates settings, and dashboard pin/feed lock and find shortcuts pause while the Settings dialog is open.

## Adding the Combined Chat to OBS Studio

1. In OBS Studio, add a **Browser** source.
2. Set the URL to `http://127.0.0.1:4848/overlay`.
   - Optional URL query filters:
     - `?mode=live` (auto-live channels only)
     - `?mode=all` (all enabled channels)
     - `?channels=<id1>,<id2>` (specific channels only)
     - `?direction=top` (newest at top)
     - `?fade=30` (auto-fade messages after 30 seconds)
3. Paste any CSS into OBS Studio's **Custom CSS** field (or save it in Chummy's **OBS Overlay & Custom CSS** tab).

### OBS Custom CSS Selectors

- `.chummy-overlay` (root container, `data-direction="bottom|top"`)
- `.chummy-message` (`data-platform="youtube|twitch"`, `data-channel="..."`, `data-event-type="chat|superchat|membership|cheer"`)
- `.chummy-meta`, `.chummy-platform-badge`, `.chummy-channel-tag`, `.chummy-role-tag`, `.chummy-badges`, `.chummy-badge`, `.chummy-badge-img`, `.chummy-author`, `.chummy-text`, `.chummy-emote`, `.chummy-timestamp`
