// Headless dev agent: the same core as the desktop app, without Electron (no tray, no encryption).
// `npm run dev` from the repo root. Data goes to .istreampad-data/ in the repo.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startAgent, type SecretBox } from './core/agent';
import { nodePlatform } from './core/nodePlatform';
import { createObsClient } from './core/obs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../..');
const dataDir = process.env.ISTREAMPAD_DATA ?? join(repo, '.istreampad-data');
const webRoot = join(repo, 'webapp/dist');

if (!existsSync(join(webRoot, 'index.html'))) {
  console.error('webapp/dist is missing. Run `npm run build -w webapp` first.');
  process.exit(1);
}

// Plain-text secrets: fine for development only. The desktop app encrypts them.
const secretsPath = join(dataDir, 'secrets.dev.json');
const secrets: SecretBox = {
  get: (n) => {
    try {
      return (JSON.parse(readFileSync(secretsPath, 'utf8')) as Record<string, string>)[n];
    } catch {
      return undefined;
    }
  },
  set: (n, v) => {
    let all: Record<string, string> = {};
    try {
      all = JSON.parse(readFileSync(secretsPath, 'utf8')) as Record<string, string>;
    } catch {
      // new file
    }
    if (v === undefined) delete all[n];
    else all[n] = v;
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(secretsPath, JSON.stringify(all, null, 2), { mode: 0o600 });
  },
};

const agent = await startAgent({
  dataDir,
  webRoot,
  platform: nodePlatform(),
  secrets,
  makeObsClient: await createObsClient(),
  log: (m) => console.log(`[istreampad] ${m}`),
});

console.log(`[istreampad] Desktop page (pairing code, QR, OBS settings): ${agent.desktopUrl()}`);
console.log(`[istreampad] Pairing code: ${agent.pairing.current().code}`);

const quit = async () => {
  await agent.stop();
  process.exit(0);
};
process.on('SIGINT', quit);
process.on('SIGTERM', quit);
