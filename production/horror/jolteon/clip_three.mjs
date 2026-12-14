#!/usr/bin/env node
/** Render one shot as numbered frames with the current three.js renderer (no captions), for comparisons.
 *  node horror/jolteon/clip_three.mjs outdir '<shot json>' [seconds=4] [fps=24] */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import * as esbuild from 'esbuild';
const here = path.dirname(path.dirname(fileURLToPath(import.meta.url))); const root = path.dirname(here);
const { chromium } = createRequire(import.meta.url)('playwright');
const [outdir, shotJson, secs = '4', fpsArg = '24'] = process.argv.slice(2); const T = Number(secs), fps = Number(fpsArg);
fs.mkdirSync(outdir, { recursive: true });
const dist = path.join(root, 'dist-horror');
await esbuild.build({ entryPoints: [path.join(here, 'scene.ts')], bundle: true, format: 'iife', outfile: path.join(dist, 'horror.js'), logLevel: 'error' });
const plan = { part: 0, total: T, segs: [{ t0: 0, t1: T, shot: JSON.parse(shotJson), words: [], hot: [] }], endcard: { t0: 1e9, text: '', sub: '' } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto('file://' + path.join(dist, 'index.html')); await page.evaluate((p) => window.__setup(p), plan);
const t0 = Date.now(); const n = Math.round(T * fps);
for (let i = 0; i < n; i++) {
  const url = await page.evaluate((t) => window.__frame(t, { noText: true, scale: 2 / 3 }), i / fps);
  fs.writeFileSync(path.join(outdir, `f${String(i).padStart(3, '0')}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
}
await browser.close(); console.log(`${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
