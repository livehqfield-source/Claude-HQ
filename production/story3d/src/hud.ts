// 2D game-style overlay: stat tags, the Overlay cards (stats / scan / level up / ability / quest / drain),
// punchy captions, title badge, pops, end card and screen effects. Drawn on a 1080x1920 canvas.
import { clamp, easeBack, easeOut, lerp, rng } from './util';

export const W = 1080, H = 1920;
export const GOLD = '#ffcf3a', GOLD2 = '#ff9d00', CYAN = '#3ae8ff', RED = '#ff3b4a', GREEN = '#59ff8f';
type G = CanvasRenderingContext2D;
export type Stats = Record<string, number | string>;
const KEYS = ['STR', 'SPD', 'INT', 'NRV'];
const NAMES: Record<string, string> = { STR: 'STRENGTH', SPD: 'SPEED', INT: 'INTELLIGENCE', NRV: 'NERVE' };

function cutRect(g: G, x: number, y: number, w: number, h: number, c = 26) {
  g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x, y + h); g.lineTo(x, y + c); g.closePath();
}
function card(g: G, x: number, y: number, w: number, h: number, color: string, t: number) {
  g.save();
  cutRect(g, x, y, w, h);
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(26,16,2,0.9)'); gr.addColorStop(1, 'rgba(8,6,14,0.92)');
  g.fillStyle = gr; g.fill();
  g.clip();
  // hex shimmer
  g.strokeStyle = hexA(color, 0.07); g.lineWidth = 2;
  const s = 34; for (let yy = y; yy < y + h + s; yy += s * 0.87) for (let xx = x + ((Math.round((yy - y) / (s * 0.87)) % 2) * s) / 2; xx < x + w + s; xx += s) hex(g, xx, yy, s * 0.48);
  const sweep = ((t * 0.6) % 1.6) - 0.3;
  const sg = g.createLinearGradient(x + w * sweep - 200, y, x + w * sweep + 200, y + h);
  sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, hexA(color, 0.12)); sg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sg; g.fillRect(x, y, w, h);
  g.restore();
  g.save(); cutRect(g, x, y, w, h); g.shadowColor = color; g.shadowBlur = 30; g.strokeStyle = color; g.lineWidth = 5; g.stroke(); g.restore();
  // corner ticks
  g.save(); g.fillStyle = color; g.fillRect(x + w - 70, y - 9, 70, 6); g.fillRect(x, y + h + 3, 70, 6); g.restore();
}
function hex(g: G, x: number, y: number, r: number) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); } g.closePath(); g.stroke(); }
export function hexA(hexc: string, a: number) { const n = parseInt(hexc.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
function text(g: G, s: string, x: number, y: number, font: string, fill: string, align: CanvasTextAlign = 'left', glow = '', stroke = 0) {
  g.save(); g.font = font; g.textAlign = align; g.textBaseline = 'middle';
  if (stroke) { g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,0.9)'; g.lineWidth = stroke; g.strokeText(s, x, y); }
  if (glow) { g.shadowColor = glow; g.shadowBlur = 22; }
  g.fillStyle = fill; g.fillText(s, x, y); g.restore();
}
function fitFont(g: G, s: string, maxW: number, size: number, fam = 'Anton') { g.save(); let z = size; g.font = `${z}px ${fam}`; while (g.measureText(s).width > maxW && z > 20) { z -= 2; g.font = `${z}px ${fam}`; } g.restore(); return `${z}px ${fam}`; }
const num = (v: any) => (typeof v === 'number' ? v : NaN);

/** Floating tag over a character's head. */
export function drawTag(g: G, x: number, y: number, name: string, lv: any, mode: 'hero' | 'red' | 'gold' | 'extra', a: number, t: number) {
  if (a <= 0.01) return;
  g.save(); g.globalAlpha = a;
  const col = mode === 'red' ? RED : mode === 'hero' ? CYAN : GOLD;
  const lvS = `LV ${lv}`;
  const big = mode !== 'extra';
  g.font = `${big ? 40 : 30}px Anton`; const w1 = g.measureText(lvS).width;
  g.font = `600 ${big ? 26 : 20}px Oswald`; const w2 = name ? g.measureText(name.toUpperCase()).width : 0;
  const w = Math.max(w1, w2) + 40, h = big ? (name ? 92 : 60) : 50;
  const bob = Math.sin(t * 2.4 + x * 0.01) * 5;
  const yy = y - h - 18 + bob;
  cutRect(g, x - w / 2, yy, w, h, 12); g.fillStyle = 'rgba(10,8,18,0.78)'; g.fill();
  g.shadowColor = col; g.shadowBlur = 16; g.strokeStyle = col; g.lineWidth = 3; g.stroke(); g.shadowBlur = 0;
  g.beginPath(); g.moveTo(x - 10, yy + h); g.lineTo(x, yy + h + 14); g.lineTo(x + 10, yy + h); g.fillStyle = col; g.fill();
  const glitch = mode === 'red' && Math.sin(t * 37) > 0.7 ? (Math.sin(t * 91) * 6) : 0;
  text(g, lvS, x + glitch, yy + (big ? (name ? 32 : 30) : 25), `${big ? 40 : 30}px Anton`, '#fff', 'center', col);
  if (big && name) text(g, name.toUpperCase(), x, yy + 70, `600 26px Oswald`, col, 'center');
  g.restore();
}

/** Word-chunk captions: chunk = list of {w, hi}; pop = 0..1 since chunk start. */
export function drawCaption(g: G, words: { w: string; hi: boolean }[], pop: number, y = 1385) {
  if (!words.length) return;
  g.save();
  const s = 0.75 + 0.25 * easeBack(clamp(pop / 0.18));
  g.translate(W / 2, y); g.scale(s, s); g.rotate(-0.025);
  const size = 104;
  g.font = `${size}px Anton`;
  const sp = 26;
  const ws = words.map((w) => g.measureText(w.w.toUpperCase()).width);
  let total = ws.reduce((a, b) => a + b, 0) + sp * (words.length - 1);
  let scale = total > 960 ? 960 / total : 1;
  g.scale(scale, scale);
  let x = -total / 2;
  words.forEach((w, i) => {
    const s2 = w.w.toUpperCase();
    g.lineJoin = 'round'; g.lineWidth = 20; g.strokeStyle = '#000'; g.strokeText(s2, x, size * 0.36);
    if (w.hi) { g.shadowColor = GOLD2; g.shadowBlur = 30; }
    g.fillStyle = w.hi ? GOLD : '#ffffff'; g.fillText(s2, x, size * 0.36); g.shadowBlur = 0;
    x += ws[i] + sp;
  });
  g.restore();
}

export function drawTitle(g: G, title: string, sub: string, u: number, dur: number) {
  const a = clamp(u / 0.25) * (1 - clamp((u - dur + 0.3) / 0.3));
  if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  const s = easeBack(clamp(u / 0.35));
  g.translate(W / 2, 250); g.scale(s, s);
  card(g, -400, -95, 800, 190, GOLD, u);
  text(g, title, 0, -18, '118px Anton', '#fff', 'center', GOLD, 0);
  g.fillStyle = GOLD; cutRect(g, -150, 48, 300, 52, 12); g.fill();
  text(g, sub, 0, 75, '600 34px Oswald', '#1a1000', 'center');
  g.restore();
}
/** Small persistent episode badge after the title. */
export function drawBadge(g: G, ep: number, a: number) {
  if (a <= 0) return;
  g.save(); g.globalAlpha = a * 0.92;
  cutRect(g, 40, 70, 300, 66, 12); g.fillStyle = 'rgba(10,8,18,0.7)'; g.fill(); g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke();
  text(g, 'LEVEL 1 HUMAN', 62, 98, '38px Anton', GOLD, 'left');
  text(g, ep ? `EP ${ep}` : '', 330, 98, '600 26px Oswald', '#fff', 'right');
  g.restore();
}

function statRows(g: G, x: number, y: number, w: number, from: Stats, to: Stats | null, u: number, col: string, rowH = 78, roll = 0.35, fs = 38) {
  KEYS.forEach((k, i) => {
    const yy = y + i * rowH;
    const k0 = num(from[k]), k1 = to ? num(to[k]) : k0;
    const p = to ? clamp((u - 0.35 - i * 0.22) / roll) : 1;
    const unknown = typeof from[k] === 'string' && !to;
    const v = unknown ? NaN : Math.round(lerp(k0, k1, easeOut(p)));
    text(g, NAMES[k], x, yy, `600 ${fs}px Oswald`, '#e8e2d0', 'left');
    const bx = x + fs * 7.9, bw = w - fs * 7.9 - fs * 3.6;
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(bx, yy - 10, bw, 20);
    const maxV = Math.max(20, ...(to ? KEYS.map((q) => num(to[q]) || 0) : KEYS.map((q) => num(from[q]) || 0)));
    const frac = unknown ? 0.3 + 0.3 * Math.abs(Math.sin(u * 9 + i)) : clamp((isNaN(v) ? 0 : v) / maxV);
    const bg = g.createLinearGradient(bx, 0, bx + bw, 0); bg.addColorStop(0, unknown ? RED : col); bg.addColorStop(1, unknown ? '#ff8a8a' : '#fff3b0');
    g.fillStyle = bg; g.fillRect(bx, yy - 10, bw * frac, 20);
    const vs = unknown ? '???' : String(isNaN(v) ? from[k] : v);
    text(g, vs, x + w, yy, `${Math.round(fs * 1.58)}px Anton`, unknown ? RED : '#fff', 'right', to && p > 0 && p < 1 ? col : '');
    if (to && p >= 1 && k1 !== k0 && !isNaN(k1 - k0)) {
      const d = k1 - k0; const pa = clamp((u - 0.35 - i * 0.22 - roll) / 0.2);
      g.save(); g.globalAlpha = pa; text(g, (d > 0 ? '+' : '') + d, x + w + 14, yy - 30, '40px Anton', d > 0 ? GREEN : RED, 'left', d > 0 ? GREEN : RED); g.restore();
    }
  });
}

export interface PanelCtx { stats: Record<string, Stats>; names: Record<string, string>; ep: number }

export function drawPanel(g: G, p: any, u: number, ctx: PanelCtx, beatLeft: number) {
  if (u < 0) return;
  const out = clamp((0.25 - beatLeft) / 0.25);
  const inn = easeBack(clamp(u / 0.3));
  const alpha = clamp(u / 0.12) * (1 - out);
  if (alpha <= 0) return;
  g.save(); g.globalAlpha = alpha;
  const cx = W / 2;
  const scaleIn = (yc: number) => { g.translate(cx, yc); g.scale(0.6 + 0.4 * inn, 0.6 + 0.4 * inn); g.translate(-cx, -yc); };
  switch (p.type) {
    case 'stats': {
      const st = ctx.stats[p.who] || {}; const y = 470;
      scaleIn(y + 260);
      card(g, 100, y, 880, 560, p.potential ? GOLD : CYAN, u);
      text(g, 'STATUS', 150, y + 62, '600 34px Oswald', p.potential ? GOLD : CYAN, 'left');
      text(g, (ctx.names[p.who] || p.who).toUpperCase(), 150, y + 118, '70px Anton', '#fff', 'left');
      text(g, `LV ${st.LV}`, 930, y + 100, '110px Anton', p.potential ? GOLD : '#fff', 'right', p.potential ? GOLD : CYAN);
      if (p.potential) {
        const a2 = clamp((u - 0.8) / 0.4);
        g.save(); g.globalAlpha *= a2; text(g, 'POTENTIAL', 150, y + 250, '600 44px Oswald', '#e8e2d0', 'left'); text(g, '∞', 930, y + 260, '170px Anton', GOLD, 'right', GOLD); g.restore();
        text(g, 'LEVEL 1 HUMAN', cx, y + 440, '96px Anton', '#fff', 'center', GOLD);
      } else statRows(g, 150, y + 220, 780, st, null, u, CYAN);
      if (!p.potential && typeof st.LV === 'number' && st.LV <= 1) {
        const bl = Math.sin(u * 10) > 0 ? 1 : 0.4;
        g.save(); g.globalAlpha *= bl; text(g, 'LOWEST IN THE CITY', cx, y + 600, '50px Anton', RED, 'center', RED, 10); g.restore();
      }
      break;
    }
    case 'scan': {
      const st = ctx.stats[p.who] || {}; const col = p.red ? RED : GOLD; const y = 165;
      scaleIn(y + 150);
      const hasNote = !!p.note; const h = hasNote ? 430 : 350;
      card(g, 150, y, 780, h, col, u);
      text(g, 'SCAN', 190, y + 45, '600 28px Oswald', col, 'left');
      const nm = (ctx.names[p.who] || p.who).toUpperCase();
      text(g, nm, 190, y + 92, fitFont(g, nm, 440, 58), '#fff', 'left');
      text(g, `LV ${st.LV}`, 890, y + 78, '84px Anton', col, 'right', col);
      statRows(g, 190, y + 160, 640, st, null, u, col, 50, 0.35, 30);
      if (hasNote) {
        const na = clamp((u - 0.35) / 0.2); const ny = y + h - 78;
        g.save(); g.globalAlpha *= na;
        const nc = p.red ? RED : CYAN;
        cutRect(g, 175, ny, 730, 60, 12); g.fillStyle = hexA(nc, 0.18); g.fill(); g.strokeStyle = nc; g.lineWidth = 3; g.shadowColor = nc; g.shadowBlur = 20; g.stroke(); g.shadowBlur = 0;
        text(g, p.note, cx, ny + 31, fitFont(g, p.note, 690, 42), '#fff', 'center', nc);
        g.restore();
      }
      break;
    }
    case 'levelup':
    case 'drain': {
      const drain = p.type === 'drain'; const col = drain ? RED : GOLD;
      const from = (p._from || ctx.stats[p.who]) as Stats; const to = p.to as Stats;
      const y = 560;
      // rays
      g.save(); g.translate(cx, y - 70); g.rotate(u * 0.5);
      for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillStyle = hexA(col, 0.10 * clamp(u / 0.3)); g.beginPath(); g.moveTo(0, 0); g.lineTo(-60, -900); g.lineTo(60, -900); g.closePath(); g.fill(); }
      g.restore();
      const ts = easeBack(clamp(u / 0.3)) * (1 + 0.04 * Math.sin(u * 12));
      g.save(); g.translate(cx, y - 70); g.scale(ts, ts);
      const head = p.title || (drain ? 'LEVEL DRAIN' : 'LEVEL UP!');
      text(g, head, 0, 0, fitFont(g, head, 900, 170), drain ? '#ffd0d0' : '#fff7d0', 'center', col, 26);
      g.restore();
      scaleIn(y + 330);
      card(g, 100, y + 70, 880, 560, col, u);
      text(g, (ctx.names[p.who] || p.who).toUpperCase(), 150, y + 140, '56px Anton', '#fff', 'left');
      const lvP = clamp((u - 0.25) / 0.35);
      const lv0 = from.LV, lv1 = to.LV;
      const lvS = typeof lv0 === 'number' && typeof lv1 === 'number' ? String(Math.round(lerp(lv0, lv1, easeOut(lvP)))) : String(lvP > 0.5 ? lv1 : lv0);
      text(g, `LV ${lvS}`, 930, y + 140, '96px Anton', col, 'right', col);
      if (lv0 !== lv1) { g.save(); g.globalAlpha *= clamp((u - 0.25) / 0.2); text(g, `LV ${lv0}  →`, 930, y + 200, '600 30px Oswald', '#aaa', 'right'); g.restore(); }
      statRows(g, 150, y + 280, 740, from, to, u, col, 80, 0.4);
      break;
    }
    case 'ability': {
      const col = p.hidden ? '#ff9dfc' : CYAN; const y = 520;
      scaleIn(y + 300);
      text(g, p.hidden ? 'HIDDEN ABILITY FOUND' : 'NEW ABILITY UNLOCKED', cx, y - 30, fitFont(g, 'NEW ABILITY UNLOCKED', 900, 68), col, 'center', col, 10);
      card(g, 110, y + 30, 860, 500, col, u);
      // spinning hex badge
      g.save(); g.translate(cx, y + 190); g.rotate(Math.sin(u * 2) * 0.15);
      g.strokeStyle = col; g.lineWidth = 8; g.shadowColor = col; g.shadowBlur = 30; hex(g, 0, 0, 100); g.lineWidth = 3; hex(g, 0, 0, 78);
      g.fillStyle = hexA(col, 0.2); g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; g.lineTo(78 * Math.cos(a), 78 * Math.sin(a)); } g.fill();
      g.shadowBlur = 0; text(g, '★', 0, 6, '96px Oswald', '#fff', 'center', col);
      g.restore();
      text(g, p.name, cx, y + 370, fitFont(g, p.name, 780, 120), '#fff', 'center', col);
      text(g, p.desc.toUpperCase(), cx, y + 465, fitFont(g, p.desc.toUpperCase(), 780, 40, '600 Oswald'.replace('600 ', '')), '#e8e2d0', 'center');
      break;
    }
    case 'quest': {
      const col = p.red ? RED : GOLD; const y = 560;
      const shake = p.red && u < 0.5 ? Math.sin(u * 80) * 10 * (1 - u / 0.5) : 0;
      g.translate(shake, 0); scaleIn(y + 160);
      card(g, 90, y, 900, 330, col, u);
      g.save(); g.translate(170, y + 85); g.fillStyle = col; g.beginPath(); g.moveTo(0, -48); g.lineTo(52, 40); g.lineTo(-52, 40); g.closePath(); g.fill(); text(g, '!', 0, 8, '72px Anton', '#1a0000', 'center'); g.restore();
      text(g, p.red ? 'WARNING' : 'MESSAGE', 250, y + 85, '600 44px Oswald', col, 'left');
      text(g, p.text, cx, y + 185, fitFont(g, p.text, 820, 72), '#fff', 'center', col);
      if (p.sub) text(g, p.sub, cx, y + 265, fitFont(g, p.sub, 820, 48, 'Oswald'), col, 'center');
      break;
    }
    case 'list': {
      const y = 380; scaleIn(y + 300);
      card(g, 160, y, 760, 120 + p.items.length * 96, GOLD, u);
      text(g, 'DEFEATED', cx, y + 60, '600 40px Oswald', GOLD, 'center');
      p.items.forEach((it: string, i: number) => {
        const a = clamp((u - 0.2 - i * 0.28) / 0.2);
        g.save(); g.globalAlpha *= a; text(g, it, cx, y + 140 + i * 96, '70px Anton', '#fff', 'center', GOLD);
        g.strokeStyle = GREEN; g.lineWidth = 6; g.beginPath(); g.moveTo(cx - 260, y + 140 + i * 96); g.lineTo(cx - 260 + 520 * clamp((u - 0.35 - i * 0.28) / 0.2), y + 140 + i * 96); g.stroke(); g.restore();
      });
      break;
    }
    case 'end': drawEnd(g, p, u, ctx); break;
  }
  g.restore();
}

function drawEnd(g: G, p: any, u: number, ctx: PanelCtx) {
  const cx = W / 2;
  const a = (k: number) => clamp((u - k) / 0.25);
  g.save(); g.globalAlpha *= a(0); text(g, 'LEVEL 1 HUMAN', cx, 260, '130px Anton', '#fff', 'center', GOLD, 14); g.restore();
  g.save(); g.globalAlpha *= a(0.25);
  const line1 = p.season2 ? 'SEASON 2' : p.final ? 'FINAL EPISODE' : `EPISODE ${p.next}`;
  const line2 = p.season2 ? 'COMING SOON' : 'TOMORROW';
  const s = easeBack(clamp((u - 0.25) / 0.35));
  g.translate(cx, 1270); g.scale(s, s);
  card(g, -420, -150, 840, 300, GOLD, u);
  text(g, line1, 0, -55, fitFont(g, line1, 760, 120), '#fff', 'center', GOLD);
  text(g, line2, 0, 70, '96px Anton', GOLD, 'center', GOLD);
  g.restore();
  // follow button
  g.save(); g.globalAlpha *= a(0.6);
  const pulse = 1 + 0.05 * Math.sin(u * 7);
  g.translate(cx, 1570); g.scale(pulse, pulse);
  cutRect(g, -400, -62, 800, 124, 20); const bg = g.createLinearGradient(-400, 0, 400, 0); bg.addColorStop(0, '#ff2e4d'); bg.addColorStop(1, '#ff7a1a'); g.fillStyle = bg; g.shadowColor = '#ff2e4d'; g.shadowBlur = 40; g.fill(); g.shadowBlur = 0;
  text(g, 'FOLLOW TO LEVEL UP WITH HIM', 0, 4, fitFont(g, 'FOLLOW TO LEVEL UP WITH HIM', 740, 60), '#fff', 'center');
  g.restore();
  g.save(); g.globalAlpha *= a(0.9); text(g, '@storymebro', cx, 1700, '600 40px Oswald', '#e8e2d0', 'center'); g.restore();
}

/** "+0.1 STR" style pops rising from a screen point. */
export function drawPop(g: G, s: string, x: number, y: number, u: number) {
  if (u < 0 || u > 1.3) return;
  const a = clamp(u / 0.1) * (1 - clamp((u - 0.9) / 0.4));
  g.save(); g.globalAlpha = a; const sc = easeBack(clamp(u / 0.25));
  g.translate(x, y - u * 140); g.scale(sc, sc);
  text(g, s, 0, 0, '76px Anton', GREEN, 'center', GREEN, 14);
  g.restore();
}

export function drawFx(g: G, kind: string, u: number, t: number) {
  switch (kind) {
    case 'flash': { const a = 1 - clamp(u / 0.28); if (a > 0) { g.fillStyle = `rgba(255,255,255,${a * 0.85})`; g.fillRect(0, 0, W, H); } break; }
    case 'speed': case 'slowmo': {
      const dur = kind === 'speed' ? 1.4 : 1.8; if (u > dur) break;
      const a = clamp(u / 0.15) * (1 - clamp((u - dur + 0.4) / 0.4));
      const r = rng(Math.floor(t * 20));
      g.save(); g.globalAlpha = a * (kind === 'speed' ? 0.55 : 0.35); g.strokeStyle = kind === 'speed' ? '#ffffff' : '#bfe8ff';
      for (let i = 0; i < 70; i++) {
        const ang = r() * Math.PI * 2, r0 = 520 + r() * 300, r1 = r0 + 220 + r() * 500;
        g.lineWidth = 2 + r() * 6; g.beginPath(); g.moveTo(W / 2 + Math.cos(ang) * r0, H / 2 + Math.sin(ang) * r0 * 1.4); g.lineTo(W / 2 + Math.cos(ang) * r1, H / 2 + Math.sin(ang) * r1 * 1.4); g.stroke();
      }
      g.restore();
      if (kind === 'slowmo') { g.save(); g.globalAlpha = a * 0.22; g.fillStyle = '#2a6cff'; g.fillRect(0, 0, W, H); g.restore(); }
      break;
    }
    case 'blur': {
      const a = 1 - clamp((u - 1.2) / 0.6); if (a <= 0) break;
      const gr = g.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 1100); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(60,0,0,${0.85 * a})`);
      g.fillStyle = gr; g.fillRect(0, 0, W, H); break;
    }
    case 'glitch': {
      if (u > 0.6) break; const r = rng(Math.floor(t * 30));
      g.save(); for (let i = 0; i < 9; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,40,60,0.35)' : 'rgba(40,240,255,0.3)'; g.fillRect(0, r() * H, W, 8 + r() * 40); } g.restore(); break;
    }
  }
}

export function vignette(g: G, strength = 0.55) {
  const gr = g.createRadialGradient(W / 2, H * 0.48, H * 0.3, W / 2, H * 0.5, H * 0.75);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${strength})`);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
