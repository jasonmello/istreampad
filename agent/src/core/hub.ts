// Talks to every connected webapp: devices (paired phones/tablets) and the desktop window.
import { timingSafeEqual } from 'node:crypto';
import {
  activeProfile,
  findKey,
  parseClientMsg,
  validateProfile,
  type ClientMsg,
  type Config,
  type DesktopInfo,
  type LiveState,
  type Profile,
  type ObsState,
  type ServerMsg,
} from '@istreampad/shared';
import type { ActionRunner } from './actions';
import type { JsonFile } from './jsonFile';
import type { Pairing } from './pairing';

/** Minimal socket surface, so tests do not need a real WebSocket. */
export interface Conn {
  send(data: string): void;
  close(): void;
  onMessage(fn: (data: string) => void): void;
  onClose(fn: () => void): void;
}

interface Session {
  conn: Conn;
  loopback: boolean;
  deviceId: string | null;
  desktop: boolean;
}

export interface HubDeps {
  config: () => Config;
  pairing: Pairing;
  obsState: () => ObsState;
  runner: ActionRunner;
  toggles: JsonFile<Record<string, boolean>>;
  desktopSecret: string;
  desktopInfo: () => Promise<DesktopInfo>;
  setObs: (host: string, port: number, password?: string) => Promise<void>;
  saveProfile: (profile: Profile) => void;
  log?: (msg: string) => void;
}

const sameSecret = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export class Hub {
  private sessions = new Set<Session>();

  constructor(private readonly d: HubDeps) {}

  attach(conn: Conn, loopback: boolean): void {
    const s: Session = { conn, loopback, deviceId: null, desktop: false };
    this.sessions.add(s);
    conn.onClose(() => this.sessions.delete(s));
    conn.onMessage((raw) => {
      const msg = parseClientMsg(raw);
      if (!msg) return this.send(s, { t: 'error', message: 'Bad message.' });
      this.handle(s, msg).catch((err: unknown) => this.send(s, { t: 'error', message: String((err as Error)?.message ?? err) }));
    });
  }

  private send(s: Session, m: ServerMsg): void {
    try {
      s.conn.send(JSON.stringify(m));
    } catch {
      // socket already gone
    }
  }

  private authed(s: Session): boolean {
    return s.desktop || s.deviceId !== null;
  }

  liveState(): LiveState {
    return { obs: this.d.obsState(), toggles: this.d.toggles.get() };
  }

  isOnline(deviceId: string): boolean {
    for (const s of this.sessions) if (s.deviceId === deviceId) return true;
    return false;
  }

  private welcome(s: Session): void {
    this.send(s, { t: 'profile', profile: activeProfile(this.d.config()) });
    this.send(s, { t: 'state', state: this.liveState() });
  }

  private async handle(s: Session, m: ClientMsg): Promise<void> {
    switch (m.t) {
      case 'hello': {
        const dev = m.token ? this.d.pairing.verify(m.token) : undefined;
        if (!dev) return this.send(s, { t: 'needPair' });
        s.deviceId = dev.id;
        this.welcome(s);
        void this.pushDesktopInfo();
        return;
      }
      case 'pair': {
        const r = this.d.pairing.pair(m.code, m.deviceName);
        if ('error' in r) return this.send(s, { t: 'pairFailed', reason: r.error });
        s.deviceId = r.device.id;
        this.d.log?.(`Paired device "${r.device.name}"`);
        this.send(s, { t: 'paired', token: r.token });
        this.welcome(s);
        void this.pushDesktopInfo();
        return;
      }
      case 'desktop': {
        if (!s.loopback || !sameSecret(m.secret, this.d.desktopSecret)) return this.send(s, { t: 'error', message: 'Not allowed.' });
        s.desktop = true;
        this.welcome(s);
        this.send(s, { t: 'desktopInfo', info: await this.d.desktopInfo() });
        return;
      }
      case 'press':
        if (!this.authed(s)) return this.send(s, { t: 'needPair' });
        return this.press(s, m.keyId);
      case 'newCode':
        if (!s.desktop) return;
        this.d.pairing.newCode();
        return this.pushDesktopInfo();
      case 'revoke':
        if (!s.desktop) return;
        if (this.d.pairing.revoke(m.deviceId)) {
          for (const x of this.sessions) {
            if (x.deviceId === m.deviceId) {
              this.send(x, { t: 'needPair' });
              x.deviceId = null;
              x.conn.close();
            }
          }
        }
        return this.pushDesktopInfo();
      case 'setObs':
        if (!s.desktop) return;
        await this.d.setObs(m.host, m.port, m.password);
        return this.pushDesktopInfo();
      case 'saveProfile': {
        if (!s.desktop) return this.send(s, { t: 'saved', ok: false, error: 'Not allowed.' });
        const error = validateProfile(m.profile);
        if (error) return this.send(s, { t: 'saved', ok: false, error: `Not saved: ${error}.` });
        this.d.saveProfile(m.profile);
        this.send(s, { t: 'saved', ok: true });
        this.broadcastProfile();
        return;
      }
    }
  }

  private async press(s: Session, keyId: string): Promise<void> {
    const key = findKey(activeProfile(this.d.config()), keyId);
    if (!key) return this.send(s, { t: 'result', keyId, ok: false, error: 'This key no longer exists.' });
    const ctx = { navigate: (to: string) => this.send(s, { t: 'nav', to }) };
    try {
      if (key.kind === 'folder') {
        if (key.folderPageId) ctx.navigate(key.folderPageId);
      } else if (key.kind === 'toggle') {
        const next = !this.d.toggles.get()[key.id];
        const act = next ? key.action : (key.offAction ?? key.action);
        if (act) await this.d.runner.run(act, ctx);
        this.d.toggles.set({ ...this.d.toggles.get(), [key.id]: next });
        this.broadcastState();
      } else if (key.action) {
        await this.d.runner.run(key.action, ctx);
      }
      this.send(s, { t: 'result', keyId, ok: true });
    } catch (err) {
      this.send(s, { t: 'result', keyId, ok: false, error: String((err as Error)?.message ?? err) });
    }
  }

  broadcastState(): void {
    const m: ServerMsg = { t: 'state', state: this.liveState() };
    for (const s of this.sessions) if (this.authed(s)) this.send(s, m);
  }

  broadcastProfile(): void {
    const m: ServerMsg = { t: 'profile', profile: activeProfile(this.d.config()) };
    for (const s of this.sessions) if (this.authed(s)) this.send(s, m);
  }

  async pushDesktopInfo(): Promise<void> {
    const desktops = [...this.sessions].filter((s) => s.desktop);
    if (!desktops.length) return;
    const info = await this.d.desktopInfo();
    for (const s of desktops) this.send(s, { t: 'desktopInfo', info });
  }

  closeAll(): void {
    for (const s of this.sessions) s.conn.close();
    this.sessions.clear();
  }
}
