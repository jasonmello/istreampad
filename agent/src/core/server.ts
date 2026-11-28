// HTTP server for the webapp + WebSocket endpoint at /ws. LAN clients only.
import { createReadStream, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { WebSocketServer } from 'ws';
import { MAX_PROFILE_MESSAGE } from '@istreampad/shared';
import type { Hub } from './hub';
import { isLocalAddress, isLoopback } from './lan';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function staticFile(root: string, urlPath: string): string | null {
  let p: string;
  try {
    p = decodeURIComponent(urlPath.split('?')[0] ?? '/');
  } catch {
    return null;
  }
  const full = resolve(root, normalize('.' + (p.endsWith('/') ? p + 'index.html' : p)));
  if (full !== resolve(root) && !full.startsWith(resolve(root) + sep)) return null;
  try {
    return statSync(full).isFile() ? full : null;
  } catch {
    return null;
  }
}

/** The browser's Origin must be this same server (blocks other websites from opening the socket). */
function sameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true; // non-browser clients
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

export interface RunningServer {
  port: number;
  close(): Promise<void>;
}

export async function startServer(opts: { port: number; webRoot: string; hub: Hub; tries?: number }): Promise<RunningServer> {
  const { webRoot, hub } = opts;
  const server: Server = createServer((req, res) => {
    if (!isLocalAddress(req.socket.remoteAddress)) {
      res.writeHead(403).end();
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end();
      return;
    }
    const url = req.url ?? '/';
    // Unknown paths fall back to the app shell (client-side routing).
    const file = staticFile(webRoot, url) ?? (extname(url.split('?')[0] ?? '') ? null : join(webRoot, 'index.html'));
    if (!file) {
      res.writeHead(404).end();
      return;
    }
    const isShell = file.endsWith('index.html') || file.endsWith('.webmanifest');
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': isShell ? 'no-store' : 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res);
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PROFILE_MESSAGE });
  server.on('upgrade', (req, socket, head) => {
    const remote = req.socket.remoteAddress;
    if (!isLocalAddress(remote) || !sameOrigin(req) || (req.url ?? '').split('?')[0] !== '/ws') {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      hub.attach(
        {
          send: (d) => ws.send(d),
          close: () => ws.close(),
          onMessage: (fn) => ws.on('message', (data, isBinary) => !isBinary && fn(data.toString())),
          onClose: (fn) => ws.on('close', fn),
        },
        isLoopback(remote ?? ''),
      );
    });
  });

  // Try the configured port, then the next ones.
  const tries = opts.tries ?? 20;
  let port = opts.port;
  for (let i = 0; ; i++) {
    try {
      await new Promise<void>((ok, fail) => {
        server.once('error', fail);
        server.listen(port, '0.0.0.0', () => {
          server.off('error', fail);
          ok();
        });
      });
      break;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EADDRINUSE' || i >= tries - 1) throw err;
      port++;
    }
  }

  const addr = server.address();
  return {
    port: addr && typeof addr === 'object' ? addr.port : port,
    close: () =>
      new Promise((ok) => {
        hub.closeAll();
        wss.close();
        server.close(() => ok());
        server.closeAllConnections();
      }),
  };
}
