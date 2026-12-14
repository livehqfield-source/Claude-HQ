#!/usr/bin/env node
/** Export one shot of a three.js set as a .glb plus camera JSON, for rendering in Jolteon.
 *  node horror/export_glb.mjs out-prefix '<shot json>' [u=0.5]  -> out-prefix.glb, out-prefix.json */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import * as esbuild from 'esbuild';
const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.dirname(here);
const { chromium } = createRequire(import.meta.url)('playwright');
const [out, shotJson, uArg] = process.argv.slice(2); const u = Number(uArg ?? 0.5);
const dist = path.join(root, 'dist-horror');
await esbuild.build({ entryPoints: [path.join(here, 'scene.ts')], bundle: true, format: 'iife', outfile: path.join(dist, 'horror.js'), logLevel: 'error' });
const plan = { part: 0, total: 4, segs: [{ t0: 0, t1: 4, shot: JSON.parse(shotJson), words: [], hot: [] }], endcard: { t0: 1e9, text: '', sub: '' } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto('file://' + path.join(dist, 'index.html')); await page.evaluate((p) => window.__setup(p), plan);
const r = await page.evaluate((t) => window.__export(t), u * 4);
await browser.close();
fs.writeFileSync(out + '.glb', Buffer.from(r.glb, 'base64')); delete r.glb;
fs.writeFileSync(out + '.json', JSON.stringify(r, null, 1)); console.log(out + '.glb', fs.statSync(out + '.glb').size, 'bytes', JSON.stringify(r.cam));
