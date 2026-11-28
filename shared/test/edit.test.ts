import { describe, expect, it } from 'vitest';
import { addFolder, addKey, defaultConfig, duplicateKey, moveKey, removeKey, setKeyKind, validateProfile, type Profile } from '../src';

const base = (): Profile => defaultConfig().profiles[0]!;
const ids = (p: Profile, page = 'main') => p.pages.find((x) => x.id === page)!.keys.map((k) => k.id);

describe('profile edits', () => {
  it('the default profile is valid', () => {
    expect(validateProfile(base())).toBeNull();
  });

  it('moves, duplicates and removes keys', () => {
    let p = moveKey(base(), 'rec', -1);
    expect(ids(p).slice(0, 2)).toEqual(['rec', 'live']);
    const d = duplicateKey(p, 'live');
    expect(ids(d.profile).slice(0, 3)).toEqual(['rec', 'live', d.newKeyId]);
    p = removeKey(d.profile, 'live');
    expect(ids(p)).not.toContain('live');
    expect(validateProfile(p)).toBeNull();
  });

  it('removing a folder key removes its pages, nested folders included', () => {
    let p = base();
    const outer = addFolder(p, 'main', 'Outer');
    const inner = addFolder(outer.profile, outer.pageId, 'Inner');
    p = addKey(inner.profile, inner.pageId, { id: 'deep', kind: 'action', style: { label: 'Deep', color: '#000' }, action: { type: 'stopSounds' } });
    expect(validateProfile(p)).toBeNull();
    p = removeKey(p, outer.keyId);
    expect(p.pages.map((x) => x.id)).not.toContain(outer.pageId);
    expect(p.pages.map((x) => x.id)).not.toContain(inner.pageId);
    expect(validateProfile(p)).toBeNull();
  });

  it('changing a key to a folder and back keeps the profile valid', () => {
    let p = setKeyKind(base(), 'replay', 'folder');
    expect(validateProfile(p)).toBeNull();
    const folderPage = p.pages.find((x) => x.keys.length === 0 && x.folder && x.name === 'Save replay');
    expect(folderPage).toBeDefined();
    p = setKeyKind(p, 'replay', 'toggle');
    expect(p.pages.some((x) => x.id === folderPage!.id)).toBe(false);
    expect(validateProfile(p)).toBeNull();
  });
});

describe('validateProfile', () => {
  const broken = (fn: (p: Profile) => void) => {
    const p = JSON.parse(JSON.stringify(base())) as Profile;
    fn(p);
    return validateProfile(p);
  };

  it('rejects broken profiles with a reason', () => {
    expect(broken((p) => (p.grid.portrait.rows = 0))).toMatch(/grid/);
    expect(broken((p) => p.pages[0]!.keys.push({ ...p.pages[0]!.keys[0]! }))).toMatch(/used twice/);
    expect(broken((p) => ((p.pages[0]!.keys[0]! as { kind: string }).kind = 'rocket'))).toMatch(/unknown key type/);
    expect(broken((p) => (p.pages[0]!.keys[0]!.action = { type: 'obs', command: 'formatDisk' as never }))).toMatch(/unknown OBS command/);
    expect(broken((p) => (p.pages[0]!.keys[0]!.action = { type: 'hotkey', keys: [] }))).toMatch(/shortcut/);
    expect(broken((p) => (p.homePageId = 'nope'))).toMatch(/home page/);
    expect(broken((p) => (p.pages = p.pages.filter((x) => x.id !== 'shortcuts')))).toMatch(/missing page/);
    expect(broken((p) => (p.pages[0]!.keys[0]!.id = 'obs-scene:Camera'))).toMatch(/key id/);
    expect(broken((p) => (p.pages[0]!.keys[0]!.style.label = 'x'.repeat(61)))).toMatch(/label/);
  });
});
