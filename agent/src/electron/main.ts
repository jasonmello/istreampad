// Electron entry: tray icon, desktop window, encrypted secrets, sound player.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, Menu, nativeImage, safeStorage, shell, systemPreferences, Tray } from 'electron';
import { startAgent, type RunningAgent, type SecretBox } from '../core/agent';
import { pressKeys } from '../core/hotkeys';
import { createObsClient } from '../core/obs';
import type { Platform } from '../core/actions';

const dist = __dirname; // agent/dist/electron
const res = (f: string) => join(dist, '..', f);

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let agent: RunningAgent | null = null;
let tray: Tray | null = null;
let win: BrowserWindow | null = null;
let soundWin: BrowserWindow | null = null;

function secretsBox(): SecretBox {
  const path = join(app.getPath('userData'), 'secrets.json');
  const read = (): Record<string, string> => {
    try {
      return JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>;
    } catch {
      return {};
    }
  };
  return {
    get(name) {
      const v = read()[name];
      if (!v || !safeStorage.isEncryptionAvailable()) return undefined;
      try {
        return safeStorage.decryptString(Buffer.from(v, 'base64'));
      } catch {
        return undefined;
      }
    },
    set(name, value) {
      const all = read();
      if (value === undefined) delete all[name];
      else {
        if (!safeStorage.isEncryptionAvailable()) throw new Error('This system cannot encrypt the password.');
        all[name] = safeStorage.encryptString(value).toString('base64');
      }
      writeFileSync(path, JSON.stringify(all, null, 2), { mode: 0o600 });
    },
  };
}

async function soundWindow(): Promise<BrowserWindow> {
  if (soundWin && !soundWin.isDestroyed()) return soundWin;
  soundWin = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true, sandbox: true } });
  await soundWin.loadFile(res('sound.html'));
  return soundWin;
}

function electronPlatform(): Platform {
  return {
    async open(target) {
      if (/^[a-z][a-z0-9+.-]*:\/\//i.test(target)) {
        if (!/^(https?|obsidian|spotify|steam|discord|twitch):/i.test(target)) throw new Error('This kind of link is not allowed.');
        await shell.openExternal(target);
        return;
      }
      const err = await shell.openPath(target);
      if (err) throw new Error(err);
    },
    async pressKeys(keys) {
      if (process.platform === 'darwin' && !systemPreferences.isTrustedAccessibilityClient(false)) {
        systemPreferences.isTrustedAccessibilityClient(true); // shows the macOS prompt
        throw new Error('Allow iStreamPad in System Settings → Privacy & Security → Accessibility, then try again.');
      }
      await pressKeys(keys);
    },
    async playSound(file, volume) {
      if (!existsSync(file)) throw new Error(`Sound file not found: ${file}`);
      const w = await soundWindow();
      const ok = await w.webContents.executeJavaScript(`play(${JSON.stringify(pathToFileURL(file).href)}, ${volume})`);
      if (ok !== true) throw new Error(String(ok));
    },
    async stopSounds() {
      if (soundWin && !soundWin.isDestroyed()) await soundWin.webContents.executeJavaScript('stopAll()');
    },
  };
}

function openWindow(): void {
  if (!agent) return;
  if (win && !win.isDestroyed()) {
    win.show();
    win.focus();
    return;
  }
  win = new BrowserWindow({
    width: 980,
    height: 720,
    minWidth: 640,
    minHeight: 480,
    title: 'iStreamPad',
    backgroundColor: '#0f1012',
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  win.setMenuBarVisibility(false);
  // Links inside the page open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  void win.loadURL(agent.desktopUrl());
  win.on('closed', () => (win = null));
}

function buildTray(): void {
  const icon = nativeImage.createFromPath(res(process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png'));
  if (process.platform === 'darwin') icon.setTemplateImage(true);
  tray = new Tray(icon);
  tray.setToolTip('iStreamPad');
  const menu = () =>
    Menu.buildFromTemplate([
      { label: 'Open iStreamPad (pair a phone, OBS settings)', click: openWindow },
      { type: 'separator' },
      {
        label: 'Start with the computer',
        type: 'checkbox',
        checked: app.getLoginItemSettings().openAtLogin,
        click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked }),
      },
      { label: 'Open data folder', click: () => void shell.openPath(app.getPath('userData')) },
      { type: 'separator' },
      { label: 'Quit iStreamPad', click: () => app.quit() },
    ]);
  // Left click opens the window; right click shows the menu (rebuilt so the checkbox is current).
  tray.on('click', openWindow);
  if (process.platform === 'darwin') tray.on('right-click', () => tray?.popUpContextMenu(menu()));
  else {
    tray.setContextMenu(menu());
    tray.on('right-click', () => tray?.setContextMenu(menu()));
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', openWindow);
  app.on('window-all-closed', () => {
    // Keep running in the tray.
  });
  app.on('activate', openWindow);
  app.on('before-quit', () => void agent?.stop());

  void app.whenReady().then(async () => {
    if (process.platform === 'darwin') app.dock?.hide();
    agent = await startAgent({
      dataDir: app.getPath('userData'),
      webRoot: res('web'),
      platform: electronPlatform(),
      secrets: secretsBox(),
      makeObsClient: await createObsClient(),
      log: (m) => console.log(`[istreampad] ${m}`),
    });
    buildTray();
    // First run: show the pairing window right away.
    if (!agent.pairing.devices().length) openWindow();
  });
}
