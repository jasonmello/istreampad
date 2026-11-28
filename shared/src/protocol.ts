// WebSocket messages between the agent and the webapp (phone deck or desktop window).
import type { ObsSettings, Profile } from './config';
import type { LiveState } from './state';

export interface DeviceInfo {
  id: string;
  name: string;
  createdAt: string;
  lastSeenAt: string | null;
  online: boolean;
}

export interface DesktopInfo {
  /** Address the phone opens, e.g. http://192.168.1.10:8765 */
  url: string;
  /** 6-digit pairing code and its expiry (ms since epoch). */
  code: string;
  codeExpiresAt: number;
  /** QR code (data URL) that opens `url` with the code already filled in. */
  qr: string;
  devices: DeviceInfo[];
  obs: ObsSettings & { hasPassword: boolean };
}

export type ClientMsg =
  /** First message from a device. Without a valid token the agent answers `needPair`. */
  | { t: 'hello'; token?: string }
  | { t: 'pair'; code: string; deviceName: string }
  | { t: 'press'; keyId: string }
  /** Desktop window only (loopback + secret). */
  | { t: 'desktop'; secret: string }
  | { t: 'newCode' }
  | { t: 'revoke'; deviceId: string }
  | { t: 'setObs'; host: string; port: number; password?: string };

export type ServerMsg =
  | { t: 'needPair' }
  | { t: 'paired'; token: string }
  | { t: 'pairFailed'; reason: string }
  | { t: 'profile'; profile: Profile }
  | { t: 'state'; state: LiveState }
  | { t: 'result'; keyId: string; ok: boolean; error?: string }
  /** Ask the device that pressed a key to change page (`back`, `home` or a page id). */
  | { t: 'nav'; to: string }
  | { t: 'desktopInfo'; info: DesktopInfo }
  | { t: 'error'; message: string };

const isStr = (v: unknown, max = 512): v is string => typeof v === 'string' && v.length <= max;

/** Validates an incoming message. Returns null for anything malformed. */
export function parseClientMsg(raw: string): ClientMsg | null {
  if (raw.length > 16_384) return null;
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!m || typeof m !== 'object') return null;
  const o = m as Record<string, unknown>;
  switch (o.t) {
    case 'hello':
      return o.token === undefined || isStr(o.token) ? { t: 'hello', token: o.token as string | undefined } : null;
    case 'pair':
      return isStr(o.code, 16) && isStr(o.deviceName, 80) ? { t: 'pair', code: o.code, deviceName: o.deviceName } : null;
    case 'press':
      return isStr(o.keyId, 128) ? { t: 'press', keyId: o.keyId } : null;
    case 'desktop':
      return isStr(o.secret, 128) ? { t: 'desktop', secret: o.secret } : null;
    case 'newCode':
      return { t: 'newCode' };
    case 'revoke':
      return isStr(o.deviceId, 128) ? { t: 'revoke', deviceId: o.deviceId } : null;
    case 'setObs': {
      const port = o.port;
      if (!isStr(o.host, 255) || typeof port !== 'number' || !Number.isInteger(port) || port < 1 || port > 65535) return null;
      if (o.password !== undefined && !isStr(o.password, 512)) return null;
      return { t: 'setObs', host: o.host, port, password: o.password as string | undefined };
    }
    default:
      return null;
  }
}
