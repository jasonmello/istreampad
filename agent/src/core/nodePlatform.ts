// Platform for the headless dev agent (no Electron). Electron overrides open and sound.
import { spawn, type ChildProcess } from 'node:child_process';
import type { Platform } from './actions';
import { pressKeys } from './hotkeys';

function run(cmd: string, args: string[]): Promise<void> {
  return new Promise((ok, fail) => {
    const p = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true });
    p.on('error', fail);
    p.on('spawn', () => {
      p.unref();
      ok();
    });
  });
}

export function openWithOs(target: string): Promise<void> {
  if (process.platform === 'darwin') return run('open', [target]);
  if (process.platform === 'win32') return run('cmd', ['/c', 'start', '""', target]);
  return run('xdg-open', [target]);
}

export function nodePlatform(): Platform {
  const sounds = new Set<ChildProcess>();
  return {
    open: openWithOs,
    pressKeys,
    async playSound(file, volume) {
      if (process.platform !== 'darwin') throw new Error('Sounds need the desktop app (not the headless dev agent).');
      const p = spawn('afplay', ['-v', String(volume), file], { stdio: 'ignore' });
      sounds.add(p);
      p.on('exit', () => sounds.delete(p));
      await new Promise<void>((ok, fail) => {
        p.on('error', fail);
        p.on('spawn', () => ok());
      });
    },
    async stopSounds() {
      for (const p of sounds) p.kill();
      sounds.clear();
    },
  };
}
