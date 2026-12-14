// Serves the exported web build (dist/) with the COOP/COEP headers expo-sqlite needs.
// Usage: EXPO_PUBLIC_DEMO=1 npx expo export -p web && node scripts/serve-web.mjs [port]
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('dist');
const port = Number(process.argv[2] ?? 8090);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json', '.ico': 'image/x-icon' };

http
  .createServer(async (req, res) => {
    let p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    try {
      if ((await stat(p)).isDirectory()) p = path.join(p, 'index.html');
    } catch {
      p = path.join(root, 'index.html'); // SPA fallback
    }
    try {
      const body = await readFile(p);
      res.writeHead(200, {
        'Content-Type': types[path.extname(p)] ?? 'application/octet-stream',
        'Cross-Origin-Embedder-Policy': 'credentialless',
        'Cross-Origin-Opener-Policy': 'same-origin',
      });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  })
  .listen(port, () => console.log(`http://localhost:${port}`));
