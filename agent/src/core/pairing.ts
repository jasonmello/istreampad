// Pairing: a 6-digit code (5 minutes, single use) gives a device a random token.
// Only the SHA-256 of the token is stored. Flow modelled on PadNook's PairingService.cs (MIT).
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { JsonFile } from './jsonFile';

export interface Device {
  id: string;
  name: string;
  tokenHash: string;
  createdAt: string;
  lastSeenAt: string | null;
}

export interface SecurityData {
  devices: Device[];
}

export const CODE_TTL_MS = 5 * 60_000;
export const MAX_FAILED_ATTEMPTS = 5;

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export class Pairing {
  private code: { value: string; expiresAt: number } | null = null;
  private failed = 0;

  constructor(
    private readonly store: JsonFile<SecurityData>,
    private readonly now: () => number = Date.now,
  ) {}

  /** The current code, creating a new one if there is none or it expired. */
  current(): { code: string; expiresAt: number } {
    if (!this.code || this.code.expiresAt <= this.now()) this.newCode();
    const c = this.code!;
    return { code: c.value, expiresAt: c.expiresAt };
  }

  newCode(): void {
    this.code = { value: String(randomInt(0, 1_000_000)).padStart(6, '0'), expiresAt: this.now() + CODE_TTL_MS };
    this.failed = 0;
  }

  pair(code: string, deviceName: string): { token: string; device: Device } | { error: string } {
    const c = this.code;
    if (!c || c.expiresAt <= this.now()) return { error: 'The code expired. Get a new one on the computer.' };
    const a = Buffer.from(code.trim());
    const b = Buffer.from(c.value);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      this.failed++;
      if (this.failed >= MAX_FAILED_ATTEMPTS) this.code = null; // force a new code
      return { error: 'Wrong code.' };
    }
    this.code = null; // single use
    const token = randomBytes(32).toString('base64url');
    const device: Device = {
      id: randomUUID(),
      name: deviceName.trim().slice(0, 80) || 'Device',
      tokenHash: sha256(token),
      createdAt: new Date(this.now()).toISOString(),
      lastSeenAt: null,
    };
    this.store.set({ devices: [...this.store.get().devices, device] });
    return { token, device };
  }

  verify(token: string): Device | undefined {
    const h = sha256(token);
    const d = this.store.get().devices.find((x) => x.tokenHash === h);
    if (!d) return undefined;
    const updated = { ...d, lastSeenAt: new Date(this.now()).toISOString() };
    this.store.set({ devices: this.store.get().devices.map((x) => (x.id === d.id ? updated : x)) });
    return updated;
  }

  revoke(deviceId: string): boolean {
    const before = this.store.get().devices;
    const after = before.filter((d) => d.id !== deviceId);
    if (after.length === before.length) return false;
    this.store.set({ devices: after });
    return true;
  }

  devices(): Device[] {
    return this.store.get().devices;
  }
}

export function isSecurityData(v: unknown): v is SecurityData {
  return !!v && typeof v === 'object' && Array.isArray((v as SecurityData).devices);
}
