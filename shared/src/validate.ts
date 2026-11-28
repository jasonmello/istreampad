// Checks a profile sent by the editor before the agent saves it.
// Returns null when valid, or the first problem in words.
import type { Action, Profile } from './config';

const OBS_COMMANDS = new Set([
  'toggleStream', 'startStream', 'stopStream', 'toggleRecord', 'startRecord', 'stopRecord', 'toggleRecordPause',
  'saveReplay', 'toggleReplayBuffer', 'toggleVirtualCam', 'setScene', 'toggleMute',
]);
const INDICATORS = new Set(['obsStreaming', 'obsRecording', 'obsRecordPaused', 'obsReplayBuffer', 'obsVirtualCam', 'obsScene', 'obsMuted', 'toggle']);
const KINDS = new Set(['action', 'toggle', 'folder']);

type O = Record<string, unknown>;
const obj = (v: unknown): v is O => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length <= max;
const optStr = (v: unknown, max = 200) => v === undefined || str(v, max);
const int = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

export const LIMITS = { pages: 100, keysPerPage: 200, gridMax: 12, label: 60 } as const;

function checkStyle(s: unknown, partial: boolean): string | null {
  if (!obj(s)) return 'style is missing';
  if (partial ? !optStr(s.label, LIMITS.label) : !str(s.label, LIMITS.label)) return `label must be text up to ${LIMITS.label} characters`;
  if (partial ? !optStr(s.color, 40) : !str(s.color, 40)) return 'color must be a CSS color';
  if (!optStr(s.textColor, 40)) return 'text color must be a CSS color';
  if (s.icon !== undefined) {
    if (!obj(s.icon) || (s.icon.kind !== 'emoji' && s.icon.kind !== 'lucide') || !str(s.icon.value, 64)) return 'icon is not valid';
  }
  return null;
}

export function validateAction(a: unknown, depth = 0): string | null {
  if (!obj(a)) return 'action is missing';
  const x = a as O & { type: Action['type'] };
  switch (x.type) {
    case 'obs':
      if (!OBS_COMMANDS.has(String(x.command))) return 'unknown OBS command';
      if (!optStr(x.scene) || !optStr(x.input)) return 'OBS scene or source name is too long';
      return null;
    case 'hotkey':
      return Array.isArray(x.keys) && x.keys.length > 0 && x.keys.length <= 6 && x.keys.every((k) => str(k, 20)) ? null : 'shortcut keys are not valid';
    case 'open':
      return str(x.target, 2000) ? null : 'what to open is missing';
    case 'sound':
      if (!str(x.file, 2000)) return 'sound file is missing';
      return x.volume === undefined || (typeof x.volume === 'number' && x.volume >= 0 && x.volume <= 1) ? null : 'volume must be from 0 to 1';
    case 'stopSounds':
      return null;
    case 'navigate':
      return str(x.to, 100) ? null : 'page to open is missing';
    case 'multi': {
      if (depth >= 3) return 'sequences are nested too deep';
      if (!Array.isArray(x.steps) || x.steps.length > 50) return 'a sequence has up to 50 steps';
      for (const s of x.steps) {
        if (!obj(s)) return 'a sequence step is not valid';
        if (s.delayMs !== undefined && !int(s.delayMs, 0, 60_000)) return 'a wait must be from 0 to 60000 ms';
        const e = validateAction(s.action, depth + 1);
        if (e) return e;
      }
      return null;
    }
    default:
      return 'unknown action type';
  }
}

export function validateProfile(v: unknown): string | null {
  if (!obj(v)) return 'profile is missing';
  if (!str(v.id, 64) || !str(v.name, 60)) return 'profile id or name is not valid';
  const g = v.grid;
  if (!obj(g) || !obj(g.portrait) || !obj(g.landscape)) return 'grid is missing';
  for (const o of [g.portrait, g.landscape] as O[]) {
    if (!int(o.rows, 1, LIMITS.gridMax) || !int(o.cols, 1, LIMITS.gridMax)) return `grid rows and columns must be from 1 to ${LIMITS.gridMax}`;
  }
  if (!int(v.gap, 0, 64)) return 'gap must be from 0 to 64';
  if (!str(v.background, 40)) return 'background must be a CSS color';
  if (!Array.isArray(v.pages) || v.pages.length === 0 || v.pages.length > LIMITS.pages) return 'pages are missing';
  const pageIds = new Set<string>();
  const keyIds = new Set<string>();
  for (const pg of v.pages as unknown[]) {
    if (!obj(pg) || !str(pg.id, 64) || !str(pg.name, 60)) return 'a page is not valid';
    if (pageIds.has(pg.id)) return `page id "${pg.id}" is used twice`;
    pageIds.add(pg.id);
    if (!Array.isArray(pg.keys) || pg.keys.length > LIMITS.keysPerPage) return `page "${pg.name}" has too many keys`;
    for (const k of pg.keys as unknown[]) {
      if (!obj(k) || !str(k.id, 128) || !k.id || k.id.startsWith('obs-scene:')) return 'a key id is not valid';
      if (keyIds.has(k.id)) return `key id "${k.id}" is used twice`;
      keyIds.add(k.id);
      const where = `key "${(obj(k.style) && k.style.label) || k.id}"`;
      if (!KINDS.has(String(k.kind))) return `${where}: unknown key type`;
      const se = checkStyle(k.style, false) ?? (k.activeStyle !== undefined ? checkStyle(k.activeStyle, true) : null);
      if (se) return `${where}: ${se}`;
      if (k.span !== undefined && (!obj(k.span) || !int(k.span.w, 1, LIMITS.gridMax) || !int(k.span.h, 1, LIMITS.gridMax))) return `${where}: size is not valid`;
      if (k.indicator !== undefined && (!obj(k.indicator) || !INDICATORS.has(String(k.indicator.kind)))) return `${where}: unknown state to show`;
      if (k.kind === 'folder') {
        if (!str(k.folderPageId, 64)) return `${where}: folder page is missing`;
      } else {
        for (const a of [k.action, k.offAction]) {
          if (a === undefined) continue;
          const e = validateAction(a);
          if (e) return `${where}: ${e}`;
        }
      }
    }
  }
  if (!str(v.homePageId) || !pageIds.has(v.homePageId)) return 'home page is missing';
  for (const pg of v.pages as O[]) {
    for (const k of pg.keys as O[]) {
      if (k.kind === 'folder' && !pageIds.has(String(k.folderPageId))) return `folder "${(k.style as O).label}" points to a missing page`;
    }
  }
  return null;
}
