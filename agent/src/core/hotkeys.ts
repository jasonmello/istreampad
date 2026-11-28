// Keyboard shortcuts through nut-js (optional native dependency).
// Key names in the config are case-insensitive: mod, ctrl, cmd, alt, shift, a-z, 0-9, f1-f24, enter, space...

const ALIASES: Record<string, string> = {
  ctrl: 'LeftControl',
  control: 'LeftControl',
  cmd: 'LeftCmd',
  command: 'LeftCmd',
  meta: 'LeftSuper',
  win: 'LeftSuper',
  super: 'LeftSuper',
  alt: 'LeftAlt',
  option: 'LeftAlt',
  opt: 'LeftAlt',
  shift: 'LeftShift',
  enter: 'Enter',
  return: 'Return',
  esc: 'Escape',
  escape: 'Escape',
  space: 'Space',
  tab: 'Tab',
  backspace: 'Backspace',
  delete: 'Delete',
  del: 'Delete',
  up: 'Up',
  down: 'Down',
  left: 'Left',
  right: 'Right',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
  minus: 'Minus',
  '-': 'Minus',
  equal: 'Equal',
  '=': 'Equal',
  playpause: 'AudioPlay',
  next: 'AudioNext',
  prev: 'AudioPrev',
  mute: 'AudioMute',
  volup: 'AudioVolUp',
  voldown: 'AudioVolDown',
};

/** Maps a config key name to a nut-js Key enum name. Throws for unknown names. */
export function keyName(name: string, platform: NodeJS.Platform = process.platform): string {
  const k = name.trim().toLowerCase();
  if (k === 'mod') return platform === 'darwin' ? 'LeftCmd' : 'LeftControl';
  if (ALIASES[k]) return ALIASES[k];
  if (/^[a-z]$/.test(k)) return k.toUpperCase();
  if (/^[0-9]$/.test(k)) return `Num${k}`;
  const f = /^f([1-9]|1[0-9]|2[0-4])$/.exec(k);
  if (f) return `F${f[1]}`;
  throw new Error(`Unknown key "${name}".`);
}

type NutKeyboard = {
  config: { autoDelayMs: number };
  pressKey(...keys: number[]): Promise<unknown>;
  releaseKey(...keys: number[]): Promise<unknown>;
};

let nut: Promise<{ keyboard: NutKeyboard; Key: Record<string, number> }> | null = null;

function loadNut() {
  nut ??= import('@nut-tree-fork/nut-js')
    .then((m) => {
      const mod = m as unknown as { keyboard: NutKeyboard; Key: Record<string, number> };
      mod.keyboard.config.autoDelayMs = 10;
      return mod;
    })
    .catch(() => {
      nut = null;
      throw new Error('Keyboard shortcuts are not available: the nut-js package did not load on this computer.');
    });
  return nut;
}

export async function pressKeys(names: string[]): Promise<void> {
  const mapped = names.map((n) => keyName(n));
  const { keyboard, Key } = await loadNut();
  const codes = mapped.map((m) => {
    const code = Key[m];
    if (code === undefined) throw new Error(`Unknown key "${m}".`);
    return code;
  });
  await keyboard.pressKey(...codes);
  await keyboard.releaseKey(...[...codes].reverse());
}
