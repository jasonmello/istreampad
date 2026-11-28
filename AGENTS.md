# iStreamPad: agent map

Turns a phone or tablet into a stream controller for OBS Studio. A desktop agent (Electron, Mac and Windows) serves a PWA on the home network; the phone shows a grid of keys; a press runs an action on the computer.

## Where things are
- `shared/src/`: config schema (`config.ts`), live state (`state.ts`), WebSocket protocol (`protocol.ts`), grid placement (`layout.ts`), first-run profile (`defaults.ts`).
- `agent/src/core/`: everything that is not Electron. `agent.ts` wires it; `hub.ts` handles messages; `server.ts` serves HTTP + `/ws`; `pairing.ts`, `lan.ts`, `obs.ts`, `actions.ts`, `hotkeys.ts`.
- `agent/src/electron/main.ts`: tray, desktop window, encrypted secrets, sound player.
- `agent/src/headless.ts`: same core without Electron, for development.
- `webapp/src/`: React deck (`Deck.tsx`), pairing (`Pair.tsx`), desktop window (`Desktop.tsx`, tabs Keys and Connect), socket (`net.ts`), state (`store.ts`).
- `webapp/src/editor/`: visual key editor (`Editor.tsx` grid, `KeyPanel.tsx`, `ActionEditor.tsx`, `state.ts` saves edits).
- `shared/src/edit.ts` (pure profile edits) and `shared/src/validate.ts` (`validateProfile`, run by the agent before saving).
- Tests: `shared/test/`, `agent/test/` (`fakeObs.ts` is an in-memory OBS; `demoObs.test.ts` runs the real obs-websocket-js client against `scripts/demo-obs.mjs`).

## Commands
- `npm install`
- `npm run check`: typecheck + tests + docs check (what CI runs).
- `npm run dev`: builds the webapp, starts the headless agent on port 8765, prints the desktop URL and the pairing code.
- `npm run dev:web`: webapp with hot reload on Vite (needs `npm run dev` running for `/ws`).
- `npm start`: builds everything and opens the Electron app.
- `npm run dist`: installer for the current OS in `release/dist` (`agent/scripts/stage.mjs` then electron-builder with `agent/electron-builder.config.cjs`). CI builds both in `.github/workflows/release.yml`; a tag `v*` publishes a Release.
- `npm run demo:obs`: pretend OBS (obs-websocket v5, JSON and MessagePack) on port 4455, `scripts/demo-obs.mjs`. Use it to try the app without OBS.
- `npm run screenshots`: README pictures in `docs/screenshots/` (`scripts/screenshots.mjs`, Electron + demo OBS + headless agent).
- `node scripts/make-icons.mjs`: redraws the PNG icons.

## Rules that do not break
- Secrets (OBS password) stay on the computer, encrypted with Electron `safeStorage`; never sent to devices, never in config.json.
- The server accepts loopback and private-network addresses only, and WebSocket upgrades only from its own origin.
- Desktop-only messages need a loopback connection plus the per-run desktop secret.
- Validate every incoming message with `parseClientMsg` before use, and every saved profile with `validateProfile`.
- Everything in English. Product text follows the voice in `DESIGN.md`.

## Not verified yet
- Real OBS (tests use the fake and the demo OBS), the Windows installer on a real PC, nut-js hotkeys on a real Mac with Accessibility permission, sound playback, iPhone home-screen install. Installers are not code-signed.

## Before X, read Y
| Before | Read |
|---|---|
| Changing UI or any text the user sees | `DESIGN.md` |
| Changing how parts talk to each other | `docs/architecture.md` |
| Adding an action, key type or indicator | `docs/content.md` |
| Revisiting a past choice | `docs/decisions.md` |
| Commits, PRs, CI | the `fluxo-github` skill |
