// Broadcast-style overlay for "The Underdogs": TV scorebug, GOAL stinger, REPLAY tag, speaker name tags,
// location lower-thirds, info cards, tactics board, series title and end card. 1080x1920 canvas.
import { clamp, easeBack, easeOut, lerp } from './util';
import { W, H } from './hud';

type G = CanvasRenderingContext2D;
export const GREEN = '#2fa84f', NAVY = '#0d1b4d', GOLDK = '#e9c046', CREAM = '#f6f1e4';

function rr(g: G, x: number, y: number, w: number, h: number, r: number) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function txt(g: G, s: string, x: number, y: number, font: string, fill: string, align: CanvasTextAlign = 'left', shadow = '') {
  g.save(); g.font = font; g.textAlign = align; g.textBaseline = 'middle'; if (shadow) { g.shadowColor = shadow; g.shadowBlur = 18; } g.fillStyle = fill; g.fillText(s, x, y); g.restore();
}
function fit(g: G, s: string, maxW: number, size: number, fam = 'Anton') { g.save(); let z = size; g.font = `${z}px ${fam}`; while (g.measureText(s).width > maxW && z > 18) { z -= 2; g.font = `${z}px ${fam}`; } g.restore(); return `${z}px ${fam}`; }

export interface Bug { home: string; away: string; h: number; a: number; clock: string; hc?: string; ac?: string }

/** TV scorebug, top-left. clock ticks from the given mm:ss by `secs`. */
export function drawBug(g: G, bug: Bug, secs: number, alpha = 1, flash = 0) {
  if (!bug || alpha <= 0) return;
  g.save(); g.globalAlpha = alpha;
  const x = 40, y = 70, h = 70;
  const [mm, ss] = bug.clock.split(':').map(Number); const tot = (mm || 0) * 60 + (ss || 0) + Math.floor(secs);
  const clock = bug.clock.includes('+') ? bug.clock : `${String(Math.floor(tot / 60)).padStart(2, '0')}:${String(tot % 60).padStart(2, '0')}`;
  rr(g, x, y, 470, h, 10); g.fillStyle = 'rgba(8,10,18,0.88)'; g.fill();
  rr(g, x, y, 12, h, 4); g.fillStyle = bug.hc || GREEN; g.fill();
  txt(g, bug.home, x + 28, y + h / 2 + 2, '44px Anton', '#fff');
  rr(g, x + 128, y + 8, 150, h - 16, 8); g.fillStyle = flash > 0 ? `rgba(255,255,255,${0.25 + 0.6 * flash})` : '#f4f4f4'; g.fill();
  txt(g, `${bug.h} - ${bug.a}`, x + 203, y + h / 2 + 2, '48px Anton', '#0b0d14', 'center');
  txt(g, bug.away, x + 296, y + h / 2 + 2, '44px Anton', '#fff');
  rr(g, x + 392, y + 10, 12, h - 20, 4); g.fillStyle = bug.ac || NAVY; g.fill();
  rr(g, x, y + h + 6, 150, 46, 8); g.fillStyle = 'rgba(8,10,18,0.88)'; g.fill();
  txt(g, clock, x + 75, y + h + 30, '600 32px Oswald', GOLDK, 'center');
  g.restore();
}

export function drawReplay(g: G, t: number) {
  g.save();
  const a = 0.75 + 0.25 * Math.sin(t * 6);
  rr(g, W - 290, 72, 240, 64, 10); g.fillStyle = `rgba(200,20,40,${0.9})`; g.fill();
  g.globalAlpha = a; g.beginPath(); g.arc(W - 258, 104, 12, 0, 7); g.fillStyle = '#fff'; g.fill(); g.globalAlpha = 1;
  txt(g, 'REPLAY', W - 232, 106, '44px Anton', '#fff');
  // letterbox bars for the slow-motion look
  g.fillStyle = 'rgba(0,0,0,0.85)'; g.fillRect(0, 0, W, 40); g.fillRect(0, H - 40, W, 40);
  g.restore();
}

export function drawGoal(g: G, u: number, scorer: string, team: string, color = GREEN) {
  if (u < 0 || u > 2.6) return;
  const inn = easeBack(clamp(u / 0.35)); const out = clamp((u - 2.2) / 0.4);
  g.save(); g.globalAlpha = 1 - out;
  // diagonal colour band sweeping in
  g.save(); g.translate(W / 2, 820); g.rotate(-0.12);
  const bw = lerp(0, W * 1.6, easeOut(clamp(u / 0.3)));
  g.fillStyle = color; g.fillRect(-bw / 2, -130, bw, 260);
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(-bw / 2, -142, bw, 10); g.fillRect(-bw / 2, 132, bw, 10);
  g.restore();
  g.save(); g.translate(W / 2, 790); g.scale(inn, inn); g.rotate(-0.12);
  txt(g, 'GOAL!', 0, 0, '250px Anton', '#fff', 'center', 'rgba(0,0,0,0.6)');
  g.restore();
  const sa = clamp((u - 0.4) / 0.25);
  g.globalAlpha = (1 - out) * sa;
  rr(g, W / 2 - 330, 960, 660, 96, 14); g.fillStyle = 'rgba(8,10,18,0.9)'; g.fill();
  txt(g, scorer, W / 2, 996, fit(g, scorer, 600, 52), '#fff', 'center');
  txt(g, team, W / 2, 1036, '600 26px Oswald', GOLDK, 'center');
  g.restore();
}

/** Name tag above the caption for whoever is speaking (not the narrator). */
export function drawSpeaker(g: G, name: string, color: string, y: number, a: number) {
  if (!name || a <= 0) return;
  g.save(); g.globalAlpha = a; g.font = '600 34px Oswald';
  const w = g.measureText(name).width + 48;
  rr(g, W / 2 - w / 2, y - 120, w, 54, 10); g.fillStyle = color; g.fill();
  txt(g, name, W / 2, y - 92, '600 34px Oswald', '#fff', 'center');
  g.restore();
}

export function drawLower(g: G, line1: string, line2: string, u: number, dur: number) {
  const a = clamp(u / 0.3) * (1 - clamp((u - dur + 0.4) / 0.4)); if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  const x = 60 - (1 - easeOut(clamp(u / 0.4))) * 80, y = 1560;
  g.fillStyle = GOLDK; g.fillRect(x, y, 10, 104);
  g.fillStyle = 'rgba(8,10,18,0.82)'; g.fillRect(x + 10, y, 640, 104);
  txt(g, line1, x + 34, y + 36, fit(g, line1, 590, 44), '#fff');
  txt(g, line2, x + 34, y + 78, '600 28px Oswald', GOLDK);
  g.restore();
}

/** Info card: title + lines (newspaper headline, stats, a letter...). */
export function drawCard(g: G, p: any, u: number, left: number) {
  const a = clamp(u / 0.2) * (1 - clamp((0.25 - left) / 0.25)); if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  const s = 0.85 + 0.15 * easeBack(clamp(u / 0.35)); g.translate(W / 2, 640); g.scale(s, s); g.rotate(p.paper ? -0.03 : 0); g.translate(-W / 2, -640);
  const lines: string[] = p.lines || []; const h = 190 + lines.length * 74;
  const y = 640 - h / 2;
  if (p.paper) { g.fillStyle = '#efe9da'; g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 40; g.fillRect(110, y, 860, h); g.shadowBlur = 0; g.fillStyle = '#222'; g.fillRect(140, y + 110, 800, 4); }
  else { rr(g, 110, y, 860, h, 22); g.fillStyle = 'rgba(8,10,18,0.92)'; g.fill(); g.strokeStyle = p.color || GOLDK; g.lineWidth = 5; g.stroke(); }
  txt(g, p.kicker || '', W / 2, y + 48, '600 30px Oswald', p.paper ? '#7a1f1f' : (p.color || GOLDK), 'center');
  txt(g, p.title, W / 2, y + 88 + (p.paper ? 0 : 0), fit(g, p.title, 790, p.paper ? 64 : 70), p.paper ? '#111' : '#fff', 'center');
  lines.forEach((l, i) => {
    const la = clamp((u - 0.35 - i * 0.25) / 0.2);
    g.save(); g.globalAlpha *= la; txt(g, l, W / 2, y + 170 + i * 74, fit(g, l, 790, 48, p.paper ? 'Oswald' : 'Anton'), p.paper ? '#222' : '#fff', 'center'); g.restore();
  });
  g.restore();
}

/** Tactics board: pitch diagram with dots and animated arrows. dots: [team, x(-1..1), y(-1..1), label], arrows: [x0,y0,x1,y1,color]. */
export function drawTactics(g: G, p: any, u: number, left: number) {
  const a = clamp(u / 0.2) * (1 - clamp((0.25 - left) / 0.25)); if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  const x0 = 110, y0 = 300, w = 860, h = 1100;
  rr(g, x0 - 20, y0 - 90, w + 40, h + 130, 24); g.fillStyle = 'rgba(245,246,248,0.97)'; g.fill();
  txt(g, p.title || 'OPERATION RIVERBED', W / 2, y0 - 45, fit(g, p.title || 'OPERATION RIVERBED', 780, 56), '#14325a', 'center');
  g.fillStyle = '#2f8a3a'; rr(g, x0, y0, w, h, 12); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4;
  g.strokeRect(x0 + 20, y0 + 20, w - 40, h - 40); g.beginPath(); g.moveTo(x0 + 20, y0 + h / 2); g.lineTo(x0 + w - 20, y0 + h / 2); g.stroke();
  g.beginPath(); g.arc(x0 + w / 2, y0 + h / 2, 90, 0, 7); g.stroke();
  for (const s of [0, 1]) { const yy = s ? y0 + h - 20 - 170 : y0 + 20; g.strokeRect(x0 + w / 2 - 220, yy, 440, 170); }
  const P = (px: number, py: number) => [x0 + w / 2 + px * (w / 2 - 50), y0 + h / 2 + py * (h / 2 - 50)];
  (p.lines || []).forEach((l: any, i: number) => { // e.g. the opponents' high line
    const la = clamp((u - 0.2 - i * 0.3) / 0.4); const [ax, ay] = P(l[0], l[1]); const [bx, by] = P(l[2], l[3]);
    g.save(); g.setLineDash([18, 14]); g.strokeStyle = l[4] || '#ffd24a'; g.lineWidth = 6; g.globalAlpha *= la; g.beginPath(); g.moveTo(ax, ay); g.lineTo(lerp(ax, bx, la), lerp(ay, by, la)); g.stroke(); g.restore();
    if (l[5]) txt(g, l[5], (ax + bx) / 2, ay - 26, '600 30px Oswald', l[4] || '#ffd24a', 'center');
  });
  (p.dots || []).forEach((d: any, i: number) => {
    const da = clamp((u - 0.1 - i * 0.04) / 0.2); const [px, py] = P(d[1], d[2]);
    g.save(); g.globalAlpha *= da; g.beginPath(); g.arc(px, py, 30, 0, 7); g.fillStyle = d[0] === 'roo' ? '#f4f4f4' : NAVY; g.fill();
    g.lineWidth = 5; g.strokeStyle = d[0] === 'roo' ? GREEN : GOLDK; g.stroke();
    if (d[3]) txt(g, d[3], px, py + 2, '30px Anton', d[0] === 'roo' ? GREEN : GOLDK, 'center');
    g.restore();
  });
  (p.arrows || []).forEach((ar: any, i: number) => {
    const s0 = (ar[5] ?? (0.8 + i * 0.6)); const la = easeOut(clamp((u - s0) / 0.7)); if (la <= 0) return;
    const [ax, ay] = P(ar[0], ar[1]); const [bx, by] = P(ar[2], ar[3]); const ex = lerp(ax, bx, la), ey = lerp(ay, by, la);
    g.save(); g.strokeStyle = ar[4] || '#ff3b4a'; g.fillStyle = ar[4] || '#ff3b4a'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo((ax + ex) / 2 + (ey - ay) * 0.15, (ay + ey) / 2 - (ex - ax) * 0.15, ex, ey); g.stroke();
    const ang = Math.atan2(ey - ay, ex - ax); g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - 34 * Math.cos(ang - 0.45), ey - 34 * Math.sin(ang - 0.45)); g.lineTo(ex - 34 * Math.cos(ang + 0.45), ey - 34 * Math.sin(ang + 0.45)); g.closePath(); g.fill();
    g.restore();
  });
  g.restore();
}

export function drawSeriesTitle(g: G, series: string, sub: string, u: number, dur: number) {
  const a = clamp(u / 0.2) * (1 - clamp((u - dur + 0.35) / 0.35)); if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  const s = 0.9 + 0.1 * easeOut(clamp(u / 0.6));
  g.translate(W / 2, 300); g.scale(s, s);
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(-W / 2, -120, W, 240);
  txt(g, series, 0, -20, fit(g, series, 940, 150), CREAM, 'center', 'rgba(0,0,0,0.7)');
  g.fillStyle = GOLDK; g.fillRect(-170, 52, 340, 4);
  txt(g, sub, 0, 88, '600 36px Oswald', GOLDK, 'center');
  g.restore();
}
export function drawSeriesBadge(g: G, series: string, ep: number, a: number) {
  if (a <= 0) return;
  g.save(); g.globalAlpha = a * 0.9;
  txt(g, `${series}  ·  EP ${ep}`, W - 50, 60, '600 30px Oswald', CREAM, 'right', 'rgba(0,0,0,0.8)');
  g.restore();
}
export function drawSeriesEnd(g: G, p: any, series: string, u: number) {
  const a = (k: number) => clamp((u - k) / 0.3);
  g.save();
  g.fillStyle = `rgba(4,6,10,${0.55 * a(0)})`; g.fillRect(0, 0, W, H);
  g.globalAlpha = a(0); txt(g, series, W / 2, 330, fit(g, series, 940, 140), CREAM, 'center', 'rgba(0,0,0,0.8)');
  g.globalAlpha = a(0.25);
  const l1 = p.line1 || (p.season2 ? 'SEASON 2' : p.final ? 'FINAL EPISODE' : `EPISODE ${p.next}`); const l2 = p.line2 || (p.season2 ? 'COMING SOON' : 'TOMORROW · 17:00');
  txt(g, l1, W / 2, 1180, fit(g, l1, 900, 150), '#fff', 'center', 'rgba(0,0,0,0.8)');
  txt(g, l2, W / 2, 1300, '64px Anton', GOLDK, 'center');
  g.globalAlpha = a(0.6);
  const pulse = 1 + 0.04 * Math.sin(u * 7);
  g.translate(W / 2, 1560); g.scale(pulse, pulse);
  rr(g, -400, -64, 800, 128, 64); g.fillStyle = '#e62e3d'; g.fill();
  txt(g, p.follow || 'FOLLOW FOR THE NEXT EPISODE', 0, 4, fit(g, p.follow || 'FOLLOW FOR THE NEXT EPISODE', 720, 54), '#fff', 'center');
  g.restore();
}
