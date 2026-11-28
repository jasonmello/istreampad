// Small form controls for the editor panel.
import { icons } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import type { IconRef } from '@istreampad/shared';

export function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`field${wide ? ' wide' : ''}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map(([v, label]) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function ColorField({ label, value, onChange, allowEmpty }: { label: string; value: string | undefined; onChange: (v: string | undefined) => void; allowEmpty?: boolean }) {
  const hex = /^#[0-9a-f]{6}$/i.test(value ?? '') ? value! : '#24262b';
  return (
    <Field label={label}>
      <div className="color-row">
        <input type="color" value={hex} onChange={(e) => onChange(e.target.value)} aria-label={label} />
        <input value={value ?? ''} placeholder={allowEmpty ? 'same' : ''} onChange={(e) => onChange(e.target.value || undefined)} />
      </div>
    </Field>
  );
}

const ICON_NAMES = Object.keys(icons);

export function IconField({ value, onChange }: { value: IconRef | undefined; onChange: (v: IconRef | undefined) => void }) {
  const kind = value?.kind ?? 'none';
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (s ? ICON_NAMES.filter((n) => n.toLowerCase().includes(s)) : ICON_NAMES).slice(0, 48);
  }, [q]);

  return (
    <div className="icon-field">
      <Segmented
        value={kind}
        options={[
          ['none', 'None'],
          ['emoji', 'Emoji'],
          ['lucide', 'Icon'],
        ]}
        onChange={(k) => onChange(k === 'none' ? undefined : { kind: k, value: k === 'emoji' ? '🎬' : 'Star' })}
      />
      {value?.kind === 'emoji' && (
        <input className="emoji-input" value={value.value} maxLength={8} onChange={(e) => onChange({ kind: 'emoji', value: e.target.value })} aria-label="Emoji" />
      )}
      {value?.kind === 'lucide' && (
        <>
          <input placeholder="Search icons (mic, camera, play…)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search icons" />
          <div className="icon-grid">
            {results.map((n) => {
              const L = icons[n as keyof typeof icons];
              return (
                <button key={n} type="button" title={n} className={n === value.value ? 'on' : ''} onClick={() => onChange({ kind: 'lucide', value: n })}>
                  <L size={18} strokeWidth={1.75} />
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

const CODE_NAMES: Record<string, string> = {
  Enter: 'enter', Space: 'space', Tab: 'tab', Escape: 'esc', Backspace: 'backspace', Delete: 'delete',
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Home: 'home', End: 'end',
  PageUp: 'pageup', PageDown: 'pagedown', Minus: 'minus', Equal: 'equal',
};
const isMac = /Mac/.test(navigator.platform);

/** Turns a keydown into config key names, or null for a lone modifier. */
export function keysFromEvent(e: KeyboardEvent | React.KeyboardEvent): string[] | null {
  const code = e.code;
  let key: string | undefined;
  if (/^Key[A-Z]$/.test(code)) key = code.slice(3).toLowerCase();
  else if (/^Digit\d$/.test(code)) key = code.slice(5);
  else if (/^F\d{1,2}$/.test(code)) key = code.toLowerCase();
  else key = CODE_NAMES[code];
  if (!key) return null;
  const mods: string[] = [];
  if (isMac ? e.metaKey : e.ctrlKey) mods.push('mod');
  if (isMac ? e.ctrlKey : e.metaKey) mods.push(isMac ? 'ctrl' : 'win');
  if (e.altKey) mods.push('alt');
  if (e.shiftKey) mods.push('shift');
  return [...mods, key];
}

export function HotkeyField({ keys, onChange }: { keys: string[]; onChange: (k: string[]) => void }) {
  const [recording, setRecording] = useState(false);
  const [text, setText] = useState(keys.join('+'));
  return (
    <Field label="Keys" wide>
      <div className="color-row">
        <input
          value={recording ? 'Press the shortcut…' : text}
          readOnly={recording}
          onChange={(e) => {
            setText(e.target.value);
            const parts = e.target.value.split('+').map((x) => x.trim()).filter(Boolean);
            if (parts.length) onChange(parts);
          }}
          onKeyDown={(e) => {
            if (!recording) return;
            e.preventDefault();
            const k = keysFromEvent(e);
            if (!k) return;
            setRecording(false);
            setText(k.join('+'));
            onChange(k);
          }}
          onBlur={() => setRecording(false)}
          aria-label="Shortcut keys"
        />
        <button type="button" className={`btn small${recording ? ' primary' : ''}`} onClick={(e) => {
          setRecording(true);
          (e.currentTarget.previousElementSibling as HTMLInputElement | null)?.focus();
        }}>
          Record
        </button>
      </div>
      <small className="muted">
        <code>mod</code> is Cmd on Mac and Ctrl on Windows. Example: mod+shift+f9
      </small>
    </Field>
  );
}
