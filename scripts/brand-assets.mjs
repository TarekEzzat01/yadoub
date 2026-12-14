// Generates every app icon / splash size from assets/brand/logo-y.svg.
// Usage: node scripts/brand-assets.mjs
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const dir = new URL('../assets/brand/', import.meta.url).pathname;
const svg = readFileSync(dir + 'logo-y.svg');
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

async function mark(size, scale) {
  return sharp(svg, { density: 600 }).resize(Math.round(size * scale), Math.round(size * scale)).png().toBuffer();
}
async function onCanvas(file, size, scale, bg = WHITE, tint) {
  let m = await mark(size, scale);
  if (tint) m = await sharp(m).tint(tint).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: bg } })
    .composite([{ input: m, gravity: 'center' }])
    .png()
    .toFile(dir + file);
  console.log('wrote', file);
}

await onCanvas('icon.png', 1024, 0.78); // iOS (no transparency)
await onCanvas('adaptive-foreground.png', 1024, 0.5, { r: 0, g: 0, b: 0, alpha: 0 }); // Android safe zone ≈ 66%
await onCanvas('adaptive-monochrome.png', 1024, 0.5, { r: 0, g: 0, b: 0, alpha: 0 }, { r: 0, g: 0, b: 0 });
await onCanvas('splash.png', 512, 0.9, { r: 0, g: 0, b: 0, alpha: 0 });
await onCanvas('favicon.png', 48, 0.9);
