# Chummy: Multi-Channel YouTube & Twitch Chat Combiner

Combine chat from **multiple YouTube channels** and **multiple Twitch channels** into one unified feed and an OBS Browser Source overlay, with **zero sign-in required**.

## Features
- **No Sign-In Required:** Reads public YouTube live chat (via InnerTube) and Twitch chat (via anonymous IRC) with no OAuth login or API keys.
- **Multiple YouTube Accounts Simultaneously:** Add as many YouTube `@handle`, channel URL, or live URL entries as you want alongside Twitch channels.
- **Auto-Detect & Auto-Select Live Channels:** Periodically checks enabled channels, detects when any channel goes live, and automatically selects it into the combined chat.
- **Toggle ON/OFF & Manual Selection (Streaming or Offline):** Turn any channel completely ON or OFF, or toggle **In Chat** at any time whether the channel is live or offline.
- **OBS Studio Browser Source + Custom CSS:** Includes `/overlay` with transparent background, clean semantic selectors, and a built-in CSS studio with presets and live preview.

## Quick Start

```bash
npm install
npm run build
npm start
```

Open `http://127.0.0.1:4848` in your browser (or dock it in OBS Studio via **Docks > Custom Browser Docks**).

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
