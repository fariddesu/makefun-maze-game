// Local offline static server for Solstice Vault playtesting and screenshot capture.
// Run: node serve.ts [--port 8080]

import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const GAME_ROOT = resolve(fileURLToPath(new URL('./game', import.meta.url)));

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
};

function parsePort(argv: string[]): number {
  const flagIdx = argv.indexOf('--port');
  if (flagIdx === -1) return 8080;
  const candidate = Number(argv[flagIdx + 1]);
  return Number.isInteger(candidate) && candidate > 0 && candidate < 65536 ? candidate : 8080;
}

const port = parsePort(process.argv.slice(2));

const server = createServer((req, res) => {
  const parsed = new URL(req.url ?? '/', 'http://127.0.0.1');
  let relPath: string;
  try {
    relPath = decodeURIComponent(parsed.pathname);
  } catch {
    res.writeHead(400).end('Malformed path');
    return;
  }
  if (relPath.endsWith('/')) relPath += 'index.html';

  const absPath = resolve(join(GAME_ROOT, normalize(relPath)));
  if (absPath !== GAME_ROOT && !absPath.startsWith(GAME_ROOT + sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  let fileSize = 0;
  try {
    const info = statSync(absPath);
    if (!info.isFile()) {
      res.writeHead(404).end('Not found');
      return;
    }
    fileSize = info.size;
  } catch {
    res.writeHead(404).end('Not found');
    return;
  }

  const mime = CONTENT_TYPES[extname(absPath).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, {
    'content-type': mime,
    'content-length': fileSize,
    'cache-control': 'no-store',
  });
  createReadStream(absPath).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Solstice Vault serving game/ at http://127.0.0.1:${port}`);
});
