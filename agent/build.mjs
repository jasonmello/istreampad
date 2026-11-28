// Builds the Electron main process and copies the webapp and static files into agent/dist.
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, 'dist');
const web = join(here, '../webapp/dist');

if (!existsSync(join(web, 'index.html'))) {
  console.error('webapp/dist is missing. Run `npm run build -w webapp` first.');
  process.exit(1);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'electron'), { recursive: true });

await build({
  entryPoints: [join(here, 'src/electron/main.ts')],
  outfile: join(dist, 'electron/main.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  sourcemap: true,
  // Native or optional modules stay in node_modules.
  external: ['electron', '@nut-tree-fork/nut-js', 'bufferutil', 'utf-8-validate'],
  logLevel: 'info',
});

cpSync(web, join(dist, 'web'), { recursive: true });
cpSync(join(here, 'assets'), dist, { recursive: true });

// Hidden page that plays soundboard files.
writeFileSync(
  join(dist, 'sound.html'),
  `<!doctype html><meta charset="utf-8"><script>
const playing = new Set();
function play(src, volume) {
  const a = new Audio(src);
  a.volume = volume;
  playing.add(a);
  a.onended = () => playing.delete(a);
  return a.play().then(() => true, (e) => String(e && e.message || e));
}
function stopAll() { for (const a of playing) a.pause(); playing.clear(); return true; }
</script>`,
);
