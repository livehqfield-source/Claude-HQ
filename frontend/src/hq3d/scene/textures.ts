import * as THREE from 'three';

const SIGN_FONT = '"Orbitron", "Rajdhani", "Segoe UI", sans-serif';
const signCache = new Map<string, THREE.CanvasTexture>();

/** Wait (briefly) for the display font so signs don't bake in a fallback face. */
export async function fontsReady(timeoutMs = 2500): Promise<void> {
  if (!('fonts' in document)) return;
  await Promise.race([
    document.fonts.load(`900 64px Orbitron`).then(() => undefined).catch(() => undefined),
    new Promise<void>((r) => setTimeout(r, timeoutMs)),
  ]);
}

/** Neon sign: glowing framed text on transparent background. */
export function signTexture(text: string, color: string): THREE.CanvasTexture {
  const key = `${text}|${color}`;
  const hit = signCache.get(key);
  if (hit) return hit;
  const W = 1024, H = 192;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, W, H);

  // backing plate
  g.fillStyle = 'rgba(4,8,18,0.82)';
  roundRect(g, 14, 22, W - 28, H - 44, 26);
  g.fill();
  // frame
  g.shadowColor = color;
  g.shadowBlur = 22;
  g.strokeStyle = color;
  g.lineWidth = 7;
  roundRect(g, 14, 22, W - 28, H - 44, 26);
  g.stroke();

  // text with glow
  let size = 92;
  g.font = `900 ${size}px ${SIGN_FONT}`;
  const label = text.toUpperCase();
  while (g.measureText(label).width > W - 120 && size > 40) {
    size -= 4;
    g.font = `900 ${size}px ${SIGN_FONT}`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowBlur = 30;
  g.fillStyle = color;
  g.fillText(label, W / 2, H / 2 + 4);
  g.shadowBlur = 8;
  g.fillStyle = '#ffffff';
  g.globalAlpha = 0.85;
  g.fillText(label, W / 2, H / 2 + 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  signCache.set(key, tex);
  return tex;
}

const screenCache = new Map<string, THREE.CanvasTexture>();

/** Procedural UI for wall screens / monitors. Pattern is purely decorative chrome. */
export function screenTexture(pattern: string, color: string): THREE.CanvasTexture {
  const key = `${pattern}|${color}`;
  const hit = screenCache.get(key);
  if (hit) return hit;
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#030712';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.globalAlpha = 0.18;
  g.lineWidth = 1;
  for (let x = 0; x < W; x += 32) line(g, x, 0, x, H);
  for (let y = 0; y < H; y += 32) line(g, 0, y, W, y);
  g.globalAlpha = 1;
  g.shadowColor = color;
  g.shadowBlur = 10;
  g.lineWidth = 3;

  // deterministic pseudo-random so a pattern always looks the same
  let seed = [...key].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

  switch (pattern) {
    case 'radar': {
      const cx = W / 2, cy = H / 2;
      for (let r = 30; r < 120; r += 30) {
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.stroke();
      }
      line(g, cx - 120, cy, cx + 120, cy);
      line(g, cx, cy - 120, cx, cy + 120);
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        g.arc(cx + (rnd() - 0.5) * 200, cy + (rnd() - 0.5) * 180, 5, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'bars': {
      const n = 14;
      for (let i = 0; i < n; i++) {
        const h = 30 + rnd() * (H - 80);
        g.globalAlpha = 0.85;
        g.fillRect(30 + i * ((W - 60) / n), H - 20 - h, (W - 60) / n - 8, h);
      }
      g.globalAlpha = 1;
      g.beginPath();
      g.moveTo(30, H - 60);
      for (let i = 1; i <= 12; i++) g.lineTo(30 + i * ((W - 60) / 12), H - 60 - rnd() * 140);
      g.strokeStyle = '#ffffff';
      g.stroke();
      break;
    }
    case 'timeline': {
      line(g, 20, H / 2, W - 20, H / 2);
      for (let i = 0; i < 12; i++) {
        const x = 30 + i * ((W - 60) / 11);
        line(g, x, H / 2 - (i % 3 === 0 ? 40 : 18), x, H / 2 + (i % 3 === 0 ? 40 : 18));
        if (i % 3 === 0) {
          g.beginPath();
          g.arc(x, H / 2 - 60, 8, 0, Math.PI * 2);
          g.fill();
        }
      }
      break;
    }
    case 'dna': {
      for (let x = 0; x < W; x += 6) {
        const y1 = H / 2 + Math.sin(x / 30) * 70;
        const y2 = H / 2 - Math.sin(x / 30) * 70;
        g.fillRect(x, y1, 4, 4);
        g.fillRect(x, y2, 4, 4);
        if (x % 30 === 0) {
          g.globalAlpha = 0.5;
          line(g, x, y1, x, y2);
          g.globalAlpha = 1;
        }
      }
      break;
    }
    case 'video': {
      // video player: scene, big play button, red progress bar
      g.shadowBlur = 0;
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#1b2a55');
      sky.addColorStop(1, '#3a1430');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#0d1530';
      g.beginPath();
      g.moveTo(0, H * 0.75);
      g.lineTo(W * 0.3, H * 0.45);
      g.lineTo(W * 0.55, H * 0.7);
      g.lineTo(W * 0.8, H * 0.4);
      g.lineTo(W, H * 0.62);
      g.lineTo(W, H);
      g.lineTo(0, H);
      g.fill();
      g.fillStyle = '#ffcf5c';
      g.beginPath();
      g.arc(W * 0.78, H * 0.22, 18, 0, Math.PI * 2);
      g.fill();
      playButton(g, W / 2, H / 2 - 8, 92, 64);
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(16, H - 18, W - 32, 5);
      g.fillStyle = '#ff1f3d';
      g.fillRect(16, H - 18, (W - 32) * (0.25 + rnd() * 0.5), 5);
      break;
    }
    case 'edit': {
      // editing timeline: preview on top, coloured clips on tracks, playhead
      g.shadowBlur = 0;
      g.fillStyle = '#0a0f1e';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#1c2a4d';
      g.fillRect(W * 0.3, 10, W * 0.4, H * 0.42);
      playButton(g, W / 2, 10 + H * 0.21, 40, 28);
      const tracks = ['#4dd8ff', '#a64dff', '#ff1f3d', '#2bff88'];
      for (let t = 0; t < 4; t++) {
        let x = 10;
        const y = H * 0.55 + t * 27;
        while (x < W - 20) {
          const w = 30 + rnd() * 90;
          g.fillStyle = tracks[t];
          g.globalAlpha = 0.55 + rnd() * 0.4;
          g.fillRect(x, y, Math.min(w, W - 10 - x), 20);
          x += w + 4 + rnd() * 18;
        }
      }
      g.globalAlpha = 1;
      g.fillStyle = '#ffffff';
      g.fillRect(W * 0.46, H * 0.52, 3, H * 0.48);
      break;
    }
    case 'thumbs': {
      // grid of video thumbnails with duration badges
      g.shadowBlur = 0;
      g.fillStyle = '#0b0b10';
      g.fillRect(0, 0, W, H);
      const hues = ['#ff5c7a', '#4dd8ff', '#ffd84d', '#a64dff', '#2bff88', '#ff9f43'];
      const cw = (W - 50) / 3, ch = (H - 40) / 2;
      for (let i = 0; i < 6; i++) {
        const x = 12 + (i % 3) * (cw + 13), y = 12 + Math.floor(i / 3) * (ch + 16);
        const grad = g.createLinearGradient(x, y, x + cw, y + ch);
        grad.addColorStop(0, hues[i]);
        grad.addColorStop(1, '#1a1030');
        g.fillStyle = grad;
        g.fillRect(x, y, cw, ch);
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.beginPath();
        g.arc(x + cw * 0.3, y + ch * 0.5, ch * 0.22, 0, Math.PI * 2);
        g.fill();
        g.fillRect(x + cw * 0.55, y + ch * 0.3, cw * 0.35, 9);
        g.fillRect(x + cw * 0.55, y + ch * 0.5, cw * 0.25, 9);
        g.fillStyle = 'rgba(0,0,0,0.8)';
        g.fillRect(x + cw - 34, y + ch - 18, 30, 14);
        g.fillStyle = '#ff1f3d';
        g.fillRect(x, y + ch - 3, cw * (0.2 + rnd() * 0.8), 3);
      }
      break;
    }
    case 'analytics': {
      // channel analytics: rising line + area, bars underneath (no numbers)
      g.shadowBlur = 6;
      const pts: [number, number][] = [];
      let v = H * 0.7;
      for (let i = 0; i <= 14; i++) {
        v = Math.max(H * 0.15, v - rnd() * 18 + 4);
        pts.push([20 + i * ((W - 40) / 14), v]);
      }
      g.globalAlpha = 0.25;
      g.beginPath();
      g.moveTo(20, H - 20);
      pts.forEach(([x, y]) => g.lineTo(x, y));
      g.lineTo(W - 20, H - 20);
      g.fill();
      g.globalAlpha = 1;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
      break;
    }
    case 'storyboard': {
      // 3x2 storyboard frames with simple sketched shots and arrows between them
      g.shadowBlur = 0;
      g.fillStyle = '#f1f0ea';
      g.fillRect(0, 0, W, H);
      const fw = (W - 40) / 3, fh = (H - 30) / 2;
      g.strokeStyle = '#222';
      g.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const x = 10 + (i % 3) * (fw + 10), y = 10 + Math.floor(i / 3) * (fh + 10);
        g.strokeRect(x, y, fw, fh - 14);
        g.beginPath();
        g.arc(x + fw * (0.3 + rnd() * 0.4), y + fh * 0.45, 10 + rnd() * 8, 0, Math.PI * 2);
        g.stroke();
        g.beginPath();
        g.moveTo(x + 8, y + fh - 30);
        g.lineTo(x + fw * 0.5, y + fh * (0.35 + rnd() * 0.3));
        g.lineTo(x + fw - 8, y + fh - 30);
        g.stroke();
        g.fillStyle = color;
        g.fillRect(x, y + fh - 10, fw * (0.4 + rnd() * 0.5), 6);
      }
      break;
    }
    case 'game': {
      // side-scrolling game scene: sky, hills, platforms, player, coins, HUD bar
      g.shadowBlur = 0;
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#2b1055');
      sky.addColorStop(1, '#7597de');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#1b3a2a';
      for (let x = 0; x < W; x += 90) {
        g.beginPath();
        g.arc(x + 45, H, 70 + rnd() * 30, Math.PI, 0);
        g.fill();
      }
      g.fillStyle = '#c96f2b';
      for (let i = 0; i < 4; i++) g.fillRect(40 + i * 120, H - 70 - (i % 2) * 50, 80, 14);
      g.fillStyle = '#ffd84d';
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.arc(70 + i * 75, 70 + (i % 3) * 18, 7, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = color;
      g.fillRect(150, H - 104, 22, 30);
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillRect(0, 0, W, 22);
      g.fillStyle = '#3dff8f';
      g.fillRect(8, 7, 120 + rnd() * 60, 8);
      g.fillStyle = '#ff5c7a';
      g.fillRect(W - 140, 7, 100, 8);
      break;
    }
    case 'calendar': {
      // month grid with coloured scheduled-post blocks
      g.shadowBlur = 0;
      g.fillStyle = '#0a0f1e';
      g.fillRect(0, 0, W, H);
      g.fillStyle = color;
      g.fillRect(0, 0, W, 26);
      const cw = W / 7, ch = (H - 30) / 5;
      g.strokeStyle = 'rgba(255,255,255,0.15)';
      g.lineWidth = 1;
      const tags = ['#ff5c7a', '#25f4ee', '#ffd84d', '#3dff8f', '#b44dff'];
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 7; c++) {
          const x = c * cw, y = 30 + r * ch;
          g.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
          if (rnd() > 0.45) {
            g.fillStyle = tags[Math.floor(rnd() * tags.length)];
            g.globalAlpha = 0.85;
            g.fillRect(x + 6, y + 10, cw - 12, 10);
            if (rnd() > 0.6) g.fillRect(x + 6, y + 24, (cw - 12) * 0.7, 10);
            g.globalAlpha = 1;
          }
        }
      }
      break;
    }
    case 'inbox': {
      // email client: folder column, then rows of messages with envelope icons and status dots
      g.shadowBlur = 0;
      g.fillStyle = '#0a0f1e';
      g.fillRect(0, 0, W, H);
      g.fillStyle = color;
      g.fillRect(0, 0, W, 24);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(0, 24, 92, H - 24);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i === 0 ? color : 'rgba(255,255,255,0.35)';
        g.fillRect(12, 40 + i * 30, i === 0 ? 62 : 48, 9);
      }
      const dots = ['#3dff8f', '#ffd84d', '#25f4ee', '#ff5c7a'];
      for (let r = 0; r < 7; r++) {
        const y = 34 + r * 31;
        g.fillStyle = r % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.07)';
        g.fillRect(96, y - 4, W - 100, 28);
        // envelope
        g.strokeStyle = '#ffffff';
        g.lineWidth = 2;
        g.strokeRect(106, y + 2, 22, 15);
        g.beginPath(); g.moveTo(106, y + 2); g.lineTo(117, y + 11); g.lineTo(128, y + 2); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.8)';
        g.fillRect(140, y + 3, 70 + rnd() * 60, 6);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(140, y + 13, 140 + rnd() * 160, 5);
        g.fillStyle = dots[Math.floor(rnd() * dots.length)];
        g.beginPath(); g.arc(W - 22, y + 10, 5, 0, Math.PI * 2); g.fill();
      }
      break;
    }
    case 'shorts': {
      // vertical short-form video: gradient scene, side action icons, caption lines
      g.shadowBlur = 0;
      const bgc = g.createLinearGradient(0, 0, W, H);
      bgc.addColorStop(0, color);
      bgc.addColorStop(1, '#0b0b16');
      g.fillStyle = bgc;
      g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath();
      g.arc(W * 0.45, H * 0.42, H * 0.16, 0, Math.PI * 2);
      g.fill();
      g.fillRect(W * 0.3, H * 0.6, W * 0.3, H * 0.25);
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.arc(W * 0.88, H * 0.35 + i * H * 0.14, 12, 0, Math.PI * 2);
        g.fill();
      }
      g.fillRect(16, H - 40, W * 0.55, 8);
      g.fillRect(16, H - 24, W * 0.35, 8);
      break;
    }
    default: {
      // code / text lines
      g.shadowBlur = 4;
      for (let y = 24; y < H - 10; y += 18) {
        const indent = Math.floor(rnd() * 4) * 18;
        g.globalAlpha = 0.55 + rnd() * 0.45;
        g.fillRect(20 + indent, y, 60 + rnd() * (W - 160 - indent), 7);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  screenCache.set(key, tex);
  return tex;
}

function playButton(g: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  g.save();
  g.shadowColor = '#ff1f3d';
  g.shadowBlur = 16;
  g.fillStyle = '#ff1f3d';
  roundRect(g, cx - w / 2, cy - h / 2, w, h, h * 0.28);
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(cx - w * 0.13, cy - h * 0.24);
  g.lineTo(cx + w * 0.17, cy);
  g.lineTo(cx - w * 0.13, cy + h * 0.24);
  g.closePath();
  g.fill();
  g.restore();
}

const plainCache = new Map<string, THREE.CanvasTexture>();

/** Simple glowing text sign (e.g. ON AIR). */
export function textSignTexture(text: string, color: string): THREE.CanvasTexture {
  const key = `${text}|${color}`;
  const hit = plainCache.get(key);
  if (hit) return hit;
  const W = 512, H = 160;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#12040a';
  roundRect(g, 6, 6, W - 12, H - 12, 22);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 6;
  g.shadowColor = color;
  g.shadowBlur = 18;
  roundRect(g, 6, 6, W - 12, H - 12, 22);
  g.stroke();
  g.font = `900 84px ${SIGN_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.shadowBlur = 26;
  g.fillText(text, W / 2, H / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  plainCache.set(key, tex);
  return tex;
}

function line(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
