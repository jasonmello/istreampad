// Connection to OBS Studio through obs-websocket v5 (built into OBS 28+).
// Event-driven: we read the full state once on connect, then follow OBS events.
import { EventEmitter } from 'node:events';
import { EMPTY_OBS, type ObsState } from '@istreampad/shared';

/** The subset of obs-websocket-js we use; tests pass a fake. */
export interface ObsClient {
  connect(url: string, password?: string): Promise<void>;
  disconnect(): Promise<void>;
  call(requestType: string, requestData?: Record<string, unknown>): Promise<Record<string, unknown>>;
  on(event: string, handler: (data: Record<string, unknown>) => void): void;
}

export interface ObsConnection {
  host: string;
  port: number;
  password?: string;
}

export const AUTH_FAILED_CODE = 4009;

export function describeObsError(err: unknown): string {
  const e = err as { code?: number | string; message?: string };
  if (e?.code === AUTH_FAILED_CODE || /auth/i.test(e?.message ?? '')) return 'Wrong OBS WebSocket password.';
  if (e?.code === 'ECONNREFUSED' || /ECONNREFUSED|1006|closed/i.test(String(e?.message ?? e?.code ?? ''))) {
    return 'OBS is closed, or its WebSocket server is off (OBS → Tools → WebSocket Server Settings).';
  }
  return e?.message ? `OBS: ${e.message}` : 'Could not connect to OBS.';
}

const RETRY_MS = [1000, 2000, 5000, 10_000];

export class ObsBridge extends EventEmitter<{ change: [ObsState] }> {
  private st: ObsState = { ...EMPTY_OBS, muted: {} };
  private client: ObsClient | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private running = false;
  private generation = 0;

  constructor(
    private readonly makeClient: () => ObsClient,
    private readonly settings: () => ObsConnection,
  ) {
    super();
  }

  get state(): ObsState {
    return this.st;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    void this.connect();
  }

  async stop(): Promise<void> {
    this.running = false;
    this.generation++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const c = this.client;
    this.client = null;
    if (c) await c.disconnect().catch(() => {});
    this.patch({ ...EMPTY_OBS, muted: {} });
  }

  /** Reconnect with new settings (host, port or password changed). */
  async restart(): Promise<void> {
    await this.stop();
    this.attempt = 0;
    this.start();
  }

  async call(requestType: string, data?: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!this.client || !this.st.connected) throw new Error(this.st.error ?? 'OBS is not connected.');
    return this.client.call(requestType, data);
  }

  private patch(p: Partial<ObsState>): void {
    this.st = { ...this.st, ...p };
    this.emit('change', this.st);
  }

  private schedule(): void {
    if (!this.running) return;
    const ms = RETRY_MS[Math.min(this.attempt, RETRY_MS.length - 1)]!;
    this.attempt++;
    this.timer = setTimeout(() => void this.connect(), ms);
  }

  private async connect(): Promise<void> {
    this.timer = null;
    if (!this.running) return;
    const gen = ++this.generation;
    const s = this.settings();
    const client = this.makeClient();
    this.listen(client, gen);
    try {
      await client.connect(`ws://${s.host}:${s.port}`, s.password || undefined);
      if (gen !== this.generation) {
        await client.disconnect().catch(() => {});
        return;
      }
      this.client = client;
      this.attempt = 0;
      await this.refresh();
    } catch (err) {
      if (gen !== this.generation) return;
      this.client = null;
      await client.disconnect().catch(() => {});
      this.patch({ ...EMPTY_OBS, muted: {}, error: describeObsError(err) });
      this.schedule();
    }
  }

  private listen(c: ObsClient, gen: number): void {
    const on = (event: string, fn: (d: Record<string, unknown>) => void) =>
      c.on(event, (d) => {
        if (gen === this.generation) fn(d ?? {});
      });
    on('ConnectionClosed', (d) => {
      if (this.client !== c) return;
      this.client = null;
      this.patch({ ...EMPTY_OBS, muted: {}, error: describeObsError(d) });
      this.schedule();
    });
    on('StreamStateChanged', (d) => this.patch({ streaming: d.outputActive === true }));
    on('RecordStateChanged', (d) => {
      const state = String(d.outputState ?? '');
      this.patch({
        recording: d.outputActive === true,
        recordPaused: state === 'OBS_WEBSOCKET_OUTPUT_PAUSED' ? true : state === 'OBS_WEBSOCKET_OUTPUT_RESUMED' ? false : d.outputActive === true && this.st.recordPaused,
      });
    });
    on('ReplayBufferStateChanged', (d) => this.patch({ replayBuffer: d.outputActive === true }));
    on('VirtualcamStateChanged', (d) => this.patch({ virtualCam: d.outputActive === true }));
    on('CurrentProgramSceneChanged', (d) => this.patch({ scene: String(d.sceneName ?? '') || null }));
    on('InputMuteStateChanged', (d) => this.patch({ muted: { ...this.st.muted, [String(d.inputName)]: d.inputMuted === true } }));
    const relist = () => void this.refreshLists().catch(() => {});
    for (const e of ['SceneListChanged', 'SceneCreated', 'SceneRemoved', 'SceneNameChanged', 'InputCreated', 'InputRemoved', 'InputNameChanged']) on(e, relist);
  }

  private async safe(req: string, data?: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    try {
      return await this.client!.call(req, data);
    } catch {
      return null; // e.g. replay buffer not enabled in OBS
    }
  }

  private async refresh(): Promise<void> {
    const [stream, rec, scene, replay, vcam] = await Promise.all([
      this.safe('GetStreamStatus'),
      this.safe('GetRecordStatus'),
      this.safe('GetCurrentProgramScene'),
      this.safe('GetReplayBufferStatus'),
      this.safe('GetVirtualCamStatus'),
    ]);
    this.patch({
      connected: true,
      error: undefined,
      streaming: stream?.outputActive === true,
      recording: rec?.outputActive === true,
      recordPaused: rec?.outputPaused === true,
      replayBuffer: replay?.outputActive === true,
      virtualCam: vcam?.outputActive === true,
      scene: String(scene?.currentProgramSceneName ?? scene?.sceneName ?? '') || null,
    });
    await this.refreshLists();
  }

  private async refreshLists(): Promise<void> {
    if (!this.client) return;
    const scenes = await this.safe('GetSceneList');
    const inputs = await this.safe('GetInputList');
    const sceneNames = ((scenes?.scenes as { sceneName: string }[] | undefined) ?? [])
      .map((s) => s.sceneName)
      .reverse(); // OBS lists bottom-up
    const muted: Record<string, boolean> = {};
    for (const i of (inputs?.inputs as { inputName: string }[] | undefined) ?? []) {
      const r = await this.safe('GetInputMute', { inputName: i.inputName });
      if (r && typeof r.inputMuted === 'boolean') muted[i.inputName] = r.inputMuted; // only audio inputs answer
    }
    this.patch({ scenes: sceneNames, muted });
  }
}

/** Real client backed by obs-websocket-js. */
export async function createObsClient(): Promise<() => ObsClient> {
  const { default: OBSWebSocket } = await import('obs-websocket-js');
  return () => {
    const ws = new OBSWebSocket();
    return {
      connect: async (url, password) => {
        await ws.connect(url, password);
      },
      disconnect: () => ws.disconnect(),
      call: (type, data) => (ws.call as (t: string, d?: object) => Promise<Record<string, unknown>>)(type, data),
      on: (event, handler) => (ws.on as (e: string, h: (d: Record<string, unknown>) => void) => void)(event, handler),
    };
  };
}
