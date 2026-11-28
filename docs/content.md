# Adding to LiveDeck

## A key in the layout
Until the editor exists, edit `config.json` in the data folder (see `docs/architecture.md`). The agent reloads it within a second and pushes it to every device. Schema: `shared/src/config.ts`. Example:

```json
{
  "id": "scene-game",
  "kind": "action",
  "style": { "label": "Game", "icon": { "kind": "lucide", "value": "Gamepad2" }, "color": "#24262b" },
  "activeStyle": { "color": "#2f6bff" },
  "indicator": { "kind": "obsScene", "scene": "Game" },
  "action": { "type": "obs", "command": "setScene", "scene": "Game" }
}
```

- `id` must be unique in the profile. Ids starting with `obs-scene:` are reserved for generated scene keys.
- A page with `"autoScenes": true` adds one key per OBS scene after its own keys (the default "All scenes" folder).
- Icons: Lucide names in PascalCase, as exported by `lucide-react` (`icons` object), or an emoji.
- Hotkeys: `["mod", "shift", "F9"]`. `mod` is Cmd on macOS and Ctrl on Windows. Names: `agent/src/core/hotkeys.ts`.

## A new action type
1. Add the variant to `Action` in `shared/src/config.ts`.
2. Handle it in `ActionRunner.run` in `agent/src/core/actions.ts`. If it touches the OS, add a method to `Platform` and implement it in `agent/src/core/nodePlatform.ts` and `agent/src/electron/main.ts`.
3. Test it in `agent/test/core.test.ts`.

## A new OBS command or indicator
1. Command: add it to `ObsCommand` and `OBS_REQUESTS` (request names from the obs-websocket v5 protocol).
2. Indicator: add a field to `ObsState` (`shared/src/state.ts`), fill it in `ObsBridge.refresh` and the matching event in `ObsBridge.listen` (`agent/src/core/obs.ts`), and add the case to `isIndicatorOn`.
3. Teach `agent/test/fakeObs.ts` the new request or event and test it.
