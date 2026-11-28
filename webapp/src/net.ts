// One WebSocket to the agent, reconnecting on its own. The last layout stays on screen while offline.
import { parseHash } from './hash';
import type { ClientMsg, ServerMsg } from '@istreampad/shared';
import { storage, useDeck } from './store';

const DESKTOP_KEY = 'istreampad.desktop';
let ws: WebSocket | null = null;
let retry = 0;
let pendingPairCode: string | null = null;

function desktopSecret(): string | null {
  try {
    return sessionStorage.getItem(DESKTOP_KEY);
  } catch {
    return null;
  }
}

/** Reads #desktop=… / #pair=… once, then removes it from the address bar. */
export function readLaunchHash(): void {
  const h = parseHash(location.hash);
  if (h.desktop) {
    try {
      sessionStorage.setItem(DESKTOP_KEY, h.desktop);
    } catch {
      // ignore
    }
  }
  if (h.pair) pendingPairCode = h.pair;
  if (h.desktop || h.pair) history.replaceState(null, '', location.pathname);
}

export function isDesktopLaunch(): boolean {
  return desktopSecret() !== null;
}

export function send(m: ClientMsg): boolean {
  if (ws?.readyState !== WebSocket.OPEN) return false;
  ws.send(JSON.stringify(m));
  return true;
}

export function deviceName(): string {
  const ua = navigator.userAgent;
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android phone' : 'Android tablet';
  return 'Browser';
}

export function pair(code: string): void {
  useDeck.setState({ pairError: null });
  if (!send({ t: 'pair', code, deviceName: deviceName() })) useDeck.setState({ pairError: 'Not connected to the computer yet.' });
}

export function connect(): void {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const sock = new WebSocket(`${proto}://${location.host}/ws`);
  ws = sock;
  useDeck.getState().setStatus('connecting');

  sock.onopen = () => {
    retry = 0;
    useDeck.getState().setStatus('online');
    const secret = desktopSecret();
    if (secret) send({ t: 'desktop', secret });
    else send({ t: 'hello', token: storage.token() ?? undefined });
  };
  sock.onmessage = (e) => {
    let m: ServerMsg;
    try {
      m = JSON.parse(String(e.data)) as ServerMsg;
    } catch {
      return;
    }
    useDeck.getState().receive(m);
    if (m.t === 'needPair' && pendingPairCode) {
      const code = pendingPairCode;
      pendingPairCode = null;
      pair(code);
    }
  };
  sock.onclose = () => {
    if (ws !== sock) return;
    useDeck.getState().setStatus('offline');
    const ms = Math.min(5000, 500 * 2 ** retry++);
    setTimeout(connect, ms);
  };
}

/** A pairing link opened while the app is already on screen only changes the hash. */
window.addEventListener('hashchange', () => {
  readLaunchHash();
  if (pendingPairCode && useDeck.getState().needPair) {
    const code = pendingPairCode;
    pendingPairCode = null;
    pair(code);
  }
});

/** iOS freezes pages in the background; reconnect at once when we come back. */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && ws?.readyState !== WebSocket.OPEN) {
    retry = 0;
    ws?.close();
    connect();
  }
});
