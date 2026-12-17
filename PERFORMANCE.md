# Chummy Memory and Performance Breakdown

This is measured evidence for the "about 1 GB of RAM and occasional crashes" report. Measurements used the production build, the same 4-channel example config, headless Chrome 159, one dashboard tab and one OBS `/overlay` tab, and 1,000 synthetic messages. Baseline and after runs used the same script and machine.

## Round-down: where the RAM actually goes

| Piece | Measured before | Measured after | Notes |
| --- | ---: | ---: | --- |
| All Chrome processes combined (13 processes) | 922 MB working set | 906 MB working set | Browser/GPU/network/renderer baseline, not Chummy JS data. Headless runs use software rendering, which inflates this number. |
| Chrome private bytes, all processes | 671 MB | 649 MB | Private commit is the better number to compare against Task Manager. |
| Dashboard JS heap after 500 messages | 7.12 MB | 6.86 MB | JS heap was never the 1 GB; it is a few MB. |
| Dashboard DOM nodes after 500 messages | 3,528 nodes | 1,849 nodes | 300 chat rows are now capped at 150 rendered rows. |
| Dashboard layout objects after settings edits | 9,272 | 4,165 | 55% fewer layout objects after the row cap and memoization. |
| Pinned/overlay JS heap | 2.33 MB | 2.25 MB | Overlay page stays around 2 MB. |
| Overlay DOM nodes | 711 | 711 | Already capped by `maxMessages` (50 in this config). |
| Node server RSS | 86.8 MB | 88.2 MB | Node baseline plus loaded modules; the server is not the 1 GB consumer. |
| 20 server settings updates (avg) | 6.37 ms | 5.46 ms | CSS cache removed duplicate compiles. |

**Conclusion:** in this test, Chummy's own JS memory was roughly 3-10 MB per page and the server was about 87 MB. The large total is mostly Chromium's multi-process baseline (browser, GPU, network, renderers), plus OBS Browser Source's own CEF process on a real streaming PC. The app's job is to stop that baseline from growing and to stop the server from accumulating unbounded queues. Both were addressed below.

## Main causes found and fixed

1. **WebSocket server had no heartbeat and no backpressure limit.**
   - A dead OBS source, sleeping tab, or paused preview could stay in `wss.clients`. Chat frames were queued with `socket.send()` without checking `bufferedAmount`, so the queue could grow without limit over a long stream.
   - Fix: 30-second ping/pong heartbeat terminates half-open sockets; a 512 KB soft limit drops high-frequency chat frames for a slow client; a 2 MB hard limit terminates that client (it reconnects and gets a fresh snapshot); `maxPayload` is 64 KB; shutdown terminates sockets instead of waiting forever.

2. **The combined chat feed rendered the entire 300-message (configurable up to 1000) buffer on every incoming message.**
   - Every message re-created every row, re-parsed badge icons, and re-formatted every timestamp. This is the main source of DOM/layout growth.
   - Fix: rows are `React.memo` components; the hub renders the latest 150 rows and the pinned window the latest 100; a note tells the user older buffered messages remain searchable. Time formatting uses one shared `Intl.DateTimeFormat`, and custom badge logo lookups are hoisted out of the row loop.
   - `ChannelSidebar`, `ObsOverlayStudio`, and `SettingsModal` are memoized and their handler props are stable, so a chat message no longer re-renders the overlay editor or channel rail.

3. **The overlay editor compiled the full style sheet multiple times per slider tick and sent the full 44 KB settings object to the preview iframe.**
   - Fix: `compileOverlayDesignCss` now has a `WeakMap` cache keyed by the immutable design snapshot. Repeated `/overlay` renders, settings broadcasts, and preview updates reuse the string.
   - Preview postMessages now use `toOverlayWireSettings`: for the example config, the overlay payload is 4,637 bytes instead of 44,713 bytes (about 10% of before, roughly 90% smaller). It carries only the fields the overlay page actually reads.

4. **Every overlay page embedded and retained the full 5x5 animation track matrix (about 37 KB), even though the overlay only needs exit timings.**
   - Fix: `slimAnimForOverlay` reduces the animation data from 36,976 bytes to 859 bytes (about 2.3%). Rendered `/overlay` HTML no longer embeds `customKeyframes`, start/end transforms, vector paths, or the rest of the editor-only matrix. Both initial HTML and runtime `settings_update` handling now slim it.

5. **Any settings save restarted the live-poll timer.**
   - Editing an overlay slider cleared and recreated the channel polling interval, delaying live checks. The timer now restarts only when auto-detect or the poll interval actually changes.

6. **Small runtime housekeeping.**
   - Preview preset playback timers are cleared on edit/unmount.
   - The pinned chat portal does no filtering/hooks work while no pinned window is open; rows are memoized and capped.

## Payload and render summary

| Item | Before | After |
| --- | ---: | ---: |
| Default overlay settings JSON | 43,924 bytes | 4,631 bytes wire payload |
| Example user overlay JSON | 44,713 bytes | 4,637 bytes wire payload |
| Animation matrix retained by overlay page | 36,976 bytes | 859 bytes |
| Dashboard chat rows in DOM | 300 | 150 |
| Pinned chat rows in DOM | up to buffer | 100 |
| Dashboard DOM nodes after 500 messages | 3,528 | 1,849 |
| Dashboard layout objects after settings edits | 9,272 | 4,165 |

## What still costs memory

- **Chromium itself.** Each browser tab, OBS Browser Source, and preview iframe is Chromium/CEF rendering. On a real machine, open fewer OBS Browser Sources, close unused dashboards, and check Task Manager for `chrome.exe` / `obs64.exe` / `cef` processes rather than only the Node process.
- **OBS browser sources.** They are separate CEF processes outside Chummy's Node server. One OBS source plus the dashboard plus the editor preview can easily total several hundred MB before Chummy's own few MB are counted.
- The Node server is about 87 MB in the benchmark. This is mostly Node and Express; the message buffer is bounded to the configured `maxBufferMessages`.

## How to re-check

The production build (`npm run build`) was used for these numbers. A useful manual check on Windows is Task Manager's Details view, grouped by process name:

- `node.exe` (Chummy server): expect roughly 80-120 MB.
- `chrome.exe` / OBS CEF processes: the multi-process browser baseline described above.
- In the dashboard, the 150-row cap note appears after more than 150 messages, and old messages remain in the searchable buffer.
- The overlay `/overlay` HTML source should not contain `customKeyframes` or `startTranslateX`.
