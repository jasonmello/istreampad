// Grid placement. Idea adapted from PadNook's webapp/src/lib/layout.ts (MIT).
// Keys flow in order into the first free cells, so one key list works in portrait and landscape.
import type { GridSize, KeyDef } from './config';

export interface Placement {
  key: KeyDef;
  r: number;
  c: number;
  w: number;
  h: number;
}

export function placeKeys(keys: KeyDef[], grid: GridSize): { placed: Placement[]; hidden: KeyDef[] } {
  const { rows, cols } = grid;
  const occ = new Uint8Array(rows * cols);
  const fits = (r: number, c: number, w: number, h: number) => {
    if (r + h > rows || c + w > cols) return false;
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (occ[y * cols + x]) return false;
    return true;
  };
  const placed: Placement[] = [];
  const hidden: KeyDef[] = [];
  for (const key of keys) {
    const w = Math.max(1, Math.min(cols, key.span?.w ?? 1));
    const h = Math.max(1, Math.min(rows, key.span?.h ?? 1));
    let done = false;
    for (let i = 0; i < rows * cols && !done; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      if (!fits(r, c, w, h)) continue;
      for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) occ[y * cols + x] = 1;
      placed.push({ key, r, c, w, h });
      done = true;
    }
    if (!done) hidden.push(key);
  }
  return { placed, hidden };
}

/** Square cell size that fits the grid into the available area. */
export function cellSize(grid: GridSize, gap: number, availW: number, availH: number): number {
  const w = (availW - gap * (grid.cols - 1)) / grid.cols;
  const h = (availH - gap * (grid.rows - 1)) / grid.rows;
  return Math.max(40, Math.floor(Math.min(w, h)));
}
