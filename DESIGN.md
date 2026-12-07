# DESIGN.md: Chummy Multi-Stream Chat Combiner

## Design Read
Reading this as: broadcast control deck and OBS overlay studio for multi-channel YouTube and Twitch streamers, in a Studio Broadcast Dark style, dial ENERGY 2 / RHYTHM 2 / MOTION 1.

## Dial Rationale
- **ENERGY 2 (Balanced):** Crisp studio contrast with focused functional emphasis on live status and combined chat without loud arcade clutter.
- **RHYTHM 2 (Consistent with purposeful breaks):** Asymmetric two-pane workspace on desktop (fixed-width channel switcher rail + dominant combined chat / overlay studio stage) that collapses into clean tabbed/stacked navigation on narrow OBS docks and mobile viewports.
- **MOTION 1 (Hover and focus states only):** No looping animations or pulsing live dots. State transitions and hover/focus states are snappy and deterministic so streamers are not distracted while live.

## Color Palette (R-29, R-25 Verified)
- **Core Neutrals:**
  - App Canvas: `#0E1116`
  - Panel Surface: `#151A22`
  - Elevated Control / Row Surface: `#1C222D`
  - Border Hairline: `#2A3240`
  - Primary Ink: `#F3F4F6` (17.18:1 on `#0E1116`)
  - Secondary Ink: `#A8B2C1` (8.15:1 on `#151A22`)
- **Primary Accent (1 deliberate accent):**
  - Broadcast Amber: `#F59E0B` with `#0E1116` button ink (8.81:1), used strictly for primary actions ("Add Channel", active tab indicator, primary OBS copy action).
- **Semantic Platform & Status Signals (only for real state):**
  - YouTube badge: `#DC2626` with `#FFFFFF` text (4.83:1)
  - Twitch badge: `#7C3AED` with `#FFFFFF` text (5.70:1)
  - Live status badge: `#047857` with `#FFFFFF` text (5.48:1) / `#34D399` text on `#151A22` (9.08:1)
  - Error text: `#F87171` on `#151A22` (6.31:1)

## Typography (R-06)
- **UI Sans:** `'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif` for clear geometric legibility at small broadcast badge and chat sizes.
- **Technical Monospace:** `'IBM Plex Mono', 'Consolas', monospace`, used strictly for OBS Browser Source URLs, CSS editor code, and optional chat timestamps.

## Identity Motif & Focal Point
- **Focal Point:** The Combined Live Chat Feed (or live OBS Overlay Preview when in the Overlay tab) occupies the primary viewport stage; the Channel Rail on the left is strictly for managing channels, live detection, ON/OFF toggles, and chat selection.
- **Identity Motif:** Compact channel status cards with sharp 8px corners, crisp 1px borders, tabular viewer counts, and distinct platform pills (YT / TW) that match the channel tags rendered inside the combined chat and OBS overlay.
