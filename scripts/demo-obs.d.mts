export interface DemoObs {
  state: {
    streaming: boolean;
    recording: boolean;
    recordPaused: boolean;
    replayBuffer: boolean;
    virtualCam: boolean;
    scene: string;
    scenes: string[];
    inputs: Record<string, boolean | null>;
  };
  set: {
    streaming(v: boolean): void;
    recording(v: boolean): void;
    replayBuffer(v: boolean): void;
    virtualCam(v: boolean): void;
    scene(name: string): void;
    muted(input: string, muted: boolean): void;
  };
  ready: Promise<void>;
  close(): Promise<void>;
}
export function startDemoObs(opts?: { port?: number; log?: (m: string) => void }): DemoObs;
