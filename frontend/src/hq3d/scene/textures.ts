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
