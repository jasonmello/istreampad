import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActionRunner, type Platform } from '../src/core/actions';
import { keyName } from '../src/core/hotkeys';
import { JsonFile } from '../src/core/jsonFile';
import { isLocalAddress, isLoopback } from '../src/core/lan';
import { ObsBridge } from '../src/core/obs';
import { CODE_TTL_MS, MAX_FAILED_ATTEMPTS, Pairing, type SecurityData } from '../src/core/pairing';
import { FakeObs } from './fakeObs';

const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'istreampad-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('pairing', () => {
  const setup = () => {
    let now = 1_000_000;
    const store = new JsonFile<SecurityData>(join(tmp(), 'security.json'), () => ({ devices: [] }));
    const p = new Pairing(store, () => now);
    return { p, store, advance: (ms: number) => (now += ms) };
  };

  it('pairs once with the right code and stores only a hash', () => {
    const { p, store } = setup();
    const { code } = p.current();
    const r = p.pair(code, 'iPhone');
    expect('token' in r).toBe(true);
    if (!('token' in r)) return;
    expect(JSON.stringify(store.get())).not.toContain(r.token);
    expect(p.verify(r.token)?.name).toBe('iPhone');
    expect(p.pair(code, 'Other')).toEqual({ error: expect.stringMatching(/expired/) });
  });

  it('rejects an expired code', () => {
    const { p, advance } = setup();
    const { code } = p.current();
    advance(CODE_TTL_MS + 1);
    expect(p.pair(code, 'x')).toHaveProperty('error');
  });

  it('drops the code after too many wrong attempts', () => {
    const { p } = setup();
    const { code } = p.current();
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i++) expect(p.pair(wrong, 'x')).toEqual({ error: 'Wrong code.' });
    expect(p.pair(code, 'x')).toHaveProperty('error');
  });

  it('revoked devices can no longer connect', () => {
    const { p } = setup();
    const r = p.pair(p.current().code, 'iPad');
    if (!('token' in r)) throw new Error('pair failed');
    expect(p.revoke(r.device.id)).toBe(true);
    expect(p.verify(r.token)).toBeUndefined();
  });
});

describe('LAN filter', () => {
  it('accepts loopback and private ranges only', () => {
    for (const ip of ['127.0.0.1', '::1', '::ffff:192.168.1.20', '10.0.0.5', '172.20.1.1', '169.254.3.3', 'fe80::1', 'fd12:3456::1']) {
      expect(isLocalAddress(ip), ip).toBe(true);
    }
    for (const ip of ['8.8.8.8', '172.32.0.1', '::ffff:1.2.3.4', '2001:db8::1', undefined]) {
      expect(isLocalAddress(ip), String(ip)).toBe(false);
    }
    expect(isLoopback('::ffff:127.0.0.1')).toBe(true);
    expect(isLoopback('192.168.0.2')).toBe(false);
  });
});

describe('hotkey names', () => {
  it('maps mod to Cmd on macOS and Ctrl on Windows', () => {
    expect(keyName('mod', 'darwin')).toBe('LeftCmd');
    expect(keyName('mod', 'win32')).toBe('LeftControl');
    expect(keyName('Shift')).toBe('LeftShift');
    expect(keyName('k')).toBe('K');
    expect(keyName('4')).toBe('Num4');
    expect(keyName('F13')).toBe('F13');
    expect(() => keyName('F25')).toThrow(/Unknown key/);
  });
});

describe('ActionRunner', () => {
  const platform = (): Platform & { log: string[] } => {
    const log: string[] = [];
    return {
      log,
      open: async (t) => void log.push(`open ${t}`),
      pressKeys: async (k) => void log.push(`keys ${k.join('+')}`),
      playSound: async (f, v) => void log.push(`sound ${f} ${v}`),
      stopSounds: async () => void log.push('stop'),
    };
  };

  it('maps OBS commands to obs-websocket requests', async () => {
    const calls: unknown[] = [];
    const r = new ActionRunner({ call: async (...a) => void calls.push(a) }, platform());
    const ctx = { navigate: () => {} };
    await r.run({ type: 'obs', command: 'toggleStream' }, ctx);
    await r.run({ type: 'obs', command: 'setScene', scene: 'Camera' }, ctx);
    await r.run({ type: 'obs', command: 'toggleMute', input: 'Mic/Aux' }, ctx);
    expect(calls).toEqual([
      ['ToggleStream'],
      ['SetCurrentProgramScene', { sceneName: 'Camera' }],
      ['ToggleInputMute', { inputName: 'Mic/Aux' }],
    ]);
    await expect(r.run({ type: 'obs', command: 'setScene' }, ctx)).rejects.toThrow(/scene/);
  });

  it('runs a sequence with waits and stops at the first failure', async () => {
    const p = platform();
    const sleeps: number[] = [];
    const r = new ActionRunner({ call: async () => {} }, p, async (ms) => void sleeps.push(ms));
    await expect(
      r.run(
        {
          type: 'multi',
          steps: [
            { action: { type: 'hotkey', keys: ['mod', 'c'] }, delayMs: 200 },
            { action: { type: 'open', target: '  ' } },
            { action: { type: 'stopSounds' } },
          ],
        },
        { navigate: () => {} },
      ),
    ).rejects.toThrow(/Nothing to open/);
    expect(p.log).toEqual(['keys mod+c']);
    expect(sleeps).toEqual([200]);
  });

  it('clamps sound volume', async () => {
    const p = platform();
    await new ActionRunner({ call: async () => {} }, p).run({ type: 'sound', file: '/a.mp3', volume: 3 }, { navigate: () => {} });
    expect(p.log).toEqual(['sound /a.mp3 1']);
  });
});

describe('ObsBridge', () => {
  it('reads the state on connect and follows events', async () => {
    const fake = new FakeObs();
    const bridge = new ObsBridge(fake.client, () => ({ host: '127.0.0.1', port: 4455 }));
    bridge.start();
    await vi.waitFor(() => expect(bridge.state.connected).toBe(true));
    await vi.waitFor(() => expect(bridge.state.scenes).toEqual(['Camera', 'Screen', 'Be right back']));
    expect(bridge.state.muted).toEqual({ 'Mic/Aux': false, 'Desktop Audio': false });
    expect(bridge.state.replayBuffer).toBe(false);

    await bridge.call('ToggleStream');
    expect(bridge.state.streaming).toBe(true);
    fake.emit('RecordStateChanged', { outputActive: true, outputState: 'OBS_WEBSOCKET_OUTPUT_PAUSED' });
    expect(bridge.state.recordPaused).toBe(true);
    await bridge.stop();
    expect(bridge.state.connected).toBe(false);
  });

  it('explains why it cannot connect', async () => {
    const fake = new FakeObs();
    fake.password = 'secret';
    const bridge = new ObsBridge(fake.client, () => ({ host: '127.0.0.1', port: 4455, password: 'nope' }));
    bridge.start();
    await vi.waitFor(() => expect(bridge.state.error).toBe('Wrong OBS WebSocket password.'));
    await bridge.stop();

    fake.refuse = true;
    const b2 = new ObsBridge(fake.client, () => ({ host: '127.0.0.1', port: 4455 }));
    b2.start();
    await vi.waitFor(() => expect(b2.state.error).toMatch(/OBS is closed/));
    await expect(b2.call('ToggleStream')).rejects.toThrow(/OBS is closed/);
    await b2.stop();
  });
});
