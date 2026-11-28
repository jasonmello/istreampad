// Runs key actions. OBS goes through the bridge; everything that touches the OS
// goes through a Platform, so Electron and the headless dev agent can differ.
import type { Action, ObsCommand } from '@istreampad/shared';

export interface Platform {
  /** App, file, folder or URL. */
  open(target: string): Promise<void>;
  pressKeys(keys: string[]): Promise<void>;
  playSound(file: string, volume: number): Promise<void>;
  stopSounds(): Promise<void>;
}

export interface ObsCaller {
  call(requestType: string, data?: Record<string, unknown>): Promise<unknown>;
}

export interface RunContext {
  /** Ask the device that pressed the key to change page. */
  navigate(to: string): void;
}

const MAX_DEPTH = 4;
const MAX_STEPS = 50;
const MAX_DELAY_MS = 60_000;

const OBS_REQUESTS: Record<Exclude<ObsCommand, 'setScene' | 'toggleMute'>, string> = {
  toggleStream: 'ToggleStream',
  startStream: 'StartStream',
  stopStream: 'StopStream',
  toggleRecord: 'ToggleRecord',
  startRecord: 'StartRecord',
  stopRecord: 'StopRecord',
  toggleRecordPause: 'ToggleRecordPause',
  saveReplay: 'SaveReplayBuffer',
  toggleReplayBuffer: 'ToggleReplayBuffer',
  toggleVirtualCam: 'ToggleVirtualCam',
};

export class ActionRunner {
  constructor(
    private readonly obs: ObsCaller,
    private readonly platform: Platform,
    private readonly sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  ) {}

  async run(action: Action, ctx: RunContext, depth = 0): Promise<void> {
    switch (action.type) {
      case 'obs':
        return this.runObs(action.command, action.scene, action.input);
      case 'hotkey':
        if (!action.keys.length) throw new Error('The shortcut has no keys.');
        return this.platform.pressKeys(action.keys);
      case 'open':
        if (!action.target.trim()) throw new Error('Nothing to open.');
        return this.platform.open(action.target.trim());
      case 'sound':
        return this.platform.playSound(action.file, Math.max(0, Math.min(1, action.volume ?? 1)));
      case 'stopSounds':
        return this.platform.stopSounds();
      case 'navigate':
        ctx.navigate(action.to);
        return;
      case 'multi': {
        if (depth >= MAX_DEPTH) throw new Error('Too many nested sequences.');
        for (const step of action.steps.slice(0, MAX_STEPS)) {
          await this.run(step.action, ctx, depth + 1);
          const d = Math.max(0, Math.min(MAX_DELAY_MS, step.delayMs ?? 0));
          if (d) await this.sleep(d);
        }
        return;
      }
    }
  }

  private async runObs(command: ObsCommand, scene?: string, input?: string): Promise<void> {
    if (command === 'setScene') {
      if (!scene) throw new Error('Choose a scene for this key.');
      await this.obs.call('SetCurrentProgramScene', { sceneName: scene });
      return;
    }
    if (command === 'toggleMute') {
      if (!input) throw new Error('Choose an audio source for this key.');
      await this.obs.call('ToggleInputMute', { inputName: input });
      return;
    }
    await this.obs.call(OBS_REQUESTS[command]);
  }
}
