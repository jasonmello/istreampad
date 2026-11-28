// Fails if a doc cites a repo path or an npm script that no longer exists.
// Checks `backticked` paths in the agent map, DESIGN.md, README.md and docs/.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const docs = ['AGENTS.md', 'DESIGN.md', 'README.md', ...readdirSync(join(root, 'docs')).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`)].filter((f) =>
  existsSync(join(root, f)),
);

const pkg = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const scripts = {
  '': Object.keys(pkg('package.json').scripts ?? {}),
  webapp: Object.keys(pkg('webapp/package.json').scripts ?? {}),
  agent: Object.keys(pkg('agent/package.json').scripts ?? {}),
};
const TOP = new Set(['agent', 'webapp', 'shared', 'docs', 'scripts', '.github']);
// Build output and local data are not in the repo; docs may name them.
const GENERATED = /(^|\/)(dist|node_modules|\.istreampad-data)(\/|$)/;
const FILE_EXT = /\.(ts|tsx|mjs|js|json|md|css|html|yml|webmanifest|png)$/;

const problems = [];
for (const doc of docs) {
  const text = readFileSync(join(root, doc), 'utf8');
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    for (const [, span] of line.matchAll(/`([^`\n]+)`/g)) {
      const s = span.trim();
      // npm scripts
      const npm = /^npm (?:run )?([\w:-]+)(?: -w (\w+))?$/.exec(s);
      if (npm && !['install', 'ci', 'test', 'start'].includes(npm[1])) {
        const list = scripts[npm[2] ?? ''] ?? [];
        if (!list.includes(npm[1])) problems.push(`${doc}:${i + 1} script not found: ${s}`);
        continue;
      }
      // repo paths: start with a known top-level folder, or a root file name we ship
      const cmd = /^node (\S+)/.exec(s);
      const p = (cmd ? cmd[1] : s).replace(/[:#].*$/, '');
      if (/[\s*{}<>()]/.test(p) || /^https?:/.test(p)) continue;
      const first = p.split('/')[0];
      const looksLikeRepoPath = (p.includes('/') && TOP.has(first)) || (!p.includes('/') && FILE_EXT.test(p) && existsSync(join(root, p)));
      if (!looksLikeRepoPath || GENERATED.test(p)) continue;
      if (!existsSync(join(root, p))) problems.push(`${doc}:${i + 1} path not found: ${p}`);
    }
  });
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Docs OK (${docs.length} files).`);
