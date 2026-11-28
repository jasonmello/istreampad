import type { Indicator, KeyDef, KeyStyle } from './config';

export interface ObsState {
  connected: boolean;
  /** Why we are not connected, in words for the user. */
  error?: string;
  streaming: boolean;
  recording: boolean;
  recordPaused: boolean;
  replayBuffer: boolean;
  virtualCam: boolean;
  scene: string | null;
  scenes: string[];
  /** Mute state of audio inputs, by input name. */
  muted: Record<string, boolean>;
}

export interface LiveState {
  obs: ObsState;
  toggles: Record<string, boolean>;
}

export const EMPTY_OBS: ObsState = {
  connected: false,
  streaming: false,
  recording: false,
  recordPaused: false,
  replayBuffer: false,
  virtualCam: false,
  scene: null,
  scenes: [],
  muted: {},
};

export function isIndicatorOn(ind: Indicator, key: KeyDef, s: LiveState): boolean {
  switch (ind.kind) {
    case 'obsStreaming':
      return s.obs.streaming;
    case 'obsRecording':
      return s.obs.recording;
    case 'obsRecordPaused':
      return s.obs.recordPaused;
    case 'obsReplayBuffer':
      return s.obs.replayBuffer;
    case 'obsVirtualCam':
      return s.obs.virtualCam;
    case 'obsScene':
      return s.obs.scene === ind.scene;
    case 'obsMuted':
      return s.obs.muted[ind.input] === true;
    case 'toggle':
      return s.toggles[key.id] === true;
  }
}

/** True when the key should show its active look. Toggle keys default to their own state. */
export function isKeyActive(key: KeyDef, s: LiveState): boolean {
  const ind = key.indicator ?? (key.kind === 'toggle' ? ({ kind: 'toggle' } as const) : undefined);
  return ind ? isIndicatorOn(ind, key, s) : false;
}

export function effectiveStyle(key: KeyDef, s: LiveState): KeyStyle {
  return isKeyActive(key, s) && key.activeStyle ? { ...key.style, ...key.activeStyle } : key.style;
}
