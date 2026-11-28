import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cellSize, effectiveStyle, isKeyActive, placeKeys, sceneKey, type KeyDef, type KeyStyle } from '@istreampad/shared';
import { KeyIcon, UiIcon } from './Icon';
import { send } from './net';
import { useDeck } from './store';

export const BACK_KEY_ID = '__back';

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Icon, label and state dot of a key. Shared by the deck and the editor. */
export function KeyFace({ style, cell, dot }: { style: KeyStyle; cell: number; dot: boolean }) {
  const labelSize = Math.max(11, Math.round(cell * 0.12));
  return (
    <>
      <span className="key-icon">
        <KeyIcon icon={style.icon} size={Math.round(cell * (style.label ? 0.34 : 0.46))} />
      </span>
      {style.label && (
        <span className="key-label" style={{ fontSize: labelSize }}>
          {style.label}
        </span>
      )}
      {dot && <span className="key-dot" />}
    </>
  );
}

function KeyButton({ k, cell }: { k: KeyDef; cell: number }) {
  const live = useDeck((s) => s.live);
  const flash = useDeck((s) => s.flash[k.id]);
  const goBack = useDeck((s) => s.goBack);
  const [down, setDown] = useState(false);
  const style = effectiveStyle(k, live);
  const active = isKeyActive(k, live);

  const press = () => {
    navigator.vibrate?.(8);
    if (k.id === BACK_KEY_ID) return goBack();
    if (!send({ t: 'press', keyId: k.id })) useDeck.getState().showToast('Not connected to the computer.');
  };

  return (
    <button
      type="button"
      className={`key${down ? ' is-down' : ''}${active ? ' is-active' : ''}${flash ? ` flash-${flash}` : ''}`}
      style={{ background: style.color, color: style.textColor ?? 'var(--text)' } as CSSProperties}
      // Fire on touch, not on release: what a hardware deck does.
      onPointerDown={(e) => {
        e.preventDefault();
        setDown(true);
        press();
      }}
      onPointerUp={() => setDown(false)}
      onPointerLeave={() => setDown(false)}
      onPointerCancel={() => setDown(false)}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={style.label}
      aria-pressed={k.kind === 'toggle' || k.indicator ? active : undefined}
    >
      <KeyFace style={style} cell={cell} dot={active && k.indicator?.kind !== 'obsScene'} />
    </button>
  );
}

export function Deck() {
  const profile = useDeck((s) => s.profile);
  const pages = useDeck((s) => s.pages);
  const scenes = useDeck((s) => s.live.obs.scenes);
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  if (!profile) return <div className="deck" ref={ref} />;

  const page = profile.pages.find((p) => p.id === pages[pages.length - 1]) ?? profile.pages[0]!;
  const own = page.autoScenes ? [...page.keys, ...scenes.map(sceneKey)] : page.keys;
  const keys: KeyDef[] = page.folder
    ? [{ id: BACK_KEY_ID, kind: 'action', style: { label: 'Back', icon: { kind: 'lucide', value: 'ArrowLeft' }, color: '#1b1c20' } }, ...own]
    : own;
  const grid = w > h ? profile.grid.landscape : profile.grid.portrait;
  const cell = w && h ? cellSize(grid, profile.gap, w, h) : 0;
  const { placed, hidden } = placeKeys(keys, grid);

  return (
    <div className="deck" ref={ref} style={{ background: profile.background }}>
      {cell > 0 && (
        <div
          className="grid"
          style={{
            gridTemplateColumns: `repeat(${grid.cols}, ${cell}px)`,
            gridTemplateRows: `repeat(${grid.rows}, ${cell}px)`,
            gap: profile.gap,
          }}
        >
          {placed.map((p) => (
            <div key={p.key.id} style={{ gridColumn: `${p.c + 1} / span ${p.w}`, gridRow: `${p.r + 1} / span ${p.h}` }}>
              <KeyButton k={p.key} cell={cell * Math.min(p.w, p.h)} />
            </div>
          ))}
        </div>
      )}
      {hidden.length > 0 && (
        <div className="deck-note">
          <UiIcon name="TriangleExclamationPoint" size={14} /> {hidden.length} key(s) do not fit this grid
        </div>
      )}
    </div>
  );
}
