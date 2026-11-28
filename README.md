# iStreamPad

<p align="center"><img src="docs/banner.jpg" alt="iStreamPad: your stream, in your hands. Turn your phone into an OBS controller. Free, no account, just your Wi-Fi. Mac and Windows; iPhone, iPad and Android." width="100%"></p>

Turn the phone or tablet you already own into a stream controller for **OBS Studio**. Go live, record, switch scenes, mute the mic, save a replay, fire keyboard shortcuts and sounds, from a grid of keys on an iPhone, iPad or Android, over your home Wi-Fi. Runs on **Mac and Windows**. No cloud, no account.

[Português](#português) · [Español](#español)

> Status: early MVP. Installers are not code-signed yet, so Mac and Windows ask for one extra click the first time (below).

## What it does
- **OBS Studio** (28 or later, through its built-in WebSocket server): start/stop stream and recording, pause recording, save replay, replay buffer, virtual camera, switch scene, mute a source.
- **Live state on the keys**: the live key turns red and says LIVE, the current scene lights up, a muted mic shows a crossed-out icon. Change something in OBS and the phone follows.
- **All your scenes, automatically**: the "All scenes" folder has one key per scene in your OBS and follows it when you add or rename scenes.
- **Shortcuts**: keyboard shortcuts, open an app, file or website, play a sound, run several steps in a row.
- **Visual editor** on the computer; changes reach the phone at once. Folders, on/off keys, portrait and landscape.
- **Private by design**: the phone pairs with a QR code and a 6-digit code; only devices on your home network can connect; the OBS password stays encrypted on your computer.

## Screenshots

<p align="center">
  <img src="docs/screenshots/phone-deck.png" alt="iStreamPad on an iPhone: LIVE and REC keys in red, the Camera scene on air in blue, the mic muted" width="260">
  &nbsp;&nbsp;
  <img src="docs/screenshots/phone-scenes.png" alt="The All scenes folder: one key per OBS scene, the current one in blue" width="260">
</p>

**Edit keys on the computer.** Click a key to change its label, icon, colors, action and the state that lights it up; click a `+` to add one.

<img src="docs/screenshots/desktop-editor.png" alt="The iStreamPad editor: a phone-shaped grid on the left and the panel for the Camera key on the right" width="100%">

**Pair a phone and connect OBS.** Scan the QR code with the phone camera; type the OBS WebSocket password once.

<img src="docs/screenshots/desktop-connect.png" alt="The Connect tab: QR code and pairing code, OBS Studio connected, paired iPhone, live preview of the deck" width="100%">

**Tablets and landscape.** The same keys flow into a wider grid.

<img src="docs/screenshots/tablet-landscape.png" alt="iStreamPad on a tablet in landscape, five columns of keys" width="100%">

<p align="center"><img src="docs/screenshots/phone-pair.png" alt="Pairing screen on the phone: type the 6-digit code" width="220"><br><sub>Not paired yet? Type the code shown on the computer.</sub></p>

## Examples
The first profile already has keys for going live, recording, three scenes, mic and desktop audio, replays and the virtual camera. A few more ideas, all made in **Keys** on the computer:

| You want | Make a key with |
|---|---|
| **Go live in one tap** and see it on the key | Does: *OBS Studio → Start / stop stream*. It lights up red with "LIVE" on its own; set *Label when lit* to change the text. |
| **Switch to your "Gameplay" scene** | Does: *OBS Studio → Switch scene*, Scene: *Gameplay* (picked from your OBS). It turns blue while that scene is on air. Or just use the **All scenes** folder. |
| **Mute the mic** and know it is muted | Does: *OBS Studio → Mute / unmute a source*, Audio source: *Mic/Aux*. It lights up while muted; set *Background when lit* to red. (The ready-made Mic key also swaps to a crossed-out icon.) |
| **Start the show**: BRB, go live, then camera | Does: *Sequence of steps*: Switch scene *Be right back* → Start stream, then wait 3000 ms → Switch scene *Camera*. (Included in the Shortcuts folder.) |
| **Save a clip** with a sound | Turn on OBS's replay buffer (the *Replay buffer* key), then a sequence: *Save replay* → *Play a sound* (`/Users/you/Sounds/clip.mp3`). |
| **Drop an airhorn** | Does: *Play a sound*, file path and volume. Add a *Stop all sounds* key for emergencies. |
| **Fire an app shortcut** (Discord mute, OBS hotkey, Spotify) | Does: *Keyboard shortcut*, press **Record** and type the keys, e.g. `mod+shift+m` (`mod` is Cmd on Mac, Ctrl on Windows). |
| **Open your dashboard** | Does: *Open app, file or website*: `https://dashboard.twitch.tv` or `/Applications/Spotify.app`. |
| **An on/off key** (e.g. music on and off) | Type: *On / off*. One action when turning on, another when turning off; the key remembers its state. |

Keys live in `config.json` in the data folder (tray menu → Open data folder), so a profile can also be edited by hand. Format: `docs/content.md`.

### Try it without OBS
`npm run demo:obs` starts a pretend OBS on port 4455 with four scenes and three audio sources. Point iStreamPad at it (Connect → host `127.0.0.1`, port `4455`, no password) to play with the keys. `npm run screenshots` uses it to take the pictures above.

## Install
Download the installer from the repository's **Releases** page:
- **Mac**: `iStreamPad-<version>-mac-arm64.dmg` (Apple Silicon, M1 or newer) or `-mac-x64.dmg` (Intel). Open it and drag iStreamPad to Applications.
  - First launch: macOS says it cannot verify the app. Open **System Settings → Privacy & Security**, scroll down and click **Open Anyway** next to iStreamPad, then confirm.
  - iStreamPad lives in the menu bar (no Dock icon).
- **Windows**: `iStreamPad-Setup-<version>.exe`. It installs for your user, no admin needed.
  - First launch: if "Windows protected your PC" appears, click **More info → Run anyway**.
  - When Windows Firewall asks, allow **Private networks**. iStreamPad lives next to the clock.

## Run from source
Needs Node.js 24.

```bash
npm install
```

```bash
npm start
```

iStreamPad opens a window with a QR code. Scan it with the phone camera (same Wi-Fi). In OBS, turn on **Tools → WebSocket Server Settings → Enable WebSocket server**, then type its password in the iStreamPad window.

- **macOS**: for keyboard shortcuts, allow iStreamPad in System Settings → Privacy & Security → Accessibility.
- **Full screen on the phone**: iPhone/iPad, Safari → Share → Add to Home Screen; Android, Chrome → ⋮ → Add to Home screen.

To change keys, open the iStreamPad window → **Keys**: click a key to edit its label, icon, colors and action, or an empty cell to add one. Changes reach the phone right away.

## Development
See `AGENTS.md` for the map and commands, `docs/architecture.md` for how the parts connect. `npm run dist` builds the installer for the current system into `release/dist`; pushing a tag `v*` builds both and publishes a Release.

## Credits
Proudly developed by Jason Mello. Inspired by [PadNook](https://github.com/AgaresFX/PadNook) (MIT), a Windows macro pad. See `THIRD-PARTY-NOTICES.md`.

## License
iStreamPad is free software under the [GNU General Public License v3.0 or later](LICENSE) (GPL-3.0-or-later). You can use, study, change and share it; copies and changed versions you distribute must stay under the same license, with their source code. Code adapted from PadNook keeps its MIT notice in `THIRD-PARTY-NOTICES.md`.

---

## Português
Licença: GPL-3.0-or-later (software livre; quem distribuir versões modificadas precisa manter a mesma licença e publicar o código).

<img src="docs/screenshots/phone-deck.png" alt="iStreamPad no iPhone" width="200">

O iStreamPad transforma o celular ou tablet que você já tem num **controlador de live para o OBS Studio**, no Mac e no Windows. Pelo Wi-Fi de casa, numa grade de botões no iPhone, iPad ou Android, você entra ao vivo, grava, troca de cena, muta o microfone, salva replay e dispara atalhos de teclado e sons. Sem nuvem e sem conta.

Exemplos: um toque para entrar ao vivo (a tecla fica vermelha com "LIVE"), trocar de cena (a cena no ar fica azul, e a pasta **All scenes** mostra todas as cenas do seu OBS), mutar o microfone com o ícone cortado, uma sequência "começar a live" (cena de espera → ao vivo → câmera), salvar replay com som, atalhos de teclado e abrir o painel da Twitch. Tudo se edita na aba **Keys** do computador.

Para instalar: baixe na página **Releases** o `.dmg` (Mac) ou o `iStreamPad-Setup.exe` (Windows). Na primeira vez, o Mac pede **Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim**, e o Windows pede **Mais informações → Executar assim mesmo**, porque o instalador ainda não é assinado. Depois leia o QR code com a câmera do celular. No OBS, ative **Ferramentas → Configurações do servidor WebSocket**.

## Español
Licencia: GPL-3.0-or-later (software libre; quien distribuya versiones modificadas debe mantener la misma licencia y publicar el código).

iStreamPad convierte tu teléfono o tablet en un **controlador para transmisiones en OBS Studio**, en Mac y Windows. Por el Wi-Fi de tu casa, con una cuadrícula de botones en iPhone, iPad o Android, puedes salir en vivo, grabar, cambiar de escena, silenciar el micrófono, guardar repeticiones y lanzar atajos de teclado y sonidos. Sin nube y sin cuenta.

Ejemplos: salir en vivo con un toque (la tecla se pone roja con "LIVE"), cambiar de escena (la escena al aire se pone azul y la carpeta **All scenes** muestra todas tus escenas de OBS), silenciar el micrófono con el icono tachado, una secuencia "empezar el directo" (escena de espera → en vivo → cámara), guardar repeticiones con sonido, atajos de teclado y abrir el panel de Twitch. Todo se edita en la pestaña **Keys** del ordenador.

Para instalarlo: descarga en la página **Releases** el `.dmg` (Mac) o `iStreamPad-Setup.exe` (Windows). La primera vez, Mac pide **Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente**, y Windows pide **Más información → Ejecutar de todas formas**, porque el instalador aún no está firmado. Luego escanea el código QR con la cámara del teléfono. En OBS, activa **Herramientas → Configuración del servidor WebSocket**.
