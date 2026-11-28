// Pure profile edits used by the desktop editor. Each returns a new profile.
import type { KeyDef, Page, Profile } from './config';

export function newId(prefix: string, taken: Iterable<string>): string {
  const set = new Set(taken);
  for (let i = 1; ; i++) {
    const id = `${prefix}-${i}`;
    if (!set.has(id)) return id;
  }
}

export function allKeyIds(p: Profile): string[] {
  return p.pages.flatMap((pg) => pg.keys.map((k) => k.id));
}

const mapPage = (p: Profile, pageId: string, fn: (pg: Page) => Page): Profile => ({
  ...p,
  pages: p.pages.map((pg) => (pg.id === pageId ? fn(pg) : pg)),
});

/** Inserts at `index` (default: end). */
export function addKey(p: Profile, pageId: string, key: KeyDef, index?: number): Profile {
  return mapPage(p, pageId, (pg) => {
    const keys = [...pg.keys];
    keys.splice(index ?? keys.length, 0, key);
    return { ...pg, keys };
  });
}

export function updateKey(p: Profile, keyId: string, fn: (k: KeyDef) => KeyDef): Profile {
  return { ...p, pages: p.pages.map((pg) => ({ ...pg, keys: pg.keys.map((k) => (k.id === keyId ? fn(k) : k)) })) };
}

/** Page ids a folder key leads to, including folders inside it. */
function folderTree(p: Profile, pageId: string, seen = new Set<string>()): Set<string> {
  if (seen.has(pageId)) return seen;
  seen.add(pageId);
  const pg = p.pages.find((x) => x.id === pageId);
  for (const k of pg?.keys ?? []) if (k.kind === 'folder' && k.folderPageId) folderTree(p, k.folderPageId, seen);
  return seen;
}

/** Removes a key; a folder key also removes its folder pages (unless another key still opens them). */
export function removeKey(p: Profile, keyId: string): Profile {
  const key = p.pages.flatMap((pg) => pg.keys).find((k) => k.id === keyId);
  let next: Profile = { ...p, pages: p.pages.map((pg) => ({ ...pg, keys: pg.keys.filter((k) => k.id !== keyId) })) };
  if (key?.kind === 'folder' && key.folderPageId) {
    const stillUsed = next.pages.some((pg) => pg.keys.some((k) => k.kind === 'folder' && k.folderPageId === key.folderPageId));
    if (!stillUsed && key.folderPageId !== p.homePageId) {
      const drop = folderTree(p, key.folderPageId);
      drop.delete(p.homePageId);
      next = { ...next, pages: next.pages.filter((pg) => !drop.has(pg.id)) };
    }
  }
  return next;
}

/** Moves a key `delta` places inside its page (keys flow in order, so order is position). */
export function moveKey(p: Profile, keyId: string, delta: number): Profile {
  return {
    ...p,
    pages: p.pages.map((pg) => {
      const i = pg.keys.findIndex((k) => k.id === keyId);
      if (i < 0) return pg;
      const j = Math.max(0, Math.min(pg.keys.length - 1, i + delta));
      if (i === j) return pg;
      const keys = [...pg.keys];
      const [k] = keys.splice(i, 1);
      keys.splice(j, 0, k!);
      return { ...pg, keys };
    }),
  };
}

/** Copy placed right after the original. A folder copy points to the same folder page. */
export function duplicateKey(p: Profile, keyId: string): { profile: Profile; newKeyId: string | null } {
  const page = p.pages.find((pg) => pg.keys.some((k) => k.id === keyId));
  if (!page) return { profile: p, newKeyId: null };
  const i = page.keys.findIndex((k) => k.id === keyId);
  const id = newId('key', allKeyIds(p));
  const copy: KeyDef = { ...(JSON.parse(JSON.stringify(page.keys[i]!)) as KeyDef), id };
  return { profile: addKey(p, page.id, copy, i + 1), newKeyId: id };
}

/** A new folder key plus its empty folder page. */
export function addFolder(p: Profile, pageId: string, label = 'Folder'): { profile: Profile; keyId: string; pageId: string } {
  const folderPageId = newId('folder', p.pages.map((pg) => pg.id));
  const keyId = newId('key', allKeyIds(p));
  const withPage: Profile = { ...p, pages: [...p.pages, { id: folderPageId, name: label, folder: true, keys: [] }] };
  return {
    profile: addKey(withPage, pageId, {
      id: keyId,
      kind: 'folder',
      style: { label, icon: { kind: 'lucide', value: 'Folder' }, color: '#2b2440' },
      folderPageId,
    }),
    keyId,
    pageId: folderPageId,
  };
}

/** Turns a key into a folder (creating its page) or back, keeping its look. */
export function setKeyKind(p: Profile, keyId: string, kind: KeyDef['kind']): Profile {
  const key = p.pages.flatMap((pg) => pg.keys).find((k) => k.id === keyId);
  if (!key || key.kind === kind) return p;
  if (kind === 'folder') {
    const folderPageId = newId('folder', p.pages.map((pg) => pg.id));
    const withPage: Profile = { ...p, pages: [...p.pages, { id: folderPageId, name: key.style.label || 'Folder', folder: true, keys: [] }] };
    return updateKey(withPage, keyId, (k) => ({ id: k.id, kind: 'folder', style: k.style, span: k.span, folderPageId }));
  }
  const cleared = key.kind === 'folder' ? removeFolderPage(p, key) : p;
  return updateKey(cleared, keyId, (k) => {
    const { folderPageId: _, ...rest } = k;
    return { ...rest, kind, action: rest.action ?? { type: 'obs', command: 'toggleStream' } };
  });
}

function removeFolderPage(p: Profile, key: KeyDef): Profile {
  if (!key.folderPageId || key.folderPageId === p.homePageId) return p;
  const drop = folderTree(p, key.folderPageId);
  drop.delete(p.homePageId);
  return { ...p, pages: p.pages.filter((pg) => !drop.has(pg.id)) };
}

export function renamePage(p: Profile, pageId: string, name: string): Profile {
  return mapPage(p, pageId, (pg) => ({ ...pg, name }));
}
