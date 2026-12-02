# iStreamPad design

Taken from the code (`webapp/src/styles.css`, `shared/src/defaults.ts`). Change this file in the same PR as a design change.

## Principles
- **The keys carry the color; the chrome stays quiet.** Graphite backgrounds, colored keys only where state matters.
- **State you can read from across the room.** Live and recording turn red with a new label (`LIVE`, `REC`); a muted source swaps to a crossed-out icon on dark red; the current scene turns blue.
- **Fire on touch.** A key acts on pointer down, like a hardware deck, with a 40 ms press-in and a short vibration on Android.
- **Always say why something failed.** A failed key flashes red and shakes; the reason appears as a toast. OBS problems stay visible in a pill at the bottom.

## Colors (CSS tokens on `:root`)
| Token | Value | Use |
|---|---|---|
| `--bg` | `#0f1012` | page and deck background |
| `--surface` / `-2` / `-3` | `#16171a` / `#1e1f23` / `#27282d` | cards, inputs, buttons |
| `--text` / `--text-2` / `--muted` | `#ecedf0` / `#a9abb2` / `#7d7f87` | text levels |
| `--accent` | `#2f6bff` | primary button, focus |
| `--live` | `#d93a3f` | live, recording, errors |
| `--ok` / `--warn` | `#3fbf72` / `#e0a23a` | connected / connecting |

Key colors in the default profile: neutral `#24262b`, live/rec `#d93a3f`, current scene `#2f6bff`, muted `#5a1f22` with text `#ffb3b5`, on (replay buffer, virtual cam) `#1f5a3a`, paused `#8a6512`, folders `#2b2440` (shortcuts) and `#1d2a4a` (all scenes).

## Type
System font stack (`--font`: SF on Apple, Segoe UI on Windows). Monospace (`--mono`) for addresses and the pairing code. Key labels: weight 600, 12% of the key size (minimum 11 px), at most 2 lines.

## Space and shape
- Square keys; the cell size fits the grid into the screen (`cellSize` in `shared/src/layout.ts`). Gap 12 px. Deck inset 12 px plus the safe areas.
- Radius: keys 18 px, cards 14 px, buttons 10 px, pills fully round.
- Default grid: 5×3 portrait, 3×5 landscape. Keys flow in the same order in both.

## Components
- **Key**: icon (Lucide, stroke 1.75, or emoji) above the label. Active: brighter ring and a white dot at top right (not on scene keys, where the color is enough).
- **Status dot**: 7 px at top right. Green dim = online, amber = connecting, red = offline.
- **Status pill**: bottom center, only when something is wrong. The deck shrinks so it never covers a key.
- **Toast**: dark red, top center, 4 s.
- **Desktop window**: two tabs. *Keys* opens first once a device is paired; *Connect* (pair, OBS, devices, phone-shaped preview) opens first before that.
- **Editor**: phone-shaped grid on the left, panel on the right. Empty cells are dashed `+` squares. The selected key gets a 2 px accent ring. Keys iStreamPad adds on its own (Back, OBS scenes) show at 60% opacity and cannot be selected. Panel sections: Type, Look, When pressed, Show state; small uppercase section titles.
- **Credit**: "Proudly developed by Jason Mello", 12 px, muted, centered at the bottom of the desktop window and of the pairing screen.

## Motion
One easing, `--ease: cubic-bezier(0.2, 0, 0, 1)`. Press 40 ms in, 120 ms out. Color changes 160 ms. Error shake 300 ms.

## Banner
`docs/banner.jpg` (1280×640, under 1 MB): README header and the GitHub social preview. Headline "Your stream. In your hands.", the app icon, a phone with the default deck (LIVE and REC lit, Camera on air, mic muted) on the red key shape, the blue wave linking it to OBS on a monitor. Keep it in step with the real deck when the default profile changes.

## Voice
- Plain and short; say what to do next. "OBS is closed, or its WebSocket server is off (OBS → Tools → WebSocket Server Settings)."
- Name menus exactly as the app shows them, with `→` between steps.
- No blame, no exclamation marks, no jargon such as "socket" or "token" in user-facing text.
- English for now. Labels in the default profile use the words streamers use: "Go live", "Be right back", "Save replay".
