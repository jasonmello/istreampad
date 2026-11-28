// The desktop window: pair a device, OBS connection, paired devices, and a live preview of the deck.
import { useEffect, useState } from 'react';
import { Deck } from './Deck';
import { Editor } from './editor/Editor';
import { UiIcon } from './Icon';
import { send } from './net';
import { useDeck } from './store';

function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function PairCard() {
  const info = useDeck((s) => s.desktopInfo);
  const now = useNow();
  if (!info) return null;
  const left = Math.max(0, Math.round((info.codeExpiresAt - now) / 1000));
  return (
    <section className="card">
      <h2>Pair a phone or tablet</h2>
      <p className="muted">Same Wi-Fi as this computer. Scan the QR code with the camera, or open the address and type the code.</p>
      <div className="pair-row">
        <img className="qr" src={info.qr} alt="QR code to pair a device" width={176} height={176} />
        <div className="pair-facts">
          <div className="fact-label">Address</div>
          <div className="mono big">{info.url}</div>
          <div className="fact-label">Code</div>
          <div className="mono code">{info.code.replace(/(\d{3})(\d{3})/, '$1 $2')}</div>
          <div className="muted small">
            {left > 0 ? `Valid for ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}, once` : 'Expired'}
            {' · '}
            <button className="link" onClick={() => send({ t: 'newCode' })}>
              New code
            </button>
          </div>
        </div>
      </div>
      <details className="hint">
        <summary>Use it full screen</summary>
        <p>
          <b>iPhone / iPad:</b> in Safari, Share → Add to Home Screen. The Home Screen app keeps its own storage, so pair it
          once more with a new code.
        </p>
        <p>
          <b>Android:</b> in Chrome, ⋮ → Add to Home screen.
        </p>
      </details>
    </section>
  );
}

function ObsCard() {
  const info = useDeck((s) => s.desktopInfo);
  const obs = useDeck((s) => s.live.obs);
  const [host, setHost] = useState('');
  const [port, setPort] = useState('');
  const [password, setPassword] = useState('');
  useEffect(() => {
    if (info) {
      setHost(info.obs.host);
      setPort(String(info.obs.port));
    }
  }, [info?.obs.host, info?.obs.port]);
  if (!info) return null;

  return (
    <section className="card">
      <h2>
        OBS Studio
        <span className={`pill ${obs.connected ? 'ok' : 'bad'}`}>{obs.connected ? 'Connected' : 'Not connected'}</span>
      </h2>
      {!obs.connected && <p className="muted">{obs.error ?? 'Connecting…'}</p>}
      {obs.connected && (
        <p className="muted">
          Scene: <b>{obs.scene ?? '—'}</b>
          {obs.streaming && ' · live'}
          {obs.recording && ' · recording'}
        </p>
      )}
      <form
        className="obs-form"
        onSubmit={(e) => {
          e.preventDefault();
          const p = Number(port);
          if (!Number.isInteger(p) || p < 1 || p > 65535) return useDeck.getState().showToast('Port must be a number from 1 to 65535.');
          send({ t: 'setObs', host, port: p, password: password || undefined });
          setPassword('');
        }}
      >
        <label>
          Host
          <input value={host} onChange={(e) => setHost(e.target.value)} />
        </label>
        <label>
          Port
          <input value={port} inputMode="numeric" onChange={(e) => setPort(e.target.value)} />
        </label>
        <label className="wide">
          Password {info.obs.hasPassword && <span className="muted small">(saved, type to replace)</span>}
          <input type="password" value={password} autoComplete="off" onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="btn" type="submit">
          Save and connect
        </button>
      </form>
      <p className="muted small">In OBS: Tools → WebSocket Server Settings → Enable WebSocket server. Copy the password from "Show Connect Info".</p>
    </section>
  );
}

function DevicesCard() {
  const info = useDeck((s) => s.desktopInfo);
  if (!info) return null;
  return (
    <section className="card">
      <h2>Paired devices</h2>
      {info.devices.length === 0 && <p className="muted">None yet.</p>}
      <ul className="devices">
        {info.devices.map((d) => (
          <li key={d.id}>
            <span className={`dot ${d.online ? 'on' : ''}`} />
            <UiIcon name="Smartphone" size={16} />
            <span className="grow">{d.name}</span>
            <span className="muted small">{d.online ? 'online' : d.lastSeenAt ? `seen ${new Date(d.lastSeenAt).toLocaleString()}` : 'never connected'}</span>
            <button
              className="btn small"
              onClick={() => {
                if (confirm(`Remove "${d.name}"? It will need a new code to connect again.`)) send({ t: 'revoke', deviceId: d.id });
              }}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export const CREDIT = 'Proudly developed by Jason Mello';

export function Desktop() {
  const status = useDeck((s) => s.status);
  const hasDevices = useDeck((s) => (s.desktopInfo?.devices.length ?? 0) > 0);
  const [tab, setTab] = useState<'keys' | 'connect' | null>(null);
  const current = tab ?? (hasDevices ? 'keys' : 'connect');
  return (
    <div className="desktop">
      <header className="desk-head">
        <img src="/icon-192.png" alt="" width={28} height={28} />
        <h1>iStreamPad</h1>
        <span className={`dot ${status === 'online' ? 'on' : ''}`} title={status} />
        <nav className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={current === 'keys'} className={current === 'keys' ? 'on' : ''} onClick={() => setTab('keys')}>
            Keys
          </button>
          <button type="button" role="tab" aria-selected={current === 'connect'} className={current === 'connect' ? 'on' : ''} onClick={() => setTab('connect')}>
            Connect
          </button>
        </nav>
      </header>
      {current === 'keys' ? (
        <Editor />
      ) : (
        <div className="desk-body">
          <div className="desk-cards">
            <PairCard />
            <ObsCard />
            <DevicesCard />
          </div>
          <div className="desk-preview">
            <div className="fact-label">Preview: works like the phone</div>
            <div className="phone">
              <Deck />
            </div>
          </div>
        </div>
      )}
      <footer className="credit">{CREDIT}</footer>
    </div>
  );
}
