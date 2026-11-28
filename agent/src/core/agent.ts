// Wires config, pairing, OBS, actions, hub and server together.
// Used by both the Electron app and the headless dev agent.
import { randomBytes } from 'node:crypto';
import { watchFile, unwatchFile } from 'node:fs';
import { join } from 'node:path';
import QRCode from 'qrcode';
import { defaultConfig, type Config, type DesktopInfo } from '@istreampad/shared';
import { ActionRunner, type Platform } from './actions';
import { Hub } from './hub';
import { JsonFile } from './jsonFile';
import { lanAddress } from './lan';
import { ObsBridge, type ObsClient } from './obs';
import { isSecurityData, Pairing, type SecurityData } from './pairing';
import { startServer } from './server';

/** Where secrets (the OBS password) live. Electron encrypts them with the OS keychain. */
export interface SecretBox {
  get(name: string): string | undefined;
  set(name: string, value: string | undefined): void;
}

export interface AgentOptions {
  dataDir: string;
  webRoot: string;
  platform: Platform;
  secrets: SecretBox;
  makeObsClient: () => ObsClient;
  log?: (msg: string) => void;
  /** Overrides the configured port without saving it (tests use 0 for a free port). */
  port?: number;
}

export function isConfig(v: unknown): v is Config {
  const c = v as Config;
  return !!c && c.version === 1 && Array.isArray(c.profiles) && c.profiles.length > 0 && typeof c.port === 'number';
}

export async function startAgent(o: AgentOptions) {
  const log = o.log ?? (() => {});
  const config = new JsonFile<Config>(join(o.dataDir, 'config.json'), defaultConfig, isConfig);
  const fresh = config.get();
  config.set({ ...defaultConfig(), ...fresh, obs: { ...defaultConfig().obs, ...fresh.obs } }); // write defaults on first run
  const security = new JsonFile<SecurityData>(join(o.dataDir, 'security.json'), () => ({ devices: [] }), isSecurityData);
  const toggles = new JsonFile<Record<string, boolean>>(join(o.dataDir, 'state.json'), () => ({}));
  const pairing = new Pairing(security);
  const desktopSecret = randomBytes(24).toString('base64url');

  const obs = new ObsBridge(o.makeObsClient, () => ({ ...config.get().obs, password: o.secrets.get('obsPassword') }));
  const runner = new ActionRunner(obs, o.platform);

  let port = o.port ?? config.get().port;
  const baseUrl = () => `http://${lanAddress()}:${port}`;

  const hub: Hub = new Hub({
    config: () => config.get(),
    pairing,
    obsState: () => obs.state,
    runner,
    toggles,
    desktopSecret,
    log,
    desktopInfo: async (): Promise<DesktopInfo> => {
      const { code, expiresAt } = pairing.current();
      const url = baseUrl();
      return {
        url,
        code,
        codeExpiresAt: expiresAt,
        qr: await QRCode.toDataURL(`${url}/#pair=${code}`, { margin: 1, width: 320 }),
        devices: pairing.devices().map((d) => ({
          id: d.id,
          name: d.name,
          createdAt: d.createdAt,
          lastSeenAt: d.lastSeenAt,
          online: hub.isOnline(d.id),
        })),
        obs: { ...config.get().obs, hasPassword: !!o.secrets.get('obsPassword') },
      };
    },
    saveProfile: (profile) => {
      const c = config.get();
      const exists = c.profiles.some((x) => x.id === profile.id);
      config.set({
        ...c,
        profiles: exists ? c.profiles.map((x) => (x.id === profile.id ? profile : x)) : [...c.profiles, profile],
        activeProfileId: profile.id,
      });
    },
    setObs: async (host, p, password) => {
      config.set({ ...config.get(), obs: { host: host.trim() || '127.0.0.1', port: p } });
      if (password !== undefined) o.secrets.set('obsPassword', password || undefined);
      log(`OBS settings changed: ${host}:${p}`);
      await obs.restart();
    },
  });

  obs.on('change', () => hub.broadcastState());

  const server = await startServer({ port, webRoot: o.webRoot, hub });
  if (server.port !== port) {
    port = server.port;
    if (o.port === undefined) config.set({ ...config.get(), port });
  }
  obs.start();

  // Hand edits to config.json reach the devices without a restart (until the editor exists).
  const onConfigFile = () => {
    if (config.reload(isConfig)) {
      log('config.json changed, sending the new layout');
      hub.broadcastProfile();
    } else log('config.json is not valid JSON or has no profiles; keeping the previous version');
  };
  watchFile(config.path, { interval: 1000 }, onConfigFile);

  // Refresh the code shown on the desktop when it expires.
  const codeTimer = setInterval(() => {
    if (pairing.current().expiresAt - Date.now() > 4 * 60_000) void hub.pushDesktopInfo();
  }, 30_000);

  log(`iStreamPad is running at ${baseUrl()}`);

  return {
    get port() {
      return port;
    },
    url: baseUrl,
    desktopUrl: () => `http://127.0.0.1:${port}/#desktop=${desktopSecret}`,
    pairing,
    hub,
    obs,
    async stop() {
      clearInterval(codeTimer);
      unwatchFile(config.path, onConfigFile);
      await obs.stop();
      await server.close();
    },
  };
}

export type RunningAgent = Awaited<ReturnType<typeof startAgent>>;
