#!/usr/bin/env node
/** Quick look at single shots without narration: node horror/preview.mjs out.jpg '<shot json>' ['<shot json>' ...]
 *  Renders each shot at its middle (u=0.5) at half size and tiles them side by side. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process';
import * as esbuild from 'esbuild';
const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.dirname(here);
const { chromium } = createRequire(import.meta.url)('playwright');
const [out, ...shots] = process.argv.slice(2);
const dist = path.join(root, 'dist-horror');
await esbuild.build({ entryPoints: [path.join(here, 'scene.ts')], bundle: true, format: 'iife', outfile: path.join(dist, 'horror.js'), logLevel: 'error' });
const segs = shots.map((s, i) => ({ t0: i * 4, t1: i * 4 + 4, shot: JSON.parse(s), words: [], hot: [] }));
const plan = { part: 0, total: segs.length * 4, segs, endcard: { t0: 1e9, text: '', sub: '' } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto('file://' + path.join(dist, 'index.html')); await page.evaluate((p) => window.__setup(p), plan);
const tmp = []; 
for (let i = 0; i < segs.length; i++) {
  const url = await page.evaluate((t) => window.__frame(t, { noText: true, scale: 0.5 }), i * 4 + 2);
  const f = `${out}.${i}.jpg`; fs.writeFileSync(f, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')); tmp.push(f);
}
await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...tmp.flatMap((f) => ['-i', f]), '-filter_complex', tmp.length > 1 ? `hstack=inputs=${tmp.length}` : 'null', out]);
tmp.forEach((f) => fs.rmSync(f));
