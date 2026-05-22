// Generates PNG icons (192/512/512-maskable) from a single SVG.
// Run: npm run icons:generate
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..');
const srcSvg = resolve(repoRoot, 'public', 'favicon.svg');
const outDir = resolve(repoRoot, 'public', 'icons');

if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
const svg = readFileSync(srcSvg);

const targets = [
  { size: 192, file: 'icon-192.png' },
  { size: 512, file: 'icon-512.png' },
  { size: 512, file: 'icon-512-maskable.png', padding: 0.15 }
];

for (const t of targets) {
  const out = resolve(outDir, t.file);
  if (t.padding) {
    const inner = Math.round(t.size * (1 - t.padding * 2));
    const offset = Math.round((t.size - inner) / 2);
    await sharp({
      create: { width: t.size, height: t.size, channels: 4, background: '#0078D4' }
    })
      .composite([{ input: await sharp(svg).resize(inner, inner).png().toBuffer(), top: offset, left: offset }])
      .png()
      .toFile(out);
  } else {
    await sharp(svg).resize(t.size, t.size).png().toFile(out);
  }
  // eslint-disable-next-line no-console
  console.log('wrote', out);
}
