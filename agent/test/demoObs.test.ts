// The demo OBS must work with the real obs-websocket-js client, through ObsBridge.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { startDemoObs } from '../../scripts/demo-obs.mjs';
import { ActionRunner } from '../src/core/actions';
import { createObsClient, ObsBridge } from '../src/core/obs';

const PORT = 4499;
const demo = startDemoObs({ port: PORT });
let bridge: ObsBridge;

afterAll(async () => {
  await bridge?.stop();
  await demo.close();
});

describe('demo OBS with the real client', () => {
  it('connects, reads state, runs commands and follows events', async () => {
    await demo.ready;
    bridge = new ObsBridge(await createObsClient(), () => ({ host: '127.0.0.1', port: PORT }));
    bridge.start();
    await vi.waitFor(() => expect(bridge.state.scenes).toEqual(['Camera', 'Screen', 'Be right back', 'Just chatting']), { timeout: 5000 });
    expect(bridge.state.scene).toBe('Camera');
    expect(bridge.state.muted).toEqual({ 'Mic/Aux': false, 'Desktop Audio': false, Music: false });

    const run = new ActionRunner(bridge, { open: async () => {}, pressKeys: async () => {}, playSound: async () => {}, stopSounds: async () => {} });
    const ctx = { navigate: () => {} };
    await run.run({ type: 'obs', command: 'setScene', scene: 'Screen' }, ctx);
    await vi.waitFor(() => expect(bridge.state.scene).toBe('Screen'));
    await run.run({ type: 'obs', command: 'toggleStream' }, ctx);
    await vi.waitFor(() => expect(bridge.state.streaming).toBe(true));
    await expect(run.run({ type: 'obs', command: 'setScene', scene: 'Nope' }, ctx)).rejects.toThrow(/Nope/);

    demo.set.muted('Mic/Aux', true); // changed "in OBS"
    await vi.waitFor(() => expect(bridge.state.muted['Mic/Aux']).toBe(true));
  });
});
