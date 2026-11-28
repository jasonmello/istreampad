# Architecture

```
phone / tablet (PWA)  ──Wi-Fi──>  iStreamPad agent (Electron, Mac or Windows)  ──>  OBS Studio (obs-websocket v5)
   webapp/                          agent/src/core + agent/src/electron            keyboard, apps, sounds
```

## Parts
- **Agent core** (`agent/src/core/`) is plain Node, so tests and the headless dev agent run it without Electron.
  - `agent.ts` `startAgent()` loads `config.json`, `security.json`, `state.json` from the data folder, creates the OBS bridge, the action runner, the hub and the server, and watches `config.json` for hand edits.
  - `server.ts` serves `webapp/dist` (copied to `agent/dist/web` for Electron) and upgrades `/ws`. It rejects non-private addresses and foreign `Origin` headers, and moves to the next port if 8765 is taken (the new port is saved).
  - `hub.ts` keeps one session per socket. A session is a **device** (paired token) or the **desktop** window (loopback + per-run secret). It answers `hello`, `pair`, `press`, and the desktop-only `newCode`, `revoke`, `setObs`, `saveProfile`.
  - `obs.ts` `ObsBridge` connects with obs-websocket-js, reads the full state once, then follows events. It reconnects with backoff (1, 2, 5, 10 s) and turns failures into a sentence for the user.
  - `actions.ts` `ActionRunner` maps actions to OBS requests or to the `Platform` (open, keys, sound).
- **Electron** (`agent/src/electron/main.ts`) adds the tray, the desktop window (`/#desktop=<secret>`), `safeStorage` for the OBS password, a hidden window that plays sounds, and the macOS Accessibility check before hotkeys.
- **Webapp** (`webapp/src/`) is one React app with two faces: the deck (devices) and the desktop window (pairing, OBS, devices, preview). `net.ts` reconnects on its own and keeps the last layout on screen.
- **Shared** (`shared/src/`) holds the types and pure logic both sides use.

## Flows
- **Pairing**: the desktop shows a 6-digit code (5 min, single use, dropped after 5 wrong tries) and a QR of `http://<lan-ip>:<port>/#pair=<code>`. The phone sends `pair`, gets a random token, stores it in `localStorage`. The agent stores only its SHA-256.
- **Reconnect**: the phone sends `hello{token}` and gets `profile` + `state`.
- **Press**: `press{keyId}` → hub finds the key in the active profile → folder: `nav`; toggle: flip and run `action`/`offAction`; action: run. The device gets `result{ok,error}`; OBS events update everyone through `state`.

- **Editing**: the editor (desktop window, Keys tab) changes the profile in memory with the pure functions in `shared/src/edit.ts`, shows it at once, and sends `saveProfile` 250 ms after the last change. The agent runs `validateProfile`, saves `config.json`, answers `saved`, and pushes `profile` to every device.

## Data folder
Electron: `app.getPath('userData')` (`~/Library/Application Support/iStreamPad`, `%APPDATA%\iStreamPad`). Headless: `.istreampad-data/` in the repo. Files: `config.json` (profiles, port, OBS host/port), `security.json` (devices, token hashes), `state.json` (toggle states), `secrets.json` (encrypted OBS password; `secrets.dev.json` in plain text for headless).
