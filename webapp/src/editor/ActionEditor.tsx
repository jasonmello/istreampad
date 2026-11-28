import { useId } from 'react';
import type { Action, Indicator, ObsCommand, Profile } from '@istreampad/shared';
import { useDeck } from '../store';
import { Field, HotkeyField } from './fields';

export const OBS_LABELS: [ObsCommand, string][] = [
  ['toggleStream', 'Start / stop stream'],
  ['startStream', 'Start stream'],
  ['stopStream', 'Stop stream'],
  ['toggleRecord', 'Start / stop recording'],
  ['startRecord', 'Start recording'],
  ['stopRecord', 'Stop recording'],
  ['toggleRecordPause', 'Pause / resume recording'],
  ['setScene', 'Switch scene'],
  ['toggleMute', 'Mute / unmute a source'],
  ['saveReplay', 'Save replay'],
  ['toggleReplayBuffer', 'Start / stop replay buffer'],
  ['toggleVirtualCam', 'Start / stop virtual camera'],
];

const TYPES: [Action['type'], string][] = [
  ['obs', 'OBS Studio'],
  ['hotkey', 'Keyboard shortcut'],
  ['open', 'Open app, file or website'],
  ['sound', 'Play a sound'],
  ['stopSounds', 'Stop all sounds'],
  ['multi', 'Sequence of steps'],
  ['navigate', 'Go to a page'],
];

export function blankAction(type: Action['type']): Action {
  switch (type) {
    case 'obs':
      return { type: 'obs', command: 'toggleStream' };
    case 'hotkey':
      return { type: 'hotkey', keys: ['mod', 'shift', 'f9'] };
    case 'open':
      return { type: 'open', target: 'https://' };
    case 'sound':
      return { type: 'sound', file: '', volume: 1 };
    case 'stopSounds':
      return { type: 'stopSounds' };
    case 'multi':
      return { type: 'multi', steps: [] };
    case 'navigate':
      return { type: 'navigate', to: 'back' };
  }
}

/** The state that usually goes with an action, so keys light up without extra setup. */
export function suggestIndicator(a: Action): Indicator | undefined {
  if (a.type !== 'obs') return undefined;
  switch (a.command) {
    case 'toggleStream':
      return { kind: 'obsStreaming' };
    case 'toggleRecord':
      return { kind: 'obsRecording' };
    case 'toggleRecordPause':
      return { kind: 'obsRecordPaused' };
    case 'toggleReplayBuffer':
      return { kind: 'obsReplayBuffer' };
    case 'toggleVirtualCam':
      return { kind: 'obsVirtualCam' };
    case 'setScene':
      return a.scene ? { kind: 'obsScene', scene: a.scene } : undefined;
    case 'toggleMute':
      return a.input ? { kind: 'obsMuted', input: a.input } : undefined;
    default:
      return undefined;
  }
}

/** Text field with suggestions from OBS; free text still allowed (OBS may be closed while editing). */
export function NameField({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  const id = useId();
  const all = [...new Set([...options, ...(value ? [value] : [])])];
  return (
    <Field label={label} wide>
      <input list={id} value={value} placeholder={options.length ? 'Choose or type' : 'Type the exact name from OBS'} onChange={(e) => onChange(e.target.value)} />
      <datalist id={id}>
        {all.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </Field>
  );
}

export function ActionEditor({ action, onChange, profile, depth = 0 }: { action: Action; onChange: (a: Action) => void; profile: Profile; depth?: number }) {
  const obs = useDeck((s) => s.live.obs);
  const types = depth >= 2 ? TYPES.filter(([t]) => t !== 'multi') : TYPES;

  return (
    <div className="action-editor">
      <Field label="Does" wide>
        <select value={action.type} onChange={(e) => onChange(blankAction(e.target.value as Action['type']))}>
          {types.map(([t, l]) => (
            <option key={t} value={t}>
              {l}
            </option>
          ))}
        </select>
      </Field>

      {action.type === 'obs' && (
        <>
          <Field label="Command" wide>
            <select value={action.command} onChange={(e) => onChange({ type: 'obs', command: e.target.value as ObsCommand })}>
              {OBS_LABELS.map(([c, l]) => (
                <option key={c} value={c}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          {action.command === 'setScene' && (
            <NameField label="Scene" value={action.scene ?? ''} options={obs.scenes} onChange={(scene) => onChange({ ...action, scene })} />
          )}
          {action.command === 'toggleMute' && (
            <NameField label="Audio source" value={action.input ?? ''} options={Object.keys(obs.muted)} onChange={(input) => onChange({ ...action, input })} />
          )}
        </>
      )}

      {action.type === 'hotkey' && <HotkeyField keys={action.keys} onChange={(keys) => onChange({ type: 'hotkey', keys })} />}

      {action.type === 'open' && (
        <Field label="App, file, folder or website" wide>
          <input value={action.target} placeholder="https://… or /Applications/Spotify.app" onChange={(e) => onChange({ type: 'open', target: e.target.value })} />
        </Field>
      )}

      {action.type === 'sound' && (
        <>
          <Field label="Sound file (full path)" wide>
            <input value={action.file} placeholder="/Users/you/Sounds/airhorn.mp3" onChange={(e) => onChange({ ...action, file: e.target.value })} />
          </Field>
          <Field label={`Volume ${Math.round((action.volume ?? 1) * 100)}%`} wide>
            <input type="range" min={0} max={1} step={0.05} value={action.volume ?? 1} onChange={(e) => onChange({ ...action, volume: Number(e.target.value) })} />
          </Field>
        </>
      )}

      {action.type === 'navigate' && (
        <Field label="Page" wide>
          <select value={action.to} onChange={(e) => onChange({ type: 'navigate', to: e.target.value })}>
            <option value="back">Back</option>
            <option value="home">Home page</option>
            {profile.pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
      )}

      {action.type === 'multi' && (
        <div className="steps">
          {action.steps.map((step, i) => {
            const setStep = (s: typeof step) => onChange({ ...action, steps: action.steps.map((x, j) => (j === i ? s : x)) });
            const move = (d: number) => {
              const steps = [...action.steps];
              const j = i + d;
              if (j < 0 || j >= steps.length) return;
              [steps[i], steps[j]] = [steps[j]!, steps[i]!];
              onChange({ ...action, steps });
            };
            return (
              <div className="step" key={i}>
                <div className="step-head">
                  <b>Step {i + 1}</b>
                  <span className="grow" />
                  <button type="button" className="btn small" onClick={() => move(-1)} aria-label="Move step up">↑</button>
                  <button type="button" className="btn small" onClick={() => move(1)} aria-label="Move step down">↓</button>
                  <button type="button" className="btn small" onClick={() => onChange({ ...action, steps: action.steps.filter((_, j) => j !== i) })}>
                    Remove
                  </button>
                </div>
                <ActionEditor action={step.action} profile={profile} depth={depth + 1} onChange={(a) => setStep({ ...step, action: a })} />
                <Field label="Then wait (ms)">
                  <input
                    type="number"
                    min={0}
                    max={60000}
                    step={100}
                    value={step.delayMs ?? 0}
                    onChange={(e) => setStep({ ...step, delayMs: Math.max(0, Math.min(60000, Number(e.target.value) || 0)) })}
                  />
                </Field>
              </div>
            );
          })}
          <button type="button" className="btn small" onClick={() => onChange({ ...action, steps: [...action.steps, { action: blankAction('obs') }] })}>
            + Add step
          </button>
        </div>
      )}
    </div>
  );
}
