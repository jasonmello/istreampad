// Prepares release/stage: the built app plus only the runtime modules it loads
// from node_modules (nut-js for hotkeys). electron-builder packages this folder.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const agent = join(dirname(fileURLToPath(import.meta.url)), '..');
const stage = join(agent, '../release/stage');
const pkg = JSON.parse(readFileSync(join(agent, 'package.json'), 'utf8'));

if (!existsSync(join(agent, 'dist/electron/main.cjs'))) {
  console.error('agent/dist is missing. Run `npm run build` first.');
  process.exit(1);
}

rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
cpSync(join(agent, 'dist'), stage, { recursive: true, filter: (src) => !src.endsWith('.map') });

writeFileSync(
  join(stage, 'package.json'),
  JSON.stringify(
    {
      name: 'istreampad',
      productName: pkg.productName,
      version: pkg.version,
      description: 'Turn a phone or tablet into a stream controller for OBS Studio.',
      author: 'Jason Mello',
      license: pkg.license,
      main: 'electron/main.cjs',
      dependencies: { '@nut-tree-fork/nut-js': pkg.optionalDependencies['@nut-tree-fork/nut-js'] },
    },
    null,
    2,
  ),
);

execSync('npm install --omit=dev --no-audit --no-fund --no-package-lock --ignore-scripts', { cwd: stage, stdio: 'inherit' });

// Keep only this platform's native keyboard module.
const nut = join(stage, 'node_modules/@nut-tree-fork');
const keep = `libnut-${process.platform}`;
for (const d of readdirSync(nut)) if (/^libnut-(darwin|linux|win32)$/.test(d) && d !== keep) rmSync(join(nut, d), { recursive: true, force: true });
if (process.platform !== 'darwin') rmSync(join(nut, 'node-mac-permissions'), { recursive: true, force: true });

console.log(`Staged ${pkg.productName} ${pkg.version} for ${process.platform} in release/stage`);
