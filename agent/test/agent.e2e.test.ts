// Starts the real agent (HTTP + WebSocket) against the fake OBS and drives it like the webapp does.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { ServerMsg } from '@istreampad/shared';
import { startAgent, type RunningAgent } from '../src/core/agent';
import { FakeObs } from './fakeObs';

let agent: RunningAgent;
let dir: string;
const fake = new FakeObs();
const secrets = new Map<string, string>();
let agentToken = '';

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'istreampad-e2e-'));
  const web = join(dir, 'web');
  mkdirSync(web);
  writeFileSync(join(web, 'index.html'), '<!doctype html><title>iStreamPad</title>');
  agent = await startAgent({
    dataDir: join(dir, 'data'),
    webRoot: web,
    port: 0,
    makeObsClient: fake.client,
    secrets: { get: (n) => secrets.get(n), set: (n, v) => (v === undefined ? secrets.delete(n) : secrets.set(n, v)) },
    platform: { open: async () => {}, pressKeys: async () => {}, playSound: async () => {}, stopSounds: async () => {} },
  });
});

afterAll(async () => {
  await agent.stop();
  rmSync(dir, { recursive: true, force: true });
});

/** A socket that collects messages and lets the test wait for one of a type. */
async function client(origin?: string) {
  const ws = new WebSocket(`ws://127.0.0.1:${agent.port}/ws`, origin ? { origin } : {});
  const inbox: ServerMsg[] = [];
  const waiters: (() => void)[] = [];
  ws.on('message', (d) => {
    inbox.push(JSON.parse(d.toString()) as ServerMsg);
    for (const w of waiters.splice(0)) w();
  });
  await new Promise<void>((ok, fail) => {
    ws.on('open', () => ok());
    ws.on('error', fail);
  });
  const next = async <T extends ServerMsg['t']>(t: T, match: (m: Extract<ServerMsg, { t: T }>) => boolean = () => true) => {
    for (;;) {
      const i = inbox.findIndex((m) => m.t === t && match(m as Extract<ServerMsg, { t: T }>));
      if (i >= 0) return inbox.splice(i, 1)[0] as Extract<ServerMsg, { t: T }>;
      await new Promise<void>((ok, fail) => {
        const timer = setTimeout(() => fail(new Error(`timeout waiting for ${t}`)), 3000);
        waiters.push(() => {
          clearTimeout(timer);
          ok();
        });
      });
    }
  };
  return { ws, next, send: (m: object) => ws.send(JSON.stringify(m)) };
}

describe('agent end to end', () => {
  it('serves the webapp shell', async () => {
    const r = await fetch(`http://127.0.0.1:${agent.port}/some/route`);
    expect(r.status).toBe(200);
    expect(await r.text()).toContain('iStreamPad');
    expect((await fetch(`http://127.0.0.1:${agent.port}/../../etc/passwd.txt`)).status).toBe(404);
  });

  it('refuses a socket opened by another website', async () => {
    await expect(client('https://evil.example')).rejects.toThrow(/403/);
  });

  it('pairs a phone, then runs keys and pushes OBS state', async () => {
    const phone = await client();
    phone.send({ t: 'hello' });
    await phone.next('needPair');
    phone.send({ t: 'press', keyId: 'live' });
    await phone.next('needPair'); // not paired yet: nothing runs

    phone.send({ t: 'pair', code: agent.pairing.current().code, deviceName: 'iPhone' });
    const { token } = await phone.next('paired');
    agentToken = token;
    expect((await phone.next('profile')).profile.name).toBe('Streaming');
    await phone.next('state', (m) => m.state.obs.connected);

    phone.send({ t: 'press', keyId: 'scene-screen' });
    expect(await phone.next('result', (m) => m.keyId === 'scene-screen')).toMatchObject({ ok: true });
    await phone.next('state', (m) => m.state.obs.scene === 'Screen');

    // Auto-filled scene keys switch to any scene OBS has.
    phone.send({ t: 'press', keyId: 'obs-scene:Be right back' });
    const brb = await phone.next('state', (m) => m.state.obs.scene === 'Be right back');
    expect(brb.state.obs.scenes).toEqual(['Camera', 'Screen', 'Be right back']);

    phone.send({ t: 'press', keyId: 'mic' });
    await phone.next('state', (m) => m.state.obs.muted['Mic/Aux'] === true);

    phone.send({ t: 'press', keyId: 'shortcuts' });
    expect(await phone.next('nav')).toEqual({ t: 'nav', to: 'shortcuts' });

    // Unknown OBS scene: the error reaches the phone.
    fake.scenes = fake.scenes.filter((s) => s !== 'Be right back');
    phone.send({ t: 'press', keyId: 'scene-brb' });
    expect(await phone.next('result', (m) => m.keyId === 'scene-brb')).toMatchObject({ ok: false, error: expect.stringContaining('Be right back') });
    phone.ws.close();

    // The token works on a new connection.
    const again = await client();
    again.send({ t: 'hello', token });
    await again.next('profile');
    again.ws.close();
  });

  it('only the desktop window with the secret gets pairing info', async () => {
    const stranger = await client();
    stranger.send({ t: 'desktop', secret: 'x'.repeat(32) });
    expect(await stranger.next('error')).toEqual({ t: 'error', message: 'Not allowed.' });
    stranger.send({ t: 'newCode' });
    stranger.ws.close();

    const secret = new URL(agent.desktopUrl()).hash.replace('#desktop=', '');
    const desk = await client();
    desk.send({ t: 'desktop', secret });
    const { info } = await desk.next('desktopInfo');
    expect(info.code).toMatch(/^\d{6}$/);
    expect(info.qr).toMatch(/^data:image\/png;base64,/);
    expect(info.devices.map((d) => d.name)).toContain('iPhone');

    // The editor saves a profile; the phone gets it; a broken one is refused.
    const listener = await client();
    listener.send({ t: 'hello', token: agentToken });
    const before = (await listener.next('profile')).profile;
    const edited = { ...before, pages: before.pages.map((pg) => (pg.id === 'main' ? { ...pg, keys: pg.keys.filter((k) => k.id !== 'vcam') } : pg)) };
    desk.send({ t: 'saveProfile', profile: edited });
    expect(await desk.next('saved')).toEqual({ t: 'saved', ok: true });
    const pushed = (await listener.next('profile')).profile;
    expect(pushed.pages[0]!.keys.map((k) => k.id)).not.toContain('vcam');
    desk.send({ t: 'saveProfile', profile: { ...edited, homePageId: 'nowhere' } });
    expect(await desk.next('saved')).toMatchObject({ ok: false, error: expect.stringMatching(/home page/) });
    listener.send({ t: 'press', keyId: 'vcam' });
    expect(await listener.next('result')).toMatchObject({ ok: false });
    // A phone cannot save.
    listener.send({ t: 'saveProfile', profile: before });
    expect(await listener.next('saved')).toMatchObject({ ok: false, error: 'Not allowed.' });
    listener.ws.close();

    desk.send({ t: 'setObs', host: '127.0.0.1', port: 4455, password: 'pw' });
    const after = await desk.next('desktopInfo', (m) => m.info.obs.hasPassword);
    expect(after.info.obs.hasPassword).toBe(true);
    expect(JSON.stringify(after)).not.toContain('"pw"');
    desk.ws.close();
  });
});
