// Takes the README screenshots: starts the demo OBS and the headless agent, pairs a pretend
// iPhone, sets some live state, and captures the phone, tablet and desktop pages with Electron.
// Run: npm run screenshots   (needs `npm run build -w webapp` first; writes docs/screenshots/)
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow } from 'electron';
import WebSocket from 'ws';
import { startDemoObs } from './demo-obs.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs/screenshots');
const OBS_PORT = 4466;
const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startAgent(dataDir) {
  return new Promise((ok, fail) => {
    // Own process group, so stopping it also stops the tsx child.
    const p = spawn('npx', ['tsx', 'agent/src/headless.ts'], { cwd: root, detached: true, env: { ...process.env, ISTREAMPAD_DATA: dataDir } });
    let text = '';
    const timer = setTimeout(() => fail(new Error(`agent did not start:\n${text}`)), 20_000);
    p.stdout.on('data', (d) => {
      text += d;
      const desk = /(http:\/\/127\.0\.0\.1:(\d+)\/#desktop=[\w-]+)/.exec(text);
      const code = /Pairing code: (\d{6})/.exec(text);
      if (desk && code) {
        clearTimeout(timer);
        ok({ proc: p, desktopUrl: desk[1], port: Number(desk[2]), code: code[1] });
      }
    });
    p.stderr.on('data', (d) => (text += d));
  });
}

/** Tells the agent (as the desktop window) to use the demo OBS port. */
async function pointAgentToDemo(agent) {
  const ws = new WebSocket(`ws://127.0.0.1:${agent.port}/ws`);
  await new Promise((ok, fail) => ws.once('open', ok).once('error', fail));
  ws.send(JSON.stringify({ t: 'desktop', secret: new URL(agent.desktopUrl).hash.replace('#desktop=', '') }));
  ws.send(JSON.stringify({ t: 'setObs', host: '127.0.0.1', port: OBS_PORT }));
  await sleep(500);
  ws.close();
}

function page({ width, height, zoom = 1, partition, ua }) {
  const win = new BrowserWindow({
    width: width * zoom,
    height: height * zoom,
    show: false,
    useContentSize: true,
    backgroundColor: '#0f1012',
    webPreferences: { offscreen: true, partition, zoomFactor: zoom },
  });
  if (ua) win.webContents.setUserAgent(ua);
  return win;
}

async function until(win, js, what, ms = 10_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await win.webContents.executeJavaScript(js).catch(() => false)) return;
    await sleep(100);
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function shot(win, name) {
  await sleep(400); // let transitions finish
  const img = await win.webContents.capturePage();
  writeFileSync(join(out, name), img.toPNG());
  console.log(`  ${name} ${img.getSize().width}x${img.getSize().height}`);
}

const clickKey = (label) =>
  `(() => { const b = [...document.querySelectorAll('button.key, button.edit-key')].find((x) => x.querySelector('.key-label')?.textContent === ${JSON.stringify(label)}); if (!b) return false; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); b.click(); return true; })()`;

app.disableHardwareAcceleration();
app.on('window-all-closed', () => {}); // windows come and go; quit only at the end
app.whenReady().then(async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'istreampad-shots-'));
  const obs = startDemoObs({ port: OBS_PORT });
  let agent;
  try {
    await obs.ready;
    agent = await startAgent(dataDir);
    await pointAgentToDemo(agent);
    const base = agent.desktopUrl.split('/#')[0];
    console.log(`Agent on ${base}, demo OBS on ${OBS_PORT}`);

    // 1. Pairing screen (a device that is not paired yet).
    const fresh = page({ width: 390, height: 844, zoom: 2, partition: 'fresh', ua: IPHONE_UA });
    await fresh.loadURL(base + '/');
    await until(fresh, `!!document.querySelector('.code-input')`, 'pairing screen');
    await shot(fresh, 'phone-pair.png');
    fresh.destroy();

    // 2. Paired iPhone with live state.
    const phone = page({ width: 390, height: 844, zoom: 2, partition: 'phone', ua: IPHONE_UA });
    // The app rewrites the address after reading the code, which Electron reports as a failed load.
    await phone.loadURL(`${base}/#pair=${agent.code}`).catch(() => {});
    await until(phone, `document.querySelectorAll('.key').length > 5 && !document.querySelector('.status-note')`, 'deck connected to OBS');
    obs.set.streaming(true);
    obs.set.recording(true);
    obs.set.scene('Camera');
    obs.set.muted('Mic/Aux', true);
    await until(phone, `document.body.innerText.includes('LIVE')`, 'live state');
    await shot(phone, 'phone-deck.png');

    // 3. The "All scenes" folder, filled from OBS.
    await phone.webContents.executeJavaScript(clickKey('All scenes'));
    await until(phone, `document.body.innerText.includes('Just chatting')`, 'scenes folder');
    await shot(phone, 'phone-scenes.png');
    phone.destroy();

    // 4. Tablet in landscape.
    const tablet = page({ width: 1180, height: 820, partition: 'phone', ua: IPHONE_UA.replace('iPhone', 'iPad') });
    await tablet.loadURL(base + '/');
    await until(tablet, `document.body.innerText.includes('LIVE')`, 'tablet deck');
    await shot(tablet, 'tablet-landscape.png');
    tablet.destroy();

    // 5. Desktop window: editor with a key selected, then the Connect tab.
    const desk = page({ width: 1280, height: 860, partition: 'desk' });
    await desk.loadURL(agent.desktopUrl).catch(() => {});
    await until(desk, `document.querySelectorAll('.edit-key').length > 5`, 'editor');
    await desk.webContents.executeJavaScript(clickKey('Camera'));
    await until(desk, `!!document.querySelector('.panel-head h3') && document.querySelector('.panel-head h3').textContent === 'Camera'`, 'key panel');
    await shot(desk, 'desktop-editor.png');
    await desk.webContents.executeJavaScript(`[...document.querySelectorAll('.tabs button')].find((b) => b.textContent === 'Connect').click()`);
    await until(desk, `!!document.querySelector('.qr')`, 'connect tab');
    await shot(desk, 'desktop-connect.png');
    desk.destroy();
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    if (agent) {
      try {
        process.kill(-agent.proc.pid, 'SIGTERM');
      } catch {
        agent.proc.kill();
      }
    }
    await obs.close();
    rmSync(dataDir, { recursive: true, force: true });
    app.quit();
  }
});
