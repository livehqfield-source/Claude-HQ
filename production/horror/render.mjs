#!/usr/bin/env node
/**
 * Render one part of a Midnight Archives horror series (free: Kokoro narration, three.js in
 * headless Chromium, FFmpeg, synthesized score).
 *
 *   node horror/render.mjs --part horror/parts/part-11.json --out out/farmhouse-11.mp4 [--fps 30] [--stills dir]
 *        [--from 0 --to 5]  (render a slice for checking)   [--only-stills]  (no video, just stills)
 *
 * Steps: narrate every line (am_fenrir) → lay out the timeline from the real line lengths →
 * render frames → score.py builds drones/stingers/SFX and ducks under the voice → mux.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as esbuild from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]?.startsWith('--') ? true : arr[i + 1] ?? true]] : a), []));
const part = JSON.parse(fs.readFileSync(args.part, 'utf8'));
const outPath = path.resolve(args.out || path.join(root, `out/part-${part.part}.mp4`));
const fps = Number(args.fps || 30);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
const base = outPath.replace(/\.mp4$/, '');

const run = (cmd, a, opts = {}) => new Promise((resolve, reject) => {
  const p = spawn(cmd, a, { stdio: ['ignore', 'pipe', 'inherit'], ...opts }); let out = '';
  p.stdout?.on('data', (d) => (out += d)); p.on('close', (c) => (c ? reject(new Error(`${cmd} failed (${c})`)) : resolve(out)));
});

// 1) narration: one clip per line (+ the end-card line). Cached by text so re-renders are quick.
const lines = [...part.lines.map((l) => l.say), part.endsay];
const planPath = base + '.narration.json';
const vdir = base + '-voice';
const voiceCache = base + '.voice.json';
let voice;
const key = JSON.stringify([lines, part.voice || 'am_fenrir']);
if (fs.existsSync(voiceCache) && JSON.parse(fs.readFileSync(voiceCache, 'utf8')).key === key) voice = JSON.parse(fs.readFileSync(voiceCache, 'utf8')).voice;
else {
  fs.writeFileSync(planPath, JSON.stringify(lines.map((text) => ({ t: 0, max: 99, text }))));
  const res = await run('python3', [path.join(root, 'narrate.py'), planPath, vdir, '--voice', part.voice || 'am_fenrir']);
  voice = JSON.parse(res.trim().split('\n').pop());
  fs.writeFileSync(voiceCache, JSON.stringify({ key, voice }));
}

// 2) timeline from the real durations
const segs = []; const sfx = []; const voiceAt = []; const lineT = [];
let cur = 0.0;
part.lines.forEach((l, i) => {
  const v = voice[i]; const lead = i === 0 ? 0.05 : l.lead ?? 0.12;
  const vt = cur + lead; const t1 = vt + v.dur + (l.pause ?? 0.32);
  // word timings ∝ word length (+ a little for punctuation pauses)
  const ws = l.say.split(/\s+/).filter(Boolean); const wgt = ws.map((w) => w.replace(/[^\w']/g, '').length + 2 + (/[.,!?]$/.test(w) ? 3 : 0));
  const sum = wgt.reduce((a, b) => a + b, 0); let acc = vt;
  const words = ws.map((w, k) => { const d = (wgt[k] / sum) * v.dur; const o = { w, t0: acc, t1: acc + d }; acc += d; return o; });
  const at = (f) => cur + f * (t1 - cur); lineT.push([cur, t1]);
  // a line can cut to more shots: "cuts": [{"at": 0.4, "shot": {...}}]
  const bounds = [{ at: 0, shot: l.shot }, ...(l.cuts || [])].map((c, k, arr) => ({ shot: c.shot, a: at(c.at), b: k + 1 < arr.length ? at(arr[k + 1].at) : t1 }));
  for (const b of bounds) segs.push({ t0: b.a, t1: b.b, shot: b.shot, words: words.filter((w) => w.t0 >= b.a - 0.01 && w.t0 < b.b), hot: l.hot || [],
    flash: (l.flash || []).map(at).filter((x) => x >= b.a && x < b.b), shake: (l.shake || []).map(at).filter((x) => x >= b.a && x < b.b) });
  for (const e of l.sfx || []) sfx.push({ ...e, t: at(e.at ?? 0) });
  for (const f of l.flash || []) sfx.push({ type: 'flash', t: at(f) });
  voiceAt.push({ ...v, t: vt });
  cur = t1;
});
// end card + its spoken line
const ecT = cur + 0.15; const ev = voice[voice.length - 1];
voiceAt.push({ ...ev, t: ecT + 0.45 });
const total = Math.max(ecT + 0.45 + ev.dur + 1.6, ecT + 3.2);
segs.push({ t0: cur, t1: total + 1, shot: part.endShot || { set: 'black' }, words: [], hot: [] });
sfx.push({ type: part.final ? 'final' : 'endhit', t: ecT });
const plan = { part: part.part, series: part.series, badge: part.badge, recon: part.recon, total, segs, endcard: { t0: ecT, text: part.endcard, sub: part.endsub || 'Follow so you don\'t miss it' }, final: !!part.final, voiceEnd: ecT };
fs.writeFileSync(base + '.plan.json', JSON.stringify(plan, null, 1));
console.log(`part ${part.part}: ${total.toFixed(1)}s, ${segs.length - 1} shots`);
for (const s of segs) console.log(`  ${s.t0.toFixed(2)}-${s.t1.toFixed(2)} ${s.shot.set}/${s.shot.cam || ''} ${s.words.map((w) => w.w).join(' ')}`);
if (total > 60.5) console.warn(`WARNING: ${total.toFixed(1)}s is over 60 s`);

// 3) page
const dist = path.join(root, 'dist-horror'); fs.mkdirSync(dist, { recursive: true });
await esbuild.build({ entryPoints: [path.join(here, 'scene.ts')], bundle: true, format: 'iife', outfile: path.join(dist, 'horror.js'), logLevel: 'error' });
const fonts = { Anton: 'node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2', Oswald500: 'node_modules/@fontsource/oswald/files/oswald-latin-500-normal.woff2', Oswald700: 'node_modules/@fontsource/oswald/files/oswald-latin-700-normal.woff2' };
for (const [k, f] of Object.entries(fonts)) fs.copyFileSync(path.join(root, f), path.join(dist, `${k}.woff2`));
fs.writeFileSync(path.join(dist, 'index.html'), `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Anton;src:url(Anton.woff2)}
@font-face{font-family:Oswald;font-weight:500;src:url(Oswald500.woff2)}
@font-face{font-family:Oswald;font-weight:700;src:url(Oswald700.woff2)}
body{margin:0;background:#000}</style><script src="horror.js"></script>`);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
page.on('pageerror', (e) => console.error('page error:', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error('page:', m.text()); });
await page.goto('file://' + path.join(dist, 'index.html'));
await page.evaluate((p) => window.__setup(p), plan);

// 4) stills: a thumbnail-style frame, preview for the HQ, and one clean plate per shot
if (args.stills) {
  const dir = path.resolve(args.stills); fs.mkdirSync(dir, { recursive: true });
  const thumbT = part.thumb ? lineT[part.thumb[0]][0] + part.thumb[1] * (lineT[part.thumb[0]][1] - lineT[part.thumb[0]][0]) : 1.0;
  const shots = [['thumbnail', thumbT, false], ...segs.slice(0, -1).map((s, i) => [`shot-${String(i).padStart(2, '0')}`, (s.t0 + s.t1) / 2, !args['with-text']])];
  for (const [name, t, noText] of shots) {
    const url = await page.evaluate(([tt, nt]) => window.__frame(tt, { noText: nt, scale: name === 'thumbnail' ? 1 : 0.5 }), [t, noText]);
    fs.writeFileSync(path.join(dir, `${name}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  }
  const small = await page.evaluate((tt) => window.__frame(tt, { scale: 0.1 }), thumbT);
  fs.writeFileSync(path.join(dir, 'preview.txt'), small);
  console.log('stills ->', dir);
}
if (args['only-stills']) { await browser.close(); process.exit(0); }

// 5) frames → FFmpeg
const t0 = Number(args.from || 0), t1 = Math.min(total, Number(args.to || total));
const silent = base + '.video.mp4';
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', silent], { stdio: ['pipe', 'inherit', 'inherit'] });
const frames = Math.round((t1 - t0) * fps); const started = Date.now();
for (let f = 0; f < frames; f++) {
  const url = await page.evaluate((tt) => window.__frame(tt), t0 + f / fps);
  const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (f % 90 === 0) { const el = (Date.now() - started) / 1000; console.log(`frame ${f}/${frames}  ${(el / (f + 1)).toFixed(2)}s/frame  eta ${Math.round((el / (f + 1)) * (frames - f))}s`); }
}
ff.stdin.end(); await new Promise((r) => ff.on('close', r));
await browser.close();

// 6) score + mux
const eventsPath = base + '.events.json';
fs.writeFileSync(eventsPath, JSON.stringify({ total, from: t0, to: t1, sfx, voice: voiceAt, tension: part.tension || [0.3, 1.0], music: part.music, final: !!part.final }));
const wav = base + '.wav';
await run('python3', [path.join(here, 'score.py'), eventsPath, wav], { stdio: ['ignore', 'inherit', 'inherit'] });
await new Promise((res) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', outPath], { stdio: 'inherit' }).on('close', res));
fs.rmSync(silent, { force: true });
console.log(`done -> ${outPath} (${(t1 - t0).toFixed(1)}s, ${frames} frames in ${Math.round((Date.now() - started) / 1000)}s)`);
