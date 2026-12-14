// Builds a single self-contained HTML preview of the app (web build + demo data) inside a phone frame.
// Usage: node scripts/build-preview.mjs  → preview/index.html
// Steps: expo export (web, demo data on) → inline every script → inline assets as data: URIs.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const dist = path.join(root, 'dist');
if (!process.argv.includes('--no-export')) {
  execSync('npx expo export -p web --clear', { stdio: 'inherit', env: { ...process.env, EXPO_PUBLIC_DEMO: '1' } });
}

let html = readFileSync(path.join(dist, 'index.html'), 'utf8');
const mime = { '.ttf': 'font/ttf', '.otf': 'font/otf', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };

function inlineAssets(js) {
  return js.replace(/(["'])(\/assets\/[^"']+?)(\?[^"']*)?\1/g, (m, q, p) => {
    const file = path.join(dist, decodeURIComponent(p));
    if (!existsSync(file)) return m;
    const ext = path.extname(file).toLowerCase();
    const data = readFileSync(file).toString('base64');
    return `${q}data:${mime[ext] ?? 'application/octet-stream'};base64,${data}${q}`;
  });
}

// Inline <script src="/_expo/...">
html = html.replace(/<script src="([^"]+)"[^>]*><\/script>/g, (_m, src) => {
  const js = inlineAssets(readFileSync(path.join(dist, src), 'utf8')).replace(/<\/script/gi, '<\\/script');
  return `<script>${js}</script>`;
});
html = html.replace(/<link rel="icon"[^>]*>/g, '');

// The router reads location.pathname; the preview lives at an arbitrary path, so start at "/".
const boot = `<script>try{history.replaceState(null,'','/'+location.search)}catch(e){}</script>`;
const frame = `<style>
  html,body{background:#E9ECE7;}
  @media (min-width:520px){
    body{display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
    #root{width:390px!important;height:min(844px,calc(100vh - 40px))!important;flex:none!important;border-radius:44px;overflow:hidden;
      box-shadow:0 0 0 10px #15191C,0 30px 80px rgba(21,25,28,.35);position:relative;background:#fff}
  }
</style>`;
html = html.replace('<head>', `<head>${boot}`).replace('</head>', `${frame}</head>`);
html = html.replace(/<title>[^<]*<\/title>/, '<title>معاينة يادوب الحية</title><meta name="claude:search" content="Live interactive preview of the Yadoub expense-tracking mobile app in Arabic, running in a phone frame with sample data. You can tap between tabs, answer the needs-an-answer cards and send a sample bank message to see it logged automatically. A clickable app prototype or simulator.">');

mkdirSync(path.join(root, 'preview'), { recursive: true });
writeFileSync(path.join(root, 'preview', 'index.html'), html);
console.log(`preview/index.html ${(html.length / 1024 / 1024).toFixed(1)} MB`);
