import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * A JSON document on disk. Reads once, keeps it in memory, writes atomically
 * (temp file + rename) so a crash never leaves half a file.
 */
export class JsonFile<T> {
  private value: T;

  constructor(
    readonly path: string,
    fallback: () => T,
    isValid: (v: unknown) => v is T = (v): v is T => v !== null && typeof v === 'object',
  ) {
    this.value = this.read(fallback, isValid);
  }

  private read(fallback: () => T, isValid: (v: unknown) => v is T): T {
    let text: string;
    try {
      text = readFileSync(this.path, 'utf8');
    } catch {
      return fallback();
    }
    try {
      const v: unknown = JSON.parse(text);
      if (isValid(v)) return v;
    } catch {
      // fall through
    }
    // Keep the broken file for the user instead of silently losing it.
    try {
      renameSync(this.path, `${this.path}.broken-${Date.now()}`);
    } catch {
      // ignore
    }
    return fallback();
  }

  get(): T {
    return this.value;
  }

  set(v: T): void {
    this.value = v;
    mkdirSync(dirname(this.path), { recursive: true });
    const tmp = `${this.path}.tmp`;
    writeFileSync(tmp, JSON.stringify(v, null, 2));
    renameSync(tmp, this.path);
  }

  /** Reloads from disk; returns false (and keeps the old value) if the file is now invalid. */
  reload(isValid: (v: unknown) => v is T): boolean {
    try {
      const v: unknown = JSON.parse(readFileSync(this.path, 'utf8'));
      if (!isValid(v)) return false;
      this.value = v;
      return true;
    } catch {
      return false;
    }
  }
}
