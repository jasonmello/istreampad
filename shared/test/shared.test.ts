import { describe, expect, it } from 'vitest';
import { defaultConfig, EMPTY_OBS, effectiveStyle, isKeyActive, parseClientMsg, placeKeys, type KeyDef, type LiveState } from '../src';

const k = (id: string, span?: { w: number; h: number }): KeyDef => ({ id, kind: 'action', style: { label: id, color: '#000' }, span });

describe('placeKeys', () => {
  it('flows keys in order and skips cells taken by big keys', () => {
    const { placed, hidden } = placeKeys([k('a', { w: 2, h: 2 }), k('b'), k('c'), k('d')], { rows: 3, cols: 3 });
    expect(placed.map((p) => [p.key.id, p.r, p.c])).toEqual([
      ['a', 0, 0],
      ['b', 0, 2],
      ['c', 1, 2],
      ['d', 2, 0],
    ]);
    expect(hidden).toEqual([]);
  });

  it('hides keys that do not fit', () => {
    const { placed, hidden } = placeKeys([k('a'), k('b'), k('c')], { rows: 1, cols: 2 });
    expect(placed).toHaveLength(2);
    expect(hidden.map((x) => x.id)).toEqual(['c']);
  });
});

describe('key state', () => {
  const live = (p: Partial<LiveState['obs']>, toggles = {}): LiveState => ({ obs: { ...EMPTY_OBS, ...p }, toggles });

  it('uses the active style while OBS is live', () => {
    const key = defaultConfig().profiles[0]!.pages[0]!.keys.find((x) => x.id === 'live')!;
    expect(effectiveStyle(key, live({ streaming: false })).label).toBe('Go live');
    expect(effectiveStyle(key, live({ streaming: true })).label).toBe('LIVE');
  });

  it('matches the current scene and muted inputs', () => {
    const scene: KeyDef = { ...k('s'), indicator: { kind: 'obsScene', scene: 'Camera' } };
    const mic: KeyDef = { ...k('m'), indicator: { kind: 'obsMuted', input: 'Mic/Aux' } };
    expect(isKeyActive(scene, live({ scene: 'Camera' }))).toBe(true);
    expect(isKeyActive(scene, live({ scene: 'Screen' }))).toBe(false);
    expect(isKeyActive(mic, live({ muted: { 'Mic/Aux': true } }))).toBe(true);
  });

  it('toggle keys follow their own state by default', () => {
    const t: KeyDef = { ...k('t'), kind: 'toggle' };
    expect(isKeyActive(t, live({}, { t: true }))).toBe(true);
    expect(isKeyActive(t, live({}, {}))).toBe(false);
  });
});

describe('parseClientMsg', () => {
  it('accepts valid messages', () => {
    expect(parseClientMsg('{"t":"press","keyId":"live"}')).toEqual({ t: 'press', keyId: 'live' });
    expect(parseClientMsg('{"t":"setObs","host":"127.0.0.1","port":4455}')).toMatchObject({ t: 'setObs', port: 4455 });
  });

  it('rejects malformed or unknown messages', () => {
    for (const raw of ['nope', '[]', '{"t":"press"}', '{"t":"press","keyId":5}', '{"t":"setObs","host":"x","port":70000}', '{"t":"rm -rf"}']) {
      expect(parseClientMsg(raw)).toBeNull();
    }
    expect(parseClientMsg('{"t":"hello","token":"' + 'x'.repeat(20000) + '"}')).toBeNull();
  });
});
