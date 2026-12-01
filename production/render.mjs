#!/usr/bin/env node
/**
 * Render a cinematic quiz Short from a spec JSON — free: three.js in headless Chromium,
 * frames piped into FFmpeg, synthesized soundtrack from audio.py.
 *
 *   node render.mjs --spec specs/test.json --out out/test.mp4 [--fps 30] [--stills out/stills] [--from 0 --to 5]
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { createRequire } from 'node:module';
import { buildTimeline, narrationPlan, INTRO, REVEAL, ROUND, CARD_IN } from './shorts/timeline.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]?.startsWith('--') ? true : arr[i + 1] ?? true]] : a), []));
const specPath = args.spec || path.join(here, 'specs/test.json');
const outPath = path.resolve(args.out || path.join(here, 'out/short.mp4'));
const fps = Number(args.fps || 30);
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const tl = buildTimeline(spec);
const t0 = Number(args.from || 0), t1 = Math.min(tl.total, Number(args.to || tl.total));
fs.mkdirSync(path.dirname(outPath), { recursive: true });

// 1) bundle the scene into a self-contained page with local fonts
const dist = path.join(here, 'dist');
fs.mkdirSync(dist, { recursive: true });
await esbuild.build({ entryPoints: [path.join(here, 'shorts/quizScene.ts')], bundle: true, format: 'iife', outfile: path.join(dist, 'quiz.js'), logLevel: 'error' });
const fonts = {
  Anton: 'node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2',
  Oswald500: 'node_modules/@fontsource/oswald/files/oswald-latin-500-normal.woff2',
  Oswald700: 'node_modules/@fontsource/oswald/files/oswald-latin-700-normal.woff2',
};
for (const [k, f] of Object.entries(fonts)) fs.copyFileSync(path.join(here, f), path.join(dist, `${k}.woff2`));
fs.writeFileSync(path.join(dist, 'index.html'), `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Anton;src:url(Anton.woff2)}
@font-face{font-family:Oswald;font-weight:500;src:url(Oswald500.woff2)}
@font-face{font-family:Oswald;font-weight:700;src:url(Oswald700.woff2)}
body{margin:0;background:#000}</style><script src="quiz.js"></script>`);

// 2) headless Chromium (software WebGL works anywhere; a GPU just makes it faster)
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto('file://' + path.join(dist, 'index.html'));
await page.evaluate((s) => window.__setup(s), spec);

// 3) frames -> FFmpeg
const silent = outPath.replace(/\.mp4$/, '.video.mp4');
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', silent], { stdio: ['pipe', 'inherit', 'inherit'] });
const frames = Math.round((t1 - t0) * fps);
const started = Date.now();
for (let f = 0; f < frames; f++) {
  const t = t0 + f / fps;
  const url = await page.evaluate((tt) => window.__frame(tt), t);
  const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (f % 30 === 0) {
    const el = (Date.now() - started) / 1000;
    console.log(`frame ${f}/${frames}  ${(el / (f + 1)).toFixed(2)}s/frame  eta ${Math.round((el / (f + 1)) * (frames - f))}s`);
  }
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));

// 4) stills: clean 4K plates (no text) — sellable stock — plus a thumbnail-style frame
if (args.stills) {
  const dir = path.resolve(args.stills); fs.mkdirSync(dir, { recursive: true });
  const shots = [['stadium-intro', 1.2, true], ['stadium-round', INTRO + CARD_IN + 2, true], ['ball-reveal', INTRO + REVEAL + 0.5, true], ['thumbnail', INTRO + REVEAL + 1.0, false]];
  for (const [name, t, noText] of shots) {
    const url = await page.evaluate(([tt, nt]) => window.__frame(tt, { noText: nt, scale: 2, png: true }), [t, noText]);
    fs.writeFileSync(path.join(dir, `${name}.png`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  }
  const small = await page.evaluate((tt) => window.__frame(tt, { scale: 0.1 }), INTRO + REVEAL + 1.0);
  fs.writeFileSync(path.join(dir, 'preview.txt'), small);
  console.log('stills ->', dir);
}
await browser.close();

// 5) soundtrack + mux
let voice = [];
if (spec.narrator !== false) {
  const planPath = outPath.replace(/\.mp4$/, '.narration.json');
  fs.writeFileSync(planPath, JSON.stringify(narrationPlan(spec)));
  const vdir = outPath.replace(/\.mp4$/, '-voice');
  const res = await new Promise((resolve, reject) => {
    const p = spawn('python3', [path.join(here, 'narrate.py'), planPath, vdir, '--voice', spec.voice || 'am_fenrir'], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = ''; p.stdout.on('data', (d) => (out += d));
    p.on('close', (c) => (c ? reject(new Error('narration failed')) : resolve(out)));
  });
  voice = JSON.parse(res.trim().split('\n').pop());
  for (const v of voice) console.log(`voice ${v.t.toFixed(2)}s (${v.dur}s @${v.speed}x): ${v.text}`);
}
const eventsPath = outPath.replace(/\.mp4$/, '.events.json');
fs.writeFileSync(eventsPath, JSON.stringify({ ...tl, voice: voice.map((v) => ({ ...v, t: v.t - t0 })), from: t0, to: t1 }));
const wav = outPath.replace(/\.mp4$/, '.wav');
await new Promise((res, rej) => spawn('python3', [path.join(here, 'audio.py'), eventsPath, wav], { stdio: 'inherit' }).on('close', (c) => (c ? rej(new Error('audio failed')) : res())));
await new Promise((res) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', outPath], { stdio: 'inherit' }).on('close', res));
fs.rmSync(silent, { force: true });
console.log(`done -> ${outPath} (${(t1 - t0).toFixed(1)}s, ${frames} frames in ${Math.round((Date.now() - started) / 1000)}s)`);
