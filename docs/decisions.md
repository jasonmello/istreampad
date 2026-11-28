# Decisions

- **2026-11-28: New TypeScript app instead of a PadNook fork.** PadNook (MIT) is Windows-only C#/.NET; we need Mac and Windows. We reuse its ideas and a few small pieces, credited in `THIRD-PARTY-NOTICES.md`.
- **2026-11-28: Electron for the agent.** One language end to end (TypeScript), tray and `safeStorage` on both OSes. Tauri would be smaller but adds Rust.
- **2026-11-28: Core without Electron.** `agent/src/core` runs in plain Node, so tests and `npm run dev` need no Electron window.
- **2026-11-28: MVP scope is OBS + shortcuts.** In: OBS (stream, record, pause, replay, scenes, mute, virtual cam) with live state, hotkeys, open app/URL, soundboard, sequences, folders, toggles, QR pairing. Out for now: Twitch, Streamlabs, sliders, timers, plugins, automatic profiles per app, auto-update, code signing, the visual editor.
- **2026-11-28: OBS through events, not polling.** obs-websocket v5 pushes state changes; we read everything once on connect.
- **2026-11-28: One key order for both orientations.** Keys flow into the grid in order, so portrait and landscape need no separate positions (PadNook stores both).
- **2026-11-28: Pairing over the WebSocket.** No separate HTTP API; QR link carries the code in the hash so it never reaches server logs.
- **2026-11-28: nut-js fork for hotkeys, as an optional dependency.** It covers Mac and Windows; if it fails to load, only hotkeys fail, with a clear message.
- **2026-11-28: Editor saves as you type.** Edits show at once and are sent 250 ms after the last change; the agent validates the whole profile. No Save button, same as PadNook.
- **2026-11-28: Credit line.** "Proudly developed by Jason Mello" on the desktop window and the pairing screen, in English like the rest of the UI.
- **2026-11-28: License GPL-3.0-or-later (was MIT).** Jason's choice: copies and changed versions that are distributed must stay open under the same license. PadNook code keeps its MIT notice in `THIRD-PARTY-NOTICES.md` (MIT is compatible with the GPL). npm dependencies use MIT, ISC, Apache-2.0, BSD, BlueOak or MPL-2.0, all compatible with GPL-3.0.
- **2026-11-28: Installers with electron-builder, unsigned.** `.dmg` (arm64 and x64, ad-hoc signature, no hardened runtime) and per-user NSIS `.exe`. Signing and notarization need paid certificates; until then users click "Open Anyway" / "Run anyway" once. The app is packaged from `release/stage`, which holds only the bundled app and nut-js (the one runtime module not bundled by esbuild), with other platforms' native files removed.
- **2026-11-28: Renamed LiveDeck → iStreamPad.** Jason's choice. "iStreamDeck" was considered and dropped: "Stream Deck" is an Elgato trademark. The v0.1.0 release was published as LiveDeck; data folder, app id and browser storage keys changed with the name, so v0.1.0 users pair again.
- **2026-11-28: Plain HTTP on the LAN.** No certificates for now. Cost: no Wake Lock or service worker on iOS, and the iOS home-screen app must pair once more (separate storage).
