// Accept only loopback and private-network clients. Same rule as PadNook's LanFilter.cs (MIT).
import { networkInterfaces } from 'node:os';

function v4(ip: string): number[] | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const n = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : NaN));
  return n.every((x) => x >= 0 && x <= 255) ? n : null;
}

export function isLoopback(ip: string): boolean {
  const a = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  if (a === '::1') return true;
  const b = v4(a);
  return b !== null && b[0] === 127;
}

export function isLocalAddress(ip: string | undefined): boolean {
  if (!ip) return false;
  const a = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  if (isLoopback(a)) return true;
  const b = v4(a);
  if (b) {
    const [x, y] = b as [number, number];
    return x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168) || (x === 169 && y === 254);
  }
  const low = a.toLowerCase();
  // fc00::/7 unique local, fe80::/10 link local
  return /^f[cd][0-9a-f]{2}:/.test(low) || /^fe[89ab][0-9a-f]:/.test(low);
}

/** Best guess of this computer's address on the home network. */
export function lanAddress(): string {
  const all = networkInterfaces();
  const candidates: { name: string; address: string }[] = [];
  for (const [name, list] of Object.entries(all)) {
    for (const i of list ?? []) {
      if (i.family === 'IPv4' && !i.internal && isLocalAddress(i.address) && !i.address.startsWith('169.254.')) {
        candidates.push({ name, address: i.address });
      }
    }
  }
  // Prefer the usual Wi-Fi/Ethernet adapters over VPN and virtual ones.
  const score = (n: string) => (/^(en|eth|wl|wi-?fi|ethernet)/i.test(n) ? 0 : /^(utun|tun|vbox|vmnet|docker|br-|veth)/i.test(n) ? 2 : 1);
  candidates.sort((a, b) => score(a.name) - score(b.name));
  return candidates[0]?.address ?? '127.0.0.1';
}
