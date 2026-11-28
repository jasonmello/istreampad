/** Parses `#desktop=SECRET` and `#pair=123456`. */
export function parseHash(hash: string): { desktop?: string; pair?: string } {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const desktop = p.get('desktop') ?? undefined;
  const pair = p.get('pair') ?? undefined;
  return {
    desktop: desktop && /^[\w-]{16,128}$/.test(desktop) ? desktop : undefined,
    pair: pair && /^\d{6}$/.test(pair) ? pair : undefined,
  };
}
