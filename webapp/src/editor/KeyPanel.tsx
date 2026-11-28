import { duplicateKey, moveKey, removeKey, renamePage, setKeyKind, updateKey, type Indicator, type KeyDef, type KeyStyle, type Profile } from '@istreampad/shared';
import { useDeck } from '../store';
import { ActionEditor, NameField, suggestIndicator } from './ActionEditor';
import { ColorField, Field, IconField, Segmented } from './fields';
import { edit, useEditor } from './state';

type IndicatorKind = Indicator['kind'] | 'none';

const INDICATOR_LABELS: [IndicatorKind, string][] = [
  ['none', 'Nothing'],
  ['obsStreaming', 'OBS is live'],
  ['obsRecording', 'OBS is recording'],
  ['obsRecordPaused', 'Recording is paused'],
  ['obsReplayBuffer', 'Replay buffer is on'],
  ['obsVirtualCam', 'Virtual camera is on'],
  ['obsScene', 'A scene is on air'],
  ['obsMuted', 'A source is muted'],
  ['toggle', 'Its own on/off state'],
];

function IndicatorEditor({ k, onChange }: { k: KeyDef; onChange: (i: Indicator | undefined) => void }) {
  const obs = useDeck((s) => s.live.obs);
  const ind = k.indicator;
  const kind: IndicatorKind = ind?.kind ?? 'none';
  return (
    <>
      <Field label="Light up when" wide>
        <select
          value={kind}
          onChange={(e) => {
            const v = e.target.value as IndicatorKind;
            if (v === 'none') onChange(undefined);
            else if (v === 'obsScene') onChange({ kind: 'obsScene', scene: obs.scene ?? '' });
            else if (v === 'obsMuted') onChange({ kind: 'obsMuted', input: Object.keys(obs.muted)[0] ?? '' });
            else onChange({ kind: v } as Indicator);
          }}
        >
          {INDICATOR_LABELS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </Field>
      {ind?.kind === 'obsScene' && <NameField label="Scene" value={ind.scene} options={obs.scenes} onChange={(scene) => onChange({ kind: 'obsScene', scene })} />}
      {ind?.kind === 'obsMuted' && (
        <NameField label="Audio source" value={ind.input} options={Object.keys(obs.muted)} onChange={(input) => onChange({ kind: 'obsMuted', input })} />
      )}
    </>
  );
}

export function KeyPanel({ k, profile }: { k: KeyDef; profile: Profile }) {
  const { select, openPage } = useEditor();
  const set = (fn: (k: KeyDef) => KeyDef) => edit((p) => updateKey(p, k.id, fn));
  const setStyle = (patch: Partial<KeyStyle>) => set((x) => ({ ...x, style: { ...x.style, ...patch } }));
  const setActive = (patch: Partial<KeyStyle>) =>
    set((x) => {
      const next = { ...x.activeStyle, ...patch };
      for (const key of Object.keys(next) as (keyof KeyStyle)[]) if (next[key] === undefined || next[key] === '') delete next[key];
      return { ...x, activeStyle: Object.keys(next).length ? next : undefined };
    });
  const folderPage = k.kind === 'folder' ? profile.pages.find((p) => p.id === k.folderPageId) : undefined;
  const lightsUp = k.kind === 'toggle' || !!k.indicator;

  return (
    <div className="panel">
      <div className="panel-head">
        <h3>{k.style.label || 'Key'}</h3>
        <span className="grow" />
        <button type="button" className="btn small" title="Move earlier" onClick={() => edit((p) => moveKey(p, k.id, -1))}>
          ←
        </button>
        <button type="button" className="btn small" title="Move later" onClick={() => edit((p) => moveKey(p, k.id, 1))}>
          →
        </button>
        <button
          type="button"
          className="btn small"
          onClick={() => {
            let id: string | null = null;
            edit((p) => {
              const r = duplicateKey(p, k.id);
              id = r.newKeyId;
              return r.profile;
            });
            if (id) select(id);
          }}
        >
          Duplicate
        </button>
        <button
          type="button"
          className="btn small danger"
          onClick={() => {
            if (k.kind === 'folder' && folderPage?.keys.length && !confirm(`Delete the folder "${k.style.label}" and the ${folderPage.keys.length} key(s) inside it?`)) return;
            edit((p) => removeKey(p, k.id));
            select(null);
          }}
        >
          Delete
        </button>
      </div>

      <section>
        <h4>Type</h4>
        <Segmented
          value={k.kind}
          options={[
            ['action', 'Action'],
            ['toggle', 'On / off'],
            ['folder', 'Folder'],
          ]}
          onChange={(kind) => edit((p) => setKeyKind(p, k.id, kind))}
        />
      </section>

      <section>
        <h4>Look</h4>
        <div className="fields">
          <Field label="Label" wide>
            <input value={k.style.label} maxLength={60} onChange={(e) => setStyle({ label: e.target.value })} />
          </Field>
          <Field label="Icon" wide>
            <IconField value={k.style.icon} onChange={(icon) => setStyle({ icon })} />
          </Field>
          <ColorField label="Background" value={k.style.color} onChange={(c) => setStyle({ color: c ?? '#24262b' })} />
          <ColorField label="Text" value={k.style.textColor} allowEmpty onChange={(c) => setStyle({ textColor: c })} />
          <Field label="Size">
            <select
              value={`${k.span?.w ?? 1}x${k.span?.h ?? 1}`}
              onChange={(e) => {
                const [w, h] = e.target.value.split('x').map(Number) as [number, number];
                set((x) => ({ ...x, span: w === 1 && h === 1 ? undefined : { w, h } }));
              }}
            >
              {['1x1', '2x1', '1x2', '2x2', '3x1', '3x2'].map((v) => (
                <option key={v} value={v}>
                  {v.replace('x', ' × ')}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      {k.kind === 'folder' && folderPage && (
        <section>
          <h4>Folder</h4>
          <div className="fields">
            <Field label="Folder name" wide>
              <input value={folderPage.name} maxLength={60} onChange={(e) => edit((p) => renamePage(p, folderPage.id, e.target.value))} />
            </Field>
          </div>
          <button type="button" className="btn" onClick={() => openPage(folderPage.id)}>
            Open folder ({folderPage.keys.length} keys) ›
          </button>
        </section>
      )}

      {k.kind !== 'folder' && (
        <section>
          <h4>{k.kind === 'toggle' ? 'When turned on' : 'When pressed'}</h4>
          <ActionEditor
            action={k.action ?? { type: 'obs', command: 'toggleStream' }}
            profile={profile}
            onChange={(action) =>
              set((x) => {
                // Keep the light in sync with an OBS action unless the user chose something else.
                const prev = x.action ? suggestIndicator(x.action) : undefined;
                const auto = !x.indicator || JSON.stringify(x.indicator) === JSON.stringify(prev);
                return { ...x, action, indicator: auto ? suggestIndicator(action) : x.indicator };
              })
            }
          />
        </section>
      )}

      {k.kind === 'toggle' && (
        <section>
          <h4>When turned off</h4>
          <label className="check">
            <input
              type="checkbox"
              checked={!!k.offAction}
              onChange={(e) => set((x) => ({ ...x, offAction: e.target.checked ? (x.action ?? { type: 'stopSounds' }) : undefined }))}
            />
            Do something different
          </label>
          {k.offAction && <ActionEditor action={k.offAction} profile={profile} onChange={(offAction) => set((x) => ({ ...x, offAction }))} />}
          {!k.offAction && <p className="muted small">Runs the same action again.</p>}
        </section>
      )}

      {k.kind !== 'folder' && (
        <section>
          <h4>Show state</h4>
          <IndicatorEditor k={k} onChange={(indicator) => set((x) => ({ ...x, indicator }))} />
          {lightsUp && (
            <div className="fields">
              <Field label="Label when lit">
                <input value={k.activeStyle?.label ?? ''} placeholder={k.style.label} maxLength={60} onChange={(e) => setActive({ label: e.target.value })} />
              </Field>
              <ColorField label="Background when lit" value={k.activeStyle?.color} allowEmpty onChange={(color) => setActive({ color })} />
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export function PagePanel({ profile, pageId }: { profile: Profile; pageId: string }) {
  const page = profile.pages.find((p) => p.id === pageId);
  const setGrid = (o: 'portrait' | 'landscape', d: 'rows' | 'cols', v: number) =>
    edit((p) => ({ ...p, grid: { ...p.grid, [o]: { ...p.grid[o], [d]: Math.max(1, Math.min(12, v || 1)) } } }));
  return (
    <div className="panel">
      <div className="panel-head">
        <h3>{page?.folder ? `Folder: ${page.name}` : 'Layout'}</h3>
      </div>
      <p className="muted small">Click a key to edit it, or an empty cell to add one. Changes reach the phones right away.</p>
      {page && page.id !== profile.homePageId && (
        <section>
          <div className="fields">
            <Field label="Page name" wide>
              <input value={page.name} maxLength={60} onChange={(e) => edit((p) => renamePage(p, page.id, e.target.value))} />
            </Field>
          </div>
        </section>
      )}
      <section>
        <h4>Grid (all pages)</h4>
        <div className="fields">
          {(['portrait', 'landscape'] as const).map((o) => (
            <div className="grid-size" key={o}>
              <span>{o === 'portrait' ? 'Portrait' : 'Landscape'}</span>
              <input type="number" min={1} max={12} value={profile.grid[o].rows} onChange={(e) => setGrid(o, 'rows', Number(e.target.value))} aria-label={`${o} rows`} />
              <span className="muted">rows ×</span>
              <input type="number" min={1} max={12} value={profile.grid[o].cols} onChange={(e) => setGrid(o, 'cols', Number(e.target.value))} aria-label={`${o} columns`} />
              <span className="muted">columns</span>
            </div>
          ))}
          <Field label={`Space between keys: ${profile.gap}px`} wide>
            <input type="range" min={0} max={32} value={profile.gap} onChange={(e) => edit((p) => ({ ...p, gap: Number(e.target.value) }))} />
          </Field>
          <ColorField label="Page background" value={profile.background} onChange={(c) => edit((p) => ({ ...p, background: c ?? '#0f1012' }))} />
        </div>
      </section>
    </div>
  );
}
