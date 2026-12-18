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
  - **Twitch 7TV / BTTV / FFZ Emotes & Clutter Filters:** hide bot accounts and `!` commands, configure avatars (with fallback initials), timestamps, and copy the compiled CSS straight into OBS Studio.

## Quick Start

- Chummy needs Node.js 18 or newer.
- open cmd and cd to the folder then run the following command
- npm install
- npm run build
  
- **Same PC only (`127.0.0.1:4848`):**
  Run `npm start` or double-click `start-chummy.bat`, then open `http://127.0.0.1:4848`.
- **LAN / Other Devices (`0.0.0.0:4848`, e.g. 2-PC streaming setup or tablet):**
  Double-click `start-chummy-lan.bat` (or set `HOST=0.0.0.0` before `npm start`). The console prints your local IPv4 dashboard and OBS overlay URLs (`http://<your-PC-IP>:4848`).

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
- `.chummy-meta`, `.chummy-platform-badge`, `.chummy-channel-tag`, `.chummy-badges`, `.chummy-author`, `.chummy-text`, `.chummy-emote`
