# LiveDeck

Turn the phone or tablet you already own into a stream controller for **OBS Studio**. Go live, record, switch scenes, mute the mic, save a replay, fire keyboard shortcuts and sounds, from a grid of keys on an iPhone, iPad or Android, over your home Wi-Fi. Runs on **Mac and Windows**. No cloud, no account.

[Português](#português) · [Español](#español)

> Status: early MVP. Installers are not code-signed yet, so Mac and Windows ask for one extra click the first time (below).

## What it does
- **OBS Studio** (28 or later, through its built-in WebSocket server): start/stop stream and recording, pause recording, save replay, replay buffer, virtual camera, switch scene, mute a source.
- **Live state on the keys**: the live key turns red and says LIVE, the current scene lights up, a muted mic shows a crossed-out icon.
- **All your scenes, automatically**: the "All scenes" folder has one key per scene in your OBS and follows it when you add or rename scenes.
- **Shortcuts**: keyboard shortcuts, open an app, file or website, play a sound, run several steps in a row ("Start show": BRB scene, go live, wait, camera).
- **Folders and toggles**, portrait and landscape.
- **Private by design**: the phone pairs with a QR code and a 6-digit code; only devices on your home network can connect; the OBS password stays encrypted on your computer.

## Install
Download the installer from the repository's **Releases** page:
- **Mac**: `LiveDeck-<version>-mac-arm64.dmg` (Apple Silicon, M1 or newer) or `-mac-x64.dmg` (Intel). Open it and drag LiveDeck to Applications.
  - First launch: macOS says it cannot verify the app. Open **System Settings → Privacy & Security**, scroll down and click **Open Anyway** next to LiveDeck, then confirm.
  - LiveDeck lives in the menu bar (no Dock icon).
- **Windows**: `LiveDeck-Setup-<version>.exe`. It installs for your user, no admin needed.
  - First launch: if "Windows protected your PC" appears, click **More info → Run anyway**.
  - When Windows Firewall asks, allow **Private networks**. LiveDeck lives next to the clock.

## Run from source
Needs Node.js 24.

```bash
npm install
```

```bash
npm start
```

LiveDeck opens a window with a QR code. Scan it with the phone camera (same Wi-Fi). In OBS, turn on **Tools → WebSocket Server Settings → Enable WebSocket server**, then type its password in the LiveDeck window.

- **macOS**: for keyboard shortcuts, allow LiveDeck in System Settings → Privacy & Security → Accessibility.
- **Full screen on the phone**: iPhone/iPad, Safari → Share → Add to Home Screen; Android, Chrome → ⋮ → Add to Home screen.

To change keys, open the LiveDeck window → **Keys**: click a key to edit its label, icon, colors and action, or an empty cell to add one. Changes reach the phone right away.

## Development
See `AGENTS.md` for the map and commands, `docs/architecture.md` for how the parts connect. `npm run dist` builds the installer for the current system into `release/dist`; pushing a tag `v*` builds both and publishes a Release.

## Credits
Proudly developed by Jason Mello. Inspired by [PadNook](https://github.com/AgaresFX/PadNook) (MIT), a Windows macro pad. See `THIRD-PARTY-NOTICES.md`.

## License
LiveDeck is free software under the [GNU General Public License v3.0 or later](LICENSE) (GPL-3.0-or-later). You can use, study, change and share it; copies and changed versions you distribute must stay under the same license, with their source code. Code adapted from PadNook keeps its MIT notice in `THIRD-PARTY-NOTICES.md`.

---

## Português
Licença: GPL-3.0-or-later (software livre; quem distribuir versões modificadas precisa manter a mesma licença e publicar o código).

O LiveDeck transforma o celular ou tablet que você já tem num **controlador de live para o OBS Studio**, no Mac e no Windows. Pelo Wi-Fi de casa, numa grade de botões no iPhone, iPad ou Android, você entra ao vivo, grava, troca de cena, muta o microfone, salva replay e dispara atalhos de teclado e sons. Sem nuvem e sem conta.

Para instalar: baixe na página **Releases** o `.dmg` (Mac) ou o `LiveDeck-Setup.exe` (Windows). Na primeira vez, o Mac pede **Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim**, e o Windows pede **Mais informações → Executar assim mesmo**, porque o instalador ainda não é assinado. Depois leia o QR code com a câmera do celular. No OBS, ative **Ferramentas → Configurações do servidor WebSocket**.

## Español
Licencia: GPL-3.0-or-later (software libre; quien distribuya versiones modificadas debe mantener la misma licencia y publicar el código).

LiveDeck convierte tu teléfono o tablet en un **controlador para transmisiones en OBS Studio**, en Mac y Windows. Por el Wi-Fi de tu casa, con una cuadrícula de botones en iPhone, iPad o Android, puedes salir en vivo, grabar, cambiar de escena, silenciar el micrófono, guardar repeticiones y lanzar atajos de teclado y sonidos. Sin nube y sin cuenta.

Para instalarlo: descarga en la página **Releases** el `.dmg` (Mac) o `LiveDeck-Setup.exe` (Windows). La primera vez, Mac pide **Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente**, y Windows pide **Más información → Ejecutar de todas formas**, porque el instalador aún no está firmado. Luego escanea el código QR con la cámara del teléfono. En OBS, activa **Herramientas → Configuración del servidor WebSocket**.
