#!/usr/bin/env node
/**
 * Render one Story 3D episode (vertical 1080x1920 Short) from a script JSON — all free:
 * Kokoro narration first (so the picture is timed to the voice), then three.js in headless Chromium
 * piped frame by frame into FFmpeg, then an original synthesized score + sound effects.
 *
 *   node story3d/render.mjs --ep story3d/episodes/ep01.json [--out out/storymebro/ep01] [--fps 30]
 *        [--from 0 --to 5] [--stills-only] [--scale 1] [--voice am_puck]
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as esbuild from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const prod = path.dirname(here);
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]?.startsWith('--') ? true : arr[i + 1] ?? true]] : a), []));
const series = path.join(path.dirname(path.resolve(args.ep)), 'series.json');
const spec = { ...(fs.existsSync(series) ? JSON.parse(fs.readFileSync(series, 'utf8')) : {}), ...JSON.parse(fs.readFileSync(args.ep, 'utf8')) };
const epCast = path.join(path.dirname(path.resolve(args.ep)), 'cast.json');
const cast = JSON.parse(fs.readFileSync(fs.existsSync(epCast) ? epCast : path.join(here, 'cast.json'), 'utf8'));
const tag = `ep${String(spec.ep).padStart(2, '0')}`;
const outDir = path.resolve(args.out || path.join(prod, 'out', spec.slug || 'storymebro', tag));
fs.mkdirSync(outDir, { recursive: true });
const fps = Number(args.fps || 30);
const voiceName = args.voice || spec.voice || 'am_puck';
const run = (cmd, a, opts = {}) => new Promise((res, rej) => { const p = spawn(cmd, a, { stdio: ['ignore', 'pipe', 'inherit'], ...opts }); let o = ''; p.stdout.on('data', (d) => (o += d)); p.on('close', (c) => (c ? rej(new Error(`${cmd} failed (${c})`)) : res(o))); });

// 1) narration (cached by text)
const sayText = (s) => s.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
const voiceOf = (b) => (b.by && spec.voices?.[b.by]?.voice) || voiceName;
const speedOf = (b) => (b.by && spec.voices?.[b.by]?.speed) || spec.speed || 1.06;
const plan = spec.beats.map((b) => ({ t: 0, max: 99, speed: speedOf(b), text: sayText(b.say), voice: voiceOf(b) }));
const cacheFile = path.join(outDir, 'voice.json');
let voice = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : null;
const sig = JSON.stringify(plan.map((l) => [l.text, l.voice, l.speed]));
if (!voice || voice.sig !== sig) {
  const lines = new Array(plan.length);
  for (const v of [...new Set(plan.map((l) => l.voice))]) {
    const idx = plan.map((l, i) => (l.voice === v ? i : -1)).filter((i) => i >= 0);
    const pf = path.join(outDir, `plan-${v}.json`); fs.writeFileSync(pf, JSON.stringify(idx.map((i) => plan[i])));
    const res = await run('python3', [path.join(prod, 'narrate.py'), pf, path.join(outDir, 'voice-' + v), '--voice', v]);
    JSON.parse(res.trim().split('\n').pop()).forEach((r, k) => (lines[idx[k]] = r));
  }
  voice = { sig, lines };
  fs.writeFileSync(cacheFile, JSON.stringify(voice, null, 1));
}

// 2) timeline: every beat lasts as long as its line + whatever its panel / actions need
const PANEL_MIN = { levelup: 3.0, drain: 2.6, ability: 2.4, stats: 2.3, quest: 2.3, end: 3.4, title: 0, goal: 2.6, tactics: 3.6 };
let t = 0;
const beats = spec.beats.map((b, i) => {
  const v = voice.lines[i];
  const lead = i === 0 ? 0.05 : 0.12;
  let need = lead + v.dur + 0.28;
  if (b.panel) {
    const p = b.panel; let m = PANEL_MIN[p.type] ?? 0;
    if (p.type === 'scan') m = p.note ? 2.1 : 1.6;
    if (p.type === 'list') m = 0.4 + p.items.length * 0.28 + 1.0;
    if (p.type === 'card') m = 1.4 + (p.lines || []).length * 0.3;
    need = Math.max(need, (p.at || 0) + m);
  }
  const sl = b.slow || 1;
  for (const a of b.acts || []) need = Math.max(need, a[2] / sl + 0.7);
  for (const k of b.ball || []) need = Math.max(need, k[0] / sl + 0.2);
  for (const f of b.fx || []) need = Math.max(need, f[1] / sl + (f[0] === 'pop' ? 1.0 : 0.35));
  for (const s of b.sfx || []) need = Math.max(need, s[1] + 0.3);
  const dur = Math.max(b.dur || 0, need, 1.1);
  const out = { ...b, start: t, dur, voice: { t: t + lead, dur: v.dur, file: v.file } };
  t += dur;
  return out;
});
const total = t;
console.log(`${tag}: ${beats.length} beats, ${total.toFixed(1)}s`);
const t0 = Number(args.from || 0), t1 = Math.min(total, Number(args.to || total));

// 3) bundle the scene
const dist = path.join(prod, 'dist/story3d'); fs.mkdirSync(dist, { recursive: true });
await esbuild.build({ entryPoints: [path.join(here, 'src/scene.ts')], bundle: true, format: 'iife', outfile: path.join(dist, 'scene.js'), logLevel: 'error' });
const fonts = { Anton: 'node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2', Oswald600: 'node_modules/@fontsource/oswald/files/oswald-latin-600-normal.woff2', Oswald700: 'node_modules/@fontsource/oswald/files/oswald-latin-700-normal.woff2' };
for (const [k, f] of Object.entries(fonts)) fs.copyFileSync(path.join(prod, f), path.join(dist, `${k}.woff2`));
fs.writeFileSync(path.join(dist, 'index.html'), `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Anton;src:url(Anton.woff2)}
@font-face{font-family:Oswald;font-weight:600;src:url(Oswald600.woff2)}
@font-face{font-family:Oswald;font-weight:700;src:url(Oswald700.woff2)}
body{margin:0;background:#000}</style><div style="font-family:Anton">.</div><div style="font-family:Oswald;font-weight:600">.</div><script src="scene.js"></script>`);

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
page.on('pageerror', (e) => console.error('page error:', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
await page.goto('file://' + path.join(dist, 'index.html'));
await page.evaluate((s) => window.__setup(s), { spec, cast, beats, total, scale: Number(args.scale || 1) });
const grab = async (tt, o = {}) => { const url = await page.evaluate(([x, oo]) => window.__frame(x, oo), [tt, o]); return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'); };

// 4) stills: preview for the HQ queue + a full-size thumbnail frame + contact sheet frames
const thumbT = Math.min(beats[0].dur - 0.2, 1.4);
fs.writeFileSync(path.join(outDir, 'thumbnail.png'), await grab(thumbT, { png: true }));
const small = await page.evaluate((x) => window.__frame(x, { scale: 0.25 }), thumbT);
fs.writeFileSync(path.join(outDir, 'preview.txt'), small);
if (args['stills-only'] || args.stills) {
  const sd = path.join(outDir, 'stills'); fs.mkdirSync(sd, { recursive: true });
  for (const [i, b] of beats.entries()) fs.writeFileSync(path.join(sd, `b${String(i).padStart(2, '0')}.jpg`), await grab(b.start + Math.min(b.dur * 0.6, (b.panel?.at || 0) + 1.2), { scale: 0.5 }));
  console.log('stills ->', sd);
  if (args['stills-only']) { await browser.close(); process.exit(0); }
}

// 5) frames -> FFmpeg, in resumable 8-second segments (a restart only loses the segment in progress)
const silent = path.join(outDir, `${tag}.video.mp4`);
const segDir = path.join(outDir, 'segs'); fs.mkdirSync(segDir, { recursive: true });
const frames = Math.round((t1 - t0) * fps);
const SEG = 240; const nseg = Math.ceil(frames / SEG);
const sigFile = path.join(segDir, 'sig.txt'); const segSig = JSON.stringify([total, fps, t0, t1, fs.statSync(path.join(dist, 'scene.js')).size, JSON.stringify(spec.beats).length]);
if (!fs.existsSync(sigFile) || fs.readFileSync(sigFile, 'utf8') !== segSig) { for (const f of fs.readdirSync(segDir)) fs.rmSync(path.join(segDir, f)); fs.writeFileSync(sigFile, segSig); }
const started = Date.now(); let done = 0;
for (let sgi = 0; sgi < nseg; sgi++) {
  const segFile = path.join(segDir, `seg${String(sgi).padStart(3, '0')}.mp4`);
  if (fs.existsSync(segFile + '.ok')) continue;
  const f0 = sgi * SEG, f1 = Math.min(frames, f0 + SEG);
  // warm-up: the last frame of the previous shot, so camera glides / dissolves / pose carry-over match an unbroken render
  const ts = t0 + f0 / fps; const bi = beats.findIndex((b, i) => ts >= b.start && (i === beats.length - 1 || ts < beats[i + 1].start));
  if (bi > 0) await grab(Math.max(0, beats[bi].start - 1 / fps));
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', segFile], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = f0; f < f1; f++) {
    const buf = await grab(t0 + f / fps);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  fs.writeFileSync(segFile + '.ok', ''); done += f1 - f0;
  const el = (Date.now() - started) / 1000; console.log(`segment ${sgi + 1}/${nseg} (frame ${f1}/${frames})  eta ${Math.round(el / done * (frames - f1))}s`);
}
await browser.close();
const list = path.join(segDir, 'list.txt'); fs.writeFileSync(list, Array.from({ length: nseg }, (_, i) => `file 'seg${String(i).padStart(3, '0')}.mp4'`).join('\n'));
await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', silent]);

// 6) soundtrack + mux
let curSet = 'street';
const events = { total, from: t0, to: t1, flow: !!spec.flow, music: spec.music || 'pop', beats: beats.map((b) => ({ start: b.start, dur: b.dur, set: b.set, rset: (curSet = b.set || curSet), slow: b.slow || 1, roar: b.roar, cam: b.cam, panel: b.panel ? { type: b.panel.type, at: b.panel.at || 0, red: !!b.panel.red, home: b.panel.home !== false } : null, sfx: b.sfx || [], fx: (b.fx || []).map((f) => [f[0], f[1]]), acts: b.acts || [] })), voice: beats.map((b) => ({ t: b.voice.t, file: b.voice.file })) };
fs.writeFileSync(path.join(outDir, 'events.json'), JSON.stringify(events));
const wav = path.join(outDir, `${tag}.wav`);
await run('python3', [path.join(here, 'score.py'), path.join(outDir, 'events.json'), wav]);
const final = path.join(outDir, `${tag}.mp4`);
await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', final]);
fs.rmSync(silent, { force: true }); fs.rmSync(segDir, { recursive: true, force: true });
fs.writeFileSync(path.join(outDir, 'timeline.json'), JSON.stringify({ total, beats: beats.map((b) => ({ start: +b.start.toFixed(2), dur: +b.dur.toFixed(2), say: b.say })) }, null, 1));
console.log(`done -> ${final} (${(t1 - t0).toFixed(1)}s, ${frames} frames in ${Math.round((Date.now() - started) / 1000)}s)`);
