// Config schema: what the agent stores in config.json and sends to devices.
// Model adapted from PadNook (MIT, see THIRD-PARTY-NOTICES.md): profiles -> pages -> keys on a grid.

export interface GridSize {
  rows: number;
  cols: number;
}

export interface IconRef {
  /** `emoji`: a literal emoji. `lucide`: a Lucide icon name in PascalCase, e.g. `Mic`. */
  kind: 'emoji' | 'lucide';
  value: string;
}

export interface KeyStyle {
  label: string;
  icon?: IconRef;
  /** Key background, any CSS color. */
  color: string;
  textColor?: string;
}

export type ObsCommand =
  | 'toggleStream'
  | 'startStream'
  | 'stopStream'
  | 'toggleRecord'
  | 'startRecord'
  | 'stopRecord'
  | 'toggleRecordPause'
  | 'saveReplay'
  | 'toggleReplayBuffer'
  | 'toggleVirtualCam'
  | 'setScene'
  | 'toggleMute';

export type Action =
  | { type: 'obs'; command: ObsCommand; scene?: string; input?: string }
  /** Key names, e.g. `["mod", "shift", "F9"]`. `mod` is Cmd on macOS and Ctrl on Windows. */
  | { type: 'hotkey'; keys: string[] }
  /** An app, file, folder or URL. */
  | { type: 'open'; target: string }
  /** Absolute path of an mp3/wav/ogg file on the computer. Volume 0..1. */
  | { type: 'sound'; file: string; volume?: number }
  | { type: 'stopSounds' }
  /** Runs steps in order; `delayMs` is the wait after that step. Stops at the first failure. */
  | { type: 'multi'; steps: { action: Action; delayMs?: number }[] }
  /** `back` and `home` move inside the page stack; anything else is a page id. */
  | { type: 'navigate'; to: string };

/** Live condition that turns a key "active" (it then shows its activeStyle). */
export type Indicator =
  | { kind: 'obsStreaming' }
  | { kind: 'obsRecording' }
  | { kind: 'obsRecordPaused' }
  | { kind: 'obsReplayBuffer' }
  | { kind: 'obsVirtualCam' }
  | { kind: 'obsScene'; scene: string }
  | { kind: 'obsMuted'; input: string }
  /** The key's own ON/OFF state (toggle keys). */
  | { kind: 'toggle' };

export interface KeyDef {
  id: string;
  /**
   * `action`: runs `action` on press.
   * `toggle`: flips its ON/OFF state, runs `action` when turning on and `offAction` (or `action`) when turning off.
   * `folder`: opens page `folderPageId`.
   */
  kind: 'action' | 'toggle' | 'folder';
  style: KeyStyle;
  /** Style overrides while the indicator is true. */
  activeStyle?: Partial<KeyStyle>;
  indicator?: Indicator;
  action?: Action;
  offAction?: Action;
  folderPageId?: string;
  /** Size in cells, default 1x1. */
  span?: { w: number; h: number };
}

export interface Page {
  id: string;
  name: string;
  /** Folder pages only open from a folder key; they get an automatic back key. */
  folder?: boolean;
  /** Adds one key per OBS scene after `keys`, kept in sync with OBS. */
  autoScenes?: boolean;
  /** Keys flow into the grid in this order, in both orientations. */
  keys: KeyDef[];
}

export interface Profile {
  id: string;
  name: string;
  grid: { portrait: GridSize; landscape: GridSize };
  /** Gap between keys, px. */
  gap: number;
  background: string;
  homePageId: string;
  pages: Page[];
}

export interface ObsSettings {
  host: string;
  port: number;
}

export interface Config {
  version: 1;
  port: number;
  activeProfileId: string;
  obs: ObsSettings;
  profiles: Profile[];
}

export function activeProfile(config: Config): Profile {
  const p = config.profiles.find((x) => x.id === config.activeProfileId) ?? config.profiles[0];
  if (!p) throw new Error('Config has no profiles');
  return p;
}

/** Generated scene keys use this id prefix followed by the scene name. */
export const SCENE_KEY_PREFIX = 'obs-scene:';

export function sceneKey(scene: string): KeyDef {
  return {
    id: SCENE_KEY_PREFIX + scene,
    kind: 'action',
    style: { label: scene, icon: { kind: 'lucide', value: 'Film' }, color: '#24262b' },
    activeStyle: { color: '#2f6bff' },
    indicator: { kind: 'obsScene', scene },
    action: { type: 'obs', command: 'setScene', scene },
  };
}

export function findKey(profile: Profile, keyId: string): KeyDef | undefined {
  if (keyId.startsWith(SCENE_KEY_PREFIX)) return sceneKey(keyId.slice(SCENE_KEY_PREFIX.length));
  for (const page of profile.pages) {
    const k = page.keys.find((x) => x.id === keyId);
    if (k) return k;
  }
  return undefined;
}
