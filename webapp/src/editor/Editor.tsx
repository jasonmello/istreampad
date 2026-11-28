// Visual editor: pages, a grid that mirrors the phone, and the panel for the selected key.
import { addFolder, addKey, allKeyIds, cellSize, effectiveStyle, isKeyActive, newId, placeKeys, sceneKey, type KeyDef, type Profile } from '@istreampad/shared';
import { useEffect, type CSSProperties } from 'react';
import { KeyFace, useSize } from '../Deck';
import { UiIcon } from '../Icon';
import { useDeck } from '../store';
import { Segmented } from './fields';
import { KeyPanel, PagePanel } from './KeyPanel';
import { edit, useEditor } from './state';

function newKey(p: Profile): KeyDef {
  return {
    id: newId('key', allKeyIds(p)),
    kind: 'action',
    style: { label: 'New key', icon: { kind: 'lucide', value: 'Star' }, color: '#24262b' },
    action: { type: 'obs', command: 'toggleStream' },
    indicator: { kind: 'obsStreaming' },
    activeStyle: { color: '#d93a3f' },
  };
}

/** Breadcrumb: home page, then the folder chain down to the open page. */
function pagePath(p: Profile, pageId: string): string[] {
  const parent = new Map<string, string>();
  for (const pg of p.pages) for (const k of pg.keys) if (k.kind === 'folder' && k.folderPageId) parent.set(k.folderPageId, pg.id);
  const path = [pageId];
  while (parent.has(path[0]!) && path.length < 20) path.unshift(parent.get(path[0]!)!);
  return path;
}

function EditGrid({ profile, pageId }: { profile: Profile; pageId: string }) {
  const live = useDeck((s) => s.live);
  const { keyId, select, orientation, openPage } = useEditor();
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  const page = profile.pages.find((p) => p.id === pageId)!;
  const grid = profile.grid[orientation];
  const back: KeyDef = { id: '__back', kind: 'action', style: { label: 'Back', icon: { kind: 'lucide', value: 'ArrowLeft' }, color: '#1b1c20' } };
  const scenes = page.autoScenes ? live.obs.scenes.map(sceneKey) : [];
  const keys = [...(page.folder ? [back] : []), ...page.keys, ...scenes];
  const { placed, hidden } = placeKeys(keys, grid);
  const cell = w && h ? cellSize(grid, profile.gap, w, h) : 0;
  const used = new Set<number>();
  for (const pl of placed) for (let y = pl.r; y < pl.r + pl.h; y++) for (let x = pl.c; x < pl.c + pl.w; x++) used.add(y * grid.cols + x);
  const empty = Array.from({ length: grid.rows * grid.cols }, (_, i) => i).filter((i) => !used.has(i));

  return (
    <div className={`edit-frame ${orientation}`}>
      <div className="deck" ref={ref} style={{ background: profile.background }}>
        {cell > 0 && (
          <div className="grid" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${cell}px)`, gridTemplateRows: `repeat(${grid.rows}, ${cell}px)`, gap: profile.gap }}>
            {placed.map(({ key, r, c, w: sw, h: sh }) => {
              const fixed = key.id === '__back' || key.id.startsWith('obs-scene:');
              const style = effectiveStyle(key, live);
              return (
                <div key={key.id} style={{ gridColumn: `${c + 1} / span ${sw}`, gridRow: `${r + 1} / span ${sh}` }}>
                  <button
                    type="button"
                    className={`key edit-key${key.id === keyId ? ' is-selected' : ''}${fixed ? ' is-fixed' : ''}`}
                    style={{ background: style.color, color: style.textColor ?? 'var(--text)' } as CSSProperties}
                    title={fixed ? (key.id === '__back' ? 'Added automatically to folders' : 'Comes from your OBS scenes') : 'Edit this key'}
                    onClick={() => (key.id === '__back' ? null : fixed ? null : select(key.id))}
                    onDoubleClick={() => key.kind === 'folder' && key.folderPageId && openPage(key.folderPageId)}
                  >
                    <KeyFace style={style} cell={cell * Math.min(sw, sh)} dot={isKeyActive(key, live) && key.indicator?.kind !== 'obsScene'} />
                  </button>
                </div>
              );
            })}
            {empty.map((i) => (
              <div key={`e${i}`} style={{ gridColumn: (i % grid.cols) + 1, gridRow: Math.floor(i / grid.cols) + 1 }}>
                <button
                  type="button"
                  className="empty-cell"
                  aria-label="Add a key"
                  onClick={() => {
                    const k = newKey(profile);
                    edit((p) => addKey(p, pageId, k));
                    select(k.id);
                  }}
                >
                  +
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      {hidden.length > 0 && <p className="deck-warning">{hidden.length} key(s) do not fit in this grid. Add rows or columns, or make keys smaller.</p>}
      {page.autoScenes && <p className="muted small">Scene keys after yours come from OBS and update on their own.</p>}
    </div>
  );
}

export function Editor() {
  const profile = useDeck((s) => s.profile);
  const { pageId, keyId, orientation, openPage, setOrientation, select } = useEditor();

  useEffect(() => {
    if (profile && (!pageId || !profile.pages.some((p) => p.id === pageId))) openPage(profile.homePageId);
  }, [profile, pageId, openPage]);

  if (!profile || !pageId || !profile.pages.some((p) => p.id === pageId)) return <p className="muted">Loading…</p>;
  const key = keyId ? profile.pages.flatMap((p) => p.keys).find((k) => k.id === keyId) : undefined;
  const path = pagePath(profile, pageId);

  return (
    <div className="editor">
      <div className="editor-left">
        <div className="editor-bar">
          <nav className="crumbs" aria-label="Pages">
            {path.map((id, i) => {
              const pg = profile.pages.find((p) => p.id === id);
              return (
                <span key={id}>
                  {i > 0 && <span className="muted"> › </span>}
                  <button type="button" className={`link${id === pageId ? ' current' : ''}`} onClick={() => openPage(id)}>
                    {pg?.name ?? id}
                  </button>
                </span>
              );
            })}
          </nav>
          <span className="grow" />
          <button
            type="button"
            className="btn small"
            onClick={() => {
              let made: string | null = null;
              edit((p) => {
                const r = addFolder(p, pageId);
                made = r.keyId;
                return r.profile;
              });
              if (made) select(made);
            }}
          >
            <UiIcon name="FolderPlus" size={14} /> Folder
          </button>
          <Segmented
            value={orientation}
            options={[
              ['portrait', 'Portrait'],
              ['landscape', 'Landscape'],
            ]}
            onChange={setOrientation}
          />
        </div>
        <EditGrid profile={profile} pageId={pageId} />
      </div>
      <div className="editor-right">{key ? <KeyPanel k={key} profile={profile} /> : <PagePanel profile={profile} pageId={pageId} />}</div>
    </div>
  );
}
