import { useState } from 'react';
import { pair } from './net';
import { useDeck } from './store';

export function PairScreen() {
  const error = useDeck((s) => s.pairError);
  const status = useDeck((s) => s.status);
  const [code, setCode] = useState('');
  const submit = (c: string) => {
    if (/^\d{6}$/.test(c)) pair(c);
  };

  return (
    <main className="pair">
      <img src="/icon-192.png" alt="" width={72} height={72} />
      <h1>Connect to your computer</h1>
      <p>Type the 6-digit code shown in iStreamPad on your computer, or scan its QR code with the camera.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(code);
        }}
      >
        <input
          className="code-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          placeholder="000000"
          value={code}
          aria-label="Pairing code"
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(0, 6);
            setCode(v);
            if (v.length === 6) submit(v);
          }}
        />
        <button className="btn primary" type="submit" disabled={code.length !== 6 || status !== 'online'}>
          Connect
        </button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {status !== 'online' && <p className="muted">Looking for the computer…</p>}
      <p className="credit">Proudly developed by Jason Mello</p>
    </main>
  );
}
