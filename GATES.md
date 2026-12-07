# Gates: Chummy Multi-Channel YouTube & Twitch Chat Combiner

Scope: Build a no-sign-in multi-channel YouTube and Twitch chat combiner with auto live detection, channel ON/OFF toggle, auto-select live + manual offline/online selection, combined chat dashboard, and CSS-customizable OBS overlay.

- [x] G0: this ledger states outcomes that can fail
  CHECK: node .agents/skills/unlazy/scripts/gate-lint.mjs GATES.md
  EXPECT: LINT OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=9bb769c9825e56c6031e9774519c19d0b892664ee461d141706fcb807b263a22; exit=0; EXPECT=matched; output-sha256=7a7922f0e3f69de36db176b084b74091e068cc8772d7b0d01d49001e587c54e0; output-bytes=150; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\Aurell\Documents\GitHub\Chummy; path=7b3d1fa815e2/25 entries

- [x] G1: TypeScript compilation and Vite production build succeed with zero errors
  CHECK: npm run build
  EXPECT: BUILD_OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=77872ab01a7cbd0457834ef18c46c1b7b4653c4086a38703136db660d63284a7; exit=0; EXPECT=matched; output-sha256=a2619b669e97c8f733e0771ebf6a933d31966ec8c7f800fabae9224a2ba3f087; output-bytes=633; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\Aurell\Documents\GitHub\Chummy; path=7b3d1fa815e2/25 entries

- [x] G2: Unit and integration test suite passes covering channel parsing, YouTube live/chat parsing, Twitch IRC/GQL parsing, hub auto-detect/auto-select/toggle logic, and OBS overlay API/CSS safety
  CHECK: npm test
  EXPECT: TESTS_OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=6e29f99bb00042cfd69083fb5e91228d6d431b2a11a23e28a7acd88003ab2023; exit=0; EXPECT=matched; output-sha256=1d5d85f7571d8537456fe8b9933d11930b84468d0f68e51bcfe2ac3ee92e2157; output-bytes=953; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\Aurell\Documents\GitHub\Chummy; path=7b3d1fa815e2/25 entries

- [x] G3: Real no-sign-in live detection check connects to a live YouTube stream and checks Twitch without credentials
  CHECK: node scripts/verify-live-connectors.mjs
  EXPECT: LIVE_CONNECTORS_OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=2b52ac7399d68968b52c0837f25d5e2ec3a33acd477c376ef1527bbe496dc54b; exit=0; EXPECT=matched; output-sha256=55949ba381deecc4b2b135b1e045f620a69c67ee2a630ccb9c5a00006753aa44; output-bytes=252; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\Aurell\Documents\GitHub\Chummy; path=7b3d1fa815e2/25 entries

- [x] G4: End-to-end server + WebSocket + OBS /overlay smoke verification passes with multiple YouTube and Twitch channels, toggle ON/OFF, auto-select live, and OBS custom CSS
  CHECK: node scripts/verify-e2e.mjs
  EXPECT: E2E_OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=dbd158c62bc988068b1db0dbd02e730e271028b5314ea9c129297edd58679605; exit=0; EXPECT=matched; output-sha256=17bcec81990e29d5cbe0c8cd478cd945c72688099349aa1afc68031cfdcbcd94; output-bytes=7; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\Aurell\Documents\GitHub\Chummy; path=7b3d1fa815e2/25 entries

- [x] G5: Antislop Delivery Gate (no em dashes, WCAG AA contrast, responsive mobile/OBS dock layout, empty/loading/error states, interactive click-through in live browser) verified with zero console errors
  EVIDENCE: contrast-check.py passed all palette pairs (>= 4.83:1 normal text); em-dash scan clean; browser subagent verified 0 console errors across 1280x800, 768x1024, and 375x812 with zero horizontal overflow, full interactive click-through, and /overlay CSS override.
