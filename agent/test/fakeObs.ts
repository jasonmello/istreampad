import type { ObsClient } from '../src/core/obs';

/** In-memory OBS that answers the requests iStreamPad uses and emits events like OBS does. */
export class FakeObs {
  streaming = false;
  recording = false;
  scene = 'Camera';
  scenes = ['Camera', 'Screen', 'Be right back'];
  inputs: Record<string, boolean | null> = { 'Mic/Aux': false, 'Desktop Audio': false, 'Webcam': null };
  password: string | undefined;
  refuse = false;
  calls: string[] = [];
  private handlers = new Map<string, ((d: Record<string, unknown>) => void)[]>();

  emit(event: string, data: Record<string, unknown> = {}) {
    for (const h of this.handlers.get(event) ?? []) h(data);
  }

  client = (): ObsClient => ({
    connect: async (_url, password) => {
      if (this.refuse) throw Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:4455'), { code: 'ECONNREFUSED' });
      if (this.password && password !== this.password) throw Object.assign(new Error('Authentication failed.'), { code: 4009 });
    },
    disconnect: async () => {},
    on: (event, h) => this.handlers.set(event, [...(this.handlers.get(event) ?? []), h]),
    call: async (type, data) => {
      this.calls.push(data ? `${type} ${JSON.stringify(data)}` : type);
      switch (type) {
        case 'GetStreamStatus':
          return { outputActive: this.streaming };
        case 'GetRecordStatus':
          return { outputActive: this.recording, outputPaused: false };
        case 'GetCurrentProgramScene':
          return { currentProgramSceneName: this.scene };
        case 'GetReplayBufferStatus':
          throw new Error('Replay buffer is not enabled');
        case 'GetVirtualCamStatus':
          return { outputActive: false };
        case 'GetSceneList':
          return { scenes: [...this.scenes].reverse().map((sceneName) => ({ sceneName })) };
        case 'GetInputList':
          return { inputs: Object.keys(this.inputs).map((inputName) => ({ inputName })) };
        case 'GetInputMute': {
          const v = this.inputs[String(data?.inputName)];
          if (v === null || v === undefined) throw new Error('Input has no audio');
          return { inputMuted: v };
        }
        case 'ToggleStream':
          this.streaming = !this.streaming;
          this.emit('StreamStateChanged', { outputActive: this.streaming });
          return {};
        case 'SetCurrentProgramScene':
          if (!this.scenes.includes(String(data?.sceneName))) throw new Error(`No source was found by the name of \`${data?.sceneName}\``);
          this.scene = String(data?.sceneName);
          this.emit('CurrentProgramSceneChanged', { sceneName: this.scene });
          return {};
        case 'ToggleInputMute': {
          const name = String(data?.inputName);
          this.inputs[name] = !this.inputs[name];
          this.emit('InputMuteStateChanged', { inputName: name, inputMuted: this.inputs[name] });
          return {};
        }
        default:
          return {};
      }
    },
  });
}
