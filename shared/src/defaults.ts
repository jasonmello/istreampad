import type { Config, KeyDef } from './config';

const LIVE_RED = '#d93a3f';
const KEY = '#24262b';

function scene(id: string, name: string, emoji: string): KeyDef {
  return {
    id,
    kind: 'action',
    style: { label: name, icon: { kind: 'emoji', value: emoji }, color: KEY },
    activeStyle: { color: '#2f6bff' },
    indicator: { kind: 'obsScene', scene: name },
    action: { type: 'obs', command: 'setScene', scene: name },
  };
}

function mute(id: string, label: string, input: string, icon: string, mutedIcon: string): KeyDef {
  return {
    id,
    kind: 'action',
    style: { label, icon: { kind: 'lucide', value: icon }, color: KEY },
    activeStyle: { icon: { kind: 'lucide', value: mutedIcon }, color: '#5a1f22', textColor: '#ffb3b5' },
    indicator: { kind: 'obsMuted', input },
    action: { type: 'obs', command: 'toggleMute', input },
  };
}

/** First-run config: a "Streaming" profile wired to OBS, plus a folder of shortcuts. */
export function defaultConfig(): Config {
  return {
    version: 1,
    port: 8765,
    activeProfileId: 'streaming',
    obs: { host: '127.0.0.1', port: 4455 },
    profiles: [
      {
        id: 'streaming',
        name: 'Streaming',
        grid: { portrait: { rows: 5, cols: 3 }, landscape: { rows: 3, cols: 5 } },
        gap: 12,
        background: '#0f1012',
        homePageId: 'main',
        pages: [
          {
            id: 'main',
            name: 'Main',
            keys: [
              {
                id: 'live',
                kind: 'action',
                style: { label: 'Go live', icon: { kind: 'lucide', value: 'Radio' }, color: KEY },
                activeStyle: { label: 'LIVE', color: LIVE_RED },
                indicator: { kind: 'obsStreaming' },
                action: { type: 'obs', command: 'toggleStream' },
              },
              {
                id: 'rec',
                kind: 'action',
                style: { label: 'Record', icon: { kind: 'lucide', value: 'Circle' }, color: KEY },
                activeStyle: { label: 'REC', icon: { kind: 'lucide', value: 'CircleStop' }, color: LIVE_RED },
                indicator: { kind: 'obsRecording' },
                action: { type: 'obs', command: 'toggleRecord' },
              },
              {
                id: 'rec-pause',
                kind: 'action',
                style: { label: 'Pause rec', icon: { kind: 'lucide', value: 'Pause' }, color: KEY },
                activeStyle: { label: 'Paused', icon: { kind: 'lucide', value: 'Play' }, color: '#8a6512' },
                indicator: { kind: 'obsRecordPaused' },
                action: { type: 'obs', command: 'toggleRecordPause' },
              },
              scene('scene-cam', 'Camera', '🎥'),
              scene('scene-screen', 'Screen', '🖥️'),
              scene('scene-brb', 'Be right back', '☕'),
              mute('mic', 'Mic', 'Mic/Aux', 'Mic', 'MicOff'),
              mute('desktop-audio', 'Desktop audio', 'Desktop Audio', 'Volume2', 'VolumeX'),
              {
                id: 'replay',
                kind: 'action',
                style: { label: 'Save replay', icon: { kind: 'lucide', value: 'Clapperboard' }, color: KEY },
                action: { type: 'obs', command: 'saveReplay' },
              },
              {
                id: 'replay-buffer',
                kind: 'action',
                style: { label: 'Replay buffer', icon: { kind: 'lucide', value: 'Rewind' }, color: KEY },
                activeStyle: { color: '#1f5a3a' },
                indicator: { kind: 'obsReplayBuffer' },
                action: { type: 'obs', command: 'toggleReplayBuffer' },
              },
              {
                id: 'vcam',
                kind: 'action',
                style: { label: 'Virtual cam', icon: { kind: 'lucide', value: 'Webcam' }, color: KEY },
                activeStyle: { color: '#1f5a3a' },
                indicator: { kind: 'obsVirtualCam' },
                action: { type: 'obs', command: 'toggleVirtualCam' },
              },
              {
                id: 'all-scenes',
                kind: 'folder',
                style: { label: 'All scenes', icon: { kind: 'lucide', value: 'LayoutGrid' }, color: '#1d2a4a' },
                folderPageId: 'scenes',
              },
              {
                id: 'shortcuts',
                kind: 'folder',
                style: { label: 'Shortcuts', icon: { kind: 'lucide', value: 'Folder' }, color: '#2b2440' },
                folderPageId: 'shortcuts',
              },
            ],
          },
          {
            id: 'scenes',
            name: 'Scenes',
            folder: true,
            autoScenes: true,
            keys: [],
          },
          {
            id: 'shortcuts',
            name: 'Shortcuts',
            folder: true,
            keys: [
              {
                id: 'screenshot',
                kind: 'action',
                style: { label: 'Screenshot', icon: { kind: 'lucide', value: 'Camera' }, color: KEY },
                action: { type: 'hotkey', keys: ['mod', 'shift', '4'] },
              },
              {
                id: 'twitch',
                kind: 'action',
                style: { label: 'Twitch dashboard', icon: { kind: 'lucide', value: 'MonitorPlay' }, color: '#3b2a63' },
                action: { type: 'open', target: 'https://dashboard.twitch.tv' },
              },
              {
                id: 'stop-sounds',
                kind: 'action',
                style: { label: 'Stop sounds', icon: { kind: 'lucide', value: 'VolumeOff' }, color: KEY },
                action: { type: 'stopSounds' },
              },
              {
                id: 'start-show',
                kind: 'action',
                style: { label: 'Start show', icon: { kind: 'emoji', value: '🚀' }, color: '#3a2a12' },
                action: {
                  type: 'multi',
                  steps: [
                    { action: { type: 'obs', command: 'setScene', scene: 'Be right back' } },
                    { action: { type: 'obs', command: 'startStream' }, delayMs: 3000 },
                    { action: { type: 'obs', command: 'setScene', scene: 'Camera' } },
                  ],
                },
              },
            ],
          },
        ],
      },
    ],
  };
}
