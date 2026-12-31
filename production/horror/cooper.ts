/**
 * "UNSOLVED" true-case sets for the horror renderer, case 1: the 1971 Northwest Orient Flight 305 hijacking (D.B. Cooper).
 * Reconstruction only: a 1971 airliner cabin, the jet at night in rain with its rear airstair lowered, a night tarmac,
 * and the Columbia River sandbar where ransom money was found in 1980. People are faceless silhouettes (the hijacker was
 * never identified; crew and passengers are not depicted as individuals). Plus flat close-ups: ticket, note, cash,
 * serial numbers, case file.
 */
import * as THREE from 'three';
import type { Shot } from './scene';
import type { Kit } from './motel';

type CamPreset = { from: number[]; to: number[]; look: number[]; look2?: number[]; fov?: number; shake?: number };
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ------------------------------------------------------------------ flat close-ups (shot.photo = 'c_*', flat: true)
export function cooperPaper(K: Kit, kind: string, shot: Shot) {
  const [c, g] = K.mk(560, 680);
  g.fillStyle = '#1a1612'; g.fillRect(0, 0, 560, 680);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${0.08 + (i % 3) * 0.05})`; g.fillRect(0, i * 17, 560, 3); }
  const lamp = (x: number, y: number, r: number) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,225,170,0.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 560, 680); };
  const type = (s: string, x: number, y: number, size = 26, col = '#1c1a18', font = 'Courier New, monospace', w = 600) => { g.fillStyle = col; g.font = `${w} ${size}px ${font}`; g.fillText(s, x, y); };
  if (kind === 'c_ticket') {
    g.save(); g.translate(280, 330); g.rotate(-0.1);
    g.fillStyle = '#efe6d2'; g.fillRect(-230, -130, 460, 260); g.fillStyle = '#b3241c'; g.fillRect(-230, -130, 460, 46);
    type('PASSENGER TICKET', -210, -98, 26, '#f4ecdc', 'Oswald, sans-serif', 700);
    g.setLineDash([6, 6]); g.strokeStyle = '#8a7a6a'; g.lineWidth = 2; g.beginPath(); g.moveTo(130, -84); g.lineTo(130, 130); g.stroke(); g.setLineDash([]);
    type('NAME OF PASSENGER', -210, -50, 14, '#6a5e52'); type('COOPER / DAN', -210, -18, 32);
    type('FROM', -210, 26, 14, '#6a5e52'); type('PORTLAND', -210, 56, 30);
    type('TO', -10, 26, 14, '#6a5e52'); type('SEATTLE', -10, 56, 30);
    type('FLIGHT 305', -210, 104, 22); type('ONE WAY', -10, 104, 22, '#9a1a12');
    type('NOV', 150, -30, 22); type('24', 150, 6, 44, '#1c1a18', 'Courier New, monospace', 700); type('1971', 150, 44, 22);
    g.restore(); lamp(280, 320, 380);
  } else if (kind === 'c_note') {
    g.save(); g.translate(280, 330); g.rotate(0.06);
    g.fillStyle = '#ece6d6'; g.fillRect(-170, -190, 340, 380);
    g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-170, 0); g.lineTo(170, 0); g.stroke(); // fold
    // handwriting, deliberately unreadable except one word (the exact wording differs between accounts)
    g.strokeStyle = '#1e2030'; g.lineWidth = 3.2; g.lineCap = 'round';
    for (let l = 0; l < 6; l++) {
      if (l === 2) continue;
      g.beginPath(); let x = -140; const y = -140 + l * 52;
      g.moveTo(x, y); while (x < 120 - (l % 3) * 30) { x += 9; g.lineTo(x, y + Math.sin(x * 0.7 + l) * 6 - (x % 27 < 4 ? 10 : 0)); } g.stroke();
    }
    g.fillStyle = '#1e2030'; g.font = '700 54px Georgia, serif'; g.textAlign = 'center'; g.fillText('BOMB', 0, -18); g.textAlign = 'left';
    g.restore(); lamp(280, 320, 360);
  } else if (kind === 'c_money') {
    for (let i = 0; i < 7; i++) {
      g.save(); g.translate(150 + (i % 3) * 140, 180 + Math.floor(i / 3) * 170); g.rotate((i % 2 ? 0.12 : -0.1) + i * 0.02);
      for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#7d8f72' : '#8a9c7e'; g.fillRect(-110, -50 - k * 3, 220, 100); }
      g.strokeStyle = '#4a5a42'; g.lineWidth = 3; g.strokeRect(-100, -62, 200, 84);
      g.fillStyle = '#3e4c38'; g.font = '700 30px Georgia, serif'; g.fillText('20', -92, -30); g.fillText('20', 58, 12);
      g.fillStyle = '#c8bfa4'; g.fillRect(-14, -66, 28, 104); // paper band
      g.restore();
    }
    lamp(280, 340, 400);
  } else if (kind === 'c_serial') {
    g.save(); g.translate(280, 320); g.rotate(-0.05);
    g.fillStyle = '#8f9a80'; g.fillRect(-250, -120, 500, 240); // weathered, river-stained bill (illustration, not real currency)
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(70,55,30,${0.15 + (i % 4) * 0.06})`; g.beginPath(); g.ellipse(-230 + (i * 73) % 470, -100 + (i * 41) % 200, 30 + (i % 5) * 12, 18 + (i % 3) * 10, i, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#3e4a36'; g.lineWidth = 4; g.strokeRect(-230, -100, 460, 200);
    g.fillStyle = '#3e4a36'; g.font = '700 54px Georgia, serif'; g.fillText('20', -215, -40); g.fillText('20', 140, 80);
    g.fillStyle = '#2c3a2a'; g.font = '700 34px Courier New, monospace'; g.fillText('L ● ● ● ● ● ● ● A', -150, -50);
    g.strokeStyle = '#c81a1a'; g.lineWidth = 6; g.beginPath(); g.ellipse(-20, -62, 190, 40, 0, 0, Math.PI * 2); g.stroke();
    g.restore();
    g.fillStyle = '#e8e0cc'; g.save(); g.translate(300, 560); g.rotate(0.04); g.fillRect(-180, -40, 360, 80);
    g.fillStyle = '#9a1a12'; g.font = '700 36px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('MATCH', 0, 14); g.restore();
    lamp(280, 320, 400);
  } else if (kind === 'c_file') {
    g.save(); g.translate(280, 340); g.rotate(-0.04);
    g.fillStyle = '#c9a874'; g.fillRect(-220, -250, 440, 500); g.fillStyle = '#b8955f'; g.fillRect(-220, -280, 170, 40);
    type('NORJAK', -180, -160, 64, '#2a2018', 'Oswald, sans-serif', 700);
    type('NORTHWEST ORIENT FLIGHT 305', -180, -110, 20, '#3a3026');
    type('HIJACKING  24 NOV 1971', -180, -80, 20, '#3a3026');
    type('SUBJECT:', -180, -10, 22, '#3a3026'); type('UNIDENTIFIED', -180, 24, 34, '#2a2018', 'Courier New, monospace', 700);
    g.save(); g.translate(0, 140); g.rotate(-0.16); g.strokeStyle = '#a3161a'; g.lineWidth = 6; g.strokeRect(-170, -48, 340, 96);
    type('INACTIVE  2016', -150, 16, 46, '#a3161a', 'Oswald, sans-serif', 700); g.restore();
    g.restore(); lamp(280, 320, 400);
  } else if (kind === 'c_unknown') {
    g.fillStyle = '#d8d2c2'; g.fillRect(70, 60, 420, 560);
    type('UNIDENTIFIED', 120, 120, 44, '#1c1a18', 'Oswald, sans-serif', 700);
    g.fillStyle = '#1a1a1e'; g.beginPath(); g.ellipse(280, 300, 92, 116, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(130, 560); g.quadraticCurveTo(150, 430, 280, 420); g.quadraticCurveTo(410, 430, 430, 560); g.fill();
    g.fillStyle = '#d8d2c2'; g.font = '700 120px Georgia, serif'; g.textAlign = 'center'; g.fillText('?', 280, 340); g.textAlign = 'left';
    type('"DAN COOPER"   1971', 130, 600, 24);
    lamp(280, 320, 400);
  } else if (kind === 'c_briefcase') {
    g.save(); g.translate(280, 360); g.rotate(-0.05);
    g.fillStyle = '#2a1a12'; g.beginPath(); (g as any).roundRect(-220, -130, 440, 260, 16); g.fill();
    g.strokeStyle = '#120a06'; g.lineWidth = 6; g.beginPath(); g.moveTo(-220, -40); g.lineTo(220, -40); g.stroke();
    g.fillStyle = '#9a8a5a'; for (const x of [-140, 140]) g.fillRect(x - 22, -52, 44, 26);
    g.fillStyle = '#1a100a'; g.beginPath(); (g as any).roundRect(-60, -175, 120, 50, 18); g.fill(); g.fillStyle = '#2a1a12'; g.fillRect(-40, -160, 80, 28);
    g.restore(); lamp(280, 340, 360);
  } else if (kind === 'c_film') {
    g.fillStyle = '#0c0c0e'; g.fillRect(60, 0, 440, 680);
    for (let y = 0; y < 680; y += 26) { g.fillStyle = '#2a2a2e'; g.fillRect(72, y + 6, 22, 14); g.fillRect(466, y + 6, 22, 14); }
    for (let i = 0; i < 4; i++) { const y = 30 + i * 165; g.fillStyle = '#c8d0c0'; g.fillRect(110, y, 340, 140); g.fillStyle = '#5a6a52'; g.fillRect(124, y + 14, 312, 112);
      g.fillStyle = '#c8d0c0'; g.font = '700 22px Courier New, monospace'; g.fillText(`L ●●●●●${i + 3}${(i * 7) % 10}A`, 150, y + 52); g.font = '700 40px Georgia, serif'; g.fillText('20', 360, y + 110); }
    lamp(280, 340, 420);
  } else if (kind === 'c_chutes') {
    for (let i = 0; i < 4; i++) { g.save(); g.translate(150 + (i % 2) * 260, 200 + Math.floor(i / 2) * 260); g.rotate((i % 2 ? 0.08 : -0.06));
      g.fillStyle = i < 2 ? '#4a5a3a' : '#5a4a3a'; g.beginPath(); (g as any).roundRect(-100, -90, 200, 180, 20); g.fill();
      g.strokeStyle = '#2a2a22'; g.lineWidth = 8; g.beginPath(); g.moveTo(-70, -90); g.lineTo(-70, 120); g.moveTo(70, -90); g.lineTo(70, 120); g.stroke();
      g.fillStyle = '#b0b0a0'; g.fillRect(-16, -10, 32, 20); g.restore(); }
    type('4', 250, 640, 40, '#e8e0cc', 'Oswald, sans-serif', 700); lamp(280, 340, 420);
  } else if (kind === 'c_orders') {
    g.save(); g.translate(280, 340); g.rotate(0.04); g.fillStyle = '#e8e2c8'; g.fillRect(-200, -260, 400, 520);
    g.strokeStyle = 'rgba(60,80,140,0.3)'; for (let y = -200; y < 260; y += 44) { g.beginPath(); g.moveTo(-200, y); g.lineTo(200, y); g.stroke(); }
    const L = ['BELOW 10,000 FT', 'GEAR DOWN', 'FLAPS 15', 'CABIN', 'UNPRESSURIZED', 'REAR STAIRS'];
    g.fillStyle = '#20243a'; g.font = 'italic 600 34px Georgia, serif'; L.forEach((s, i) => g.fillText(s, -170, -170 + i * 70));
    g.restore(); lamp(280, 320, 400);
  } else if (kind === 'c_light') {
    g.fillStyle = '#16181a'; g.fillRect(0, 0, 560, 680);
    for (let i = 0; i < 12; i++) { const x = 70 + (i % 4) * 110, y = 120 + Math.floor(i / 4) * 150; g.fillStyle = '#26282a'; g.fillRect(x, y, 90, 60); }
    const gr = g.createRadialGradient(280, 420, 0, 280, 420, 200); gr.addColorStop(0, 'rgba(255,170,40,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 560, 680);
    g.fillStyle = '#ffb030'; g.fillRect(170, 380, 220, 80); g.fillStyle = '#3a1a00'; g.font = '700 30px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('AFT STAIR', 280, 432); g.textAlign = 'left';
  } else if (kind === 'c_map') {
    g.fillStyle = '#cfc6a8'; g.fillRect(30, 30, 500, 620);
    g.strokeStyle = '#7a9ab0'; g.lineWidth = 10; g.beginPath(); g.moveTo(30, 470); g.bezierCurveTo(180, 450, 260, 520, 530, 480); g.stroke(); // Columbia River
    g.fillStyle = '#7a9ab0'; g.beginPath(); g.ellipse(210, 110, 40, 70, 0.2, 0, Math.PI * 2); g.fill(); // Puget Sound
    const pt = (x: number, y: number, s: string) => { g.fillStyle = '#1c1a18'; g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill(); type(s, x + 14, y + 8, 22, '#1c1a18', 'Oswald, sans-serif', 600); };
    pt(250, 160, 'SEATTLE'); pt(250, 520, 'PORTLAND');
    g.setLineDash([12, 10]); g.strokeStyle = '#a3161a'; g.lineWidth = 5; g.beginPath(); g.moveTo(250, 160); g.lineTo(285, 640); g.stroke(); g.setLineDash([]);
    type('TO RENO ↓', 300, 630, 22, '#a3161a', 'Oswald, sans-serif', 700);
    const show = (shot as any).x !== false; if (show) { g.strokeStyle = '#a3161a'; g.lineWidth = 7; g.beginPath(); g.moveTo(250, 360); g.lineTo(300, 410); g.moveTo(300, 360); g.lineTo(250, 410); g.stroke(); type('?', 312, 380, 36, '#a3161a', 'Georgia, serif', 700); }
    lamp(280, 320, 420);
  } else if (kind === 'c_placard') {
    g.fillStyle = '#2a2418'; g.fillRect(0, 0, 560, 680); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(60,50,30,${0.3 + (i % 3) * 0.1})`; g.fillRect((i * 97) % 560, (i * 53) % 680, 18, 6); }
    g.save(); g.translate(280, 340); g.rotate(-0.12); g.fillStyle = '#d8d0b4'; g.fillRect(-200, -110, 400, 220);
    g.fillStyle = '#a3161a'; g.fillRect(-200, -110, 400, 40); type('CAUTION', -60, -80, 28, '#f4ecdc', 'Oswald, sans-serif', 700);
    g.fillStyle = '#2a2018'; g.font = '600 24px Oswald, sans-serif'; ['THIS HATCH MUST', 'REMAIN TIGHTLY', 'CLOSED IN FLIGHT'].forEach((s, i) => g.fillText(s, -170, -20 + i * 40));
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(70,55,30,${0.2 + (i % 4) * 0.08})`; g.beginPath(); g.ellipse(-180 + (i * 61) % 360, -90 + (i * 37) % 180, 20, 12, i, 0, Math.PI * 2); g.fill(); }
    g.restore(); lamp(280, 320, 400);
  } else if (kind === 'c_tie') {
    g.fillStyle = '#23314a'; g.fillRect(0, 0, 560, 680); for (let y = 0; y < 680; y += 8) { g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(0, y, 560, 3); }
    g.save(); g.translate(280, 330); g.rotate(0.35); g.fillStyle = '#060608';
    g.beginPath(); g.moveTo(-34, -220); g.lineTo(34, -220); g.lineTo(24, -170); g.lineTo(-24, -170); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-22, -170); g.lineTo(22, -170); g.lineTo(62, 180); g.lineTo(0, 240); g.lineTo(-62, 180); g.closePath(); g.fill();
    g.fillStyle = '#8a8a8a'; g.fillRect(-30, -232, 60, 12); g.fillStyle = '#c8a040'; g.fillRect(-46, -40, 92, 10); g.restore(); lamp(280, 320, 380);
  } else if (kind === 'c_vane') {
    g.fillStyle = '#d8dadc'; g.fillRect(0, 0, 560, 680);
    g.strokeStyle = '#2a2a30'; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 260); g.lineTo(520, 220); g.stroke(); // fuselage underside
    g.beginPath(); g.moveTo(300, 240); g.lineTo(480, 420); g.stroke(); type('AIRSTAIR', 380, 380, 22, '#2a2a30', 'Oswald, sans-serif', 600);
    g.fillStyle = '#a3161a'; g.beginPath(); g.moveTo(250, 245); g.lineTo(300, 240); g.lineTo(280, 300); g.closePath(); g.fill();
    type('"COOPER VANE"', 120, 140, 40, '#a3161a', 'Oswald, sans-serif', 700); type('keeps the stairs shut in flight', 90, 560, 24, '#2a2a30');
    g.strokeStyle = '#4a6a9a'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(60, 300 + i * 30); g.lineTo(240, 290 + i * 20); g.stroke(); }
  }
  K.speckle(g, 560, 680, 3000, kind.length * 29, '#000', 2);
  const v = g.createRadialGradient(280, 340, 160, 280, 340, 460); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.7)'); g.fillStyle = v; g.fillRect(0, 0, 560, 680);
  return c;
}

// ------------------------------------------------------------------ a 1970s three-engine T-tail jet with a ventral rear airstair (nose toward +z)
function jet(K: Kit) {
  const { std, box } = K;
  const g = new THREE.Group();
  const white = std(0xd8dadc, 0.45, { metalness: 0.2 }), steel = std(0x8a9096, 0.35, { metalness: 0.6 }), red = std(0x9a1a16, 0.5), dark = std(0x18181c, 0.6);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 34, 32), white); body.rotation.x = Math.PI / 2; g.add(body);
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 1.92, 34, 32, 1, true, Math.PI * 0.62, Math.PI * 0.76), steel); belly.rotation.x = Math.PI / 2; g.add(belly);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.9, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), white); nose.rotation.x = Math.PI / 2; nose.scale.set(1, 2.2, 1); nose.position.z = 17; g.add(nose);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 7, 32), white); cone.rotation.x = -Math.PI / 2; cone.position.z = -20.5; cone.scale.set(1, 1, 0.75); cone.position.y = 0.35; g.add(cone);
  // cockpit windows and cabin window row (lit)
  const winM = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const w = box(0.04, 0.32, 0.24, winM, s * 1.88, 0.45, 13 - i * 1.02); g.add(w); }
  for (const s of [-1, 1]) g.add(box(0.6, 0.35, 0.6, std(0x0a0c10, 0.1), s * 0.8, 0.9, 19.6));
  // wings (swept), engines at the tail, T-tail
  for (const s of [-1, 1]) {
    const wing = box(15, 0.35, 4.2, white, s * 8.6, -0.8, 0.5); wing.rotation.y = s * 0.45; g.add(wing);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: s < 0 ? 0xff2020 : 0x20ff60 })); tip.position.set(s * 15.6, -0.8, -3.0); g.add(tip);
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.7, 4.2, 20), steel); eng.rotation.x = Math.PI / 2; eng.position.set(s * 2.6, 1.0, -14.5); g.add(eng);
    g.add(box(1.2, 0.3, 1.6, white, s * 1.95, 1.0, -14.5));
  }
  const fin = box(0.35, 6.5, 5.0, red, 0, 4.6, -17.5); fin.rotation.x = -0.35; g.add(fin);
  const stab = box(11, 0.25, 2.6, white, 0, 7.6, -19.6); stab.rotation.y = 0; g.add(stab);
  const center = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.6, 20), steel); center.rotation.x = Math.PI / 2; center.position.set(0, 2.3, -15.6); g.add(center);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff1010 })); beacon.position.set(0, 1.95, 2); g.add(beacon);
  // ventral airstair under the tail: hinged at its front edge, swings down
  const stairs = new THREE.Group(); stairs.position.set(0, -1.55, -15.0); g.add(stairs);
  const ramp = new THREE.Group(); stairs.add(ramp);
  ramp.add(box(1.0, 0.08, 4.0, dark, 0, 0, -2.0));
  for (let i = 0; i < 9; i++) ramp.add(box(0.95, 0.05, 0.12, steel, 0, 0.06, -0.3 - i * 0.42));
  for (const s of [-1, 1]) ramp.add(box(0.05, 0.5, 4.0, steel, s * 0.5, 0.25, -2.0));
  const hatch = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 4.0), new THREE.MeshBasicMaterial({ color: 0x050505 })); hatch.rotation.x = Math.PI / 2; hatch.position.set(0, 0.02, -2.0); stairs.add(hatch);
  const glow = new THREE.PointLight(0xffd0a0, 0, 8, 1.6); glow.position.set(0, -0.6, -1.2); stairs.add(glow);
  return { g, ramp, hatch, glow, beacon };
}

export function makeCooperSets(K: Kit) {
  const { std, box, person, canvasTex } = K;

  // ---------------------------------------------------------------- the cabin, 1971 (aisle along z: front z=0, rear z=-22)
  class Cabin {
    scene = new THREE.Scene(); cams: Record<string, CamPreset> = {};
    pax: THREE.Group[] = []; cooper: THREE.Group; attendant: THREE.Group; doorGlow: THREE.Mesh; rearLight: THREE.PointLight; lights: THREE.PointLight[] = [];
    rain: THREE.Points; dust: (t: number) => void; strips: THREE.MeshBasicMaterial;
    constructor() {
      const s = this.scene; s.background = new THREE.Color(0); s.fog = new THREE.FogExp2(0x0a0908, 0.07);
      s.add(new THREE.AmbientLight(0x404048, 0.55));
      const wallM = std(0xd8d0c0, 0.8), floorM = std(0x3a2c26, 0.95), seatM = std(0x23314a, 0.95), seatTop = std(0xcfc7b4, 0.9);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 26), floorM); fl.rotation.x = -Math.PI / 2; fl.position.z = -11; s.add(fl);
      const aisle = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 26), std(0x5a2a22, 0.95)); aisle.rotation.x = -Math.PI / 2; aisle.position.set(0, 0.005, -11); s.add(aisle);
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 26, 32, 1, true, Math.PI * 0.18, Math.PI * 1.64), std(0xd8d0c0, 0.85, { side: THREE.BackSide }));
      shell.rotation.x = Math.PI / 2; shell.rotation.y = Math.PI; shell.position.set(0, 0.55, -11); s.add(shell);
      s.add(box(3.6, 0.08, 26, std(0xd8d0c0, 0.9), 0, 2.2, -11)); // ceiling
      // overhead bins, light strips
      for (const sx of [-1, 1]) { const bin = box(0.7, 0.36, 26, std(0xe4ddcc, 0.7), sx * 1.15, 1.95, -11); s.add(bin); }
      this.strips = new THREE.MeshBasicMaterial({ color: 0xfff0d0 });
      for (const sx of [-1, 1]) s.add(box(0.06, 0.04, 25, this.strips, sx * 0.8, 1.78, -11));
      // windows: dark night outside
      const winM = new THREE.MeshBasicMaterial({ color: 0x0c1220 });
      for (const sx of [-1, 1]) for (let i = 0; i < 24; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.34), winM); w.position.set(sx * 1.66, 1.25, -0.6 - i * 0.9); w.rotation.y = -sx * Math.PI / 2 * 0.86; s.add(w); }
      // seats: rows of three each side
      const r = (n: number) => (Math.sin(n * 91.7) * 0.5 + 0.5);
      for (let row = 0; row < 24; row++) {
        const z = -0.8 - row * 0.9;
        for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
          const x = sx * (0.52 + k * 0.48);
          s.add(box(0.44, 0.12, 0.46, seatM, x, 0.45, z), box(0.44, 0.7, 0.1, seatM, x, 0.85, z - 0.22), box(0.44, 0.12, 0.11, seatTop, x, 1.24, z - 0.22));
          const id = row * 6 + (sx > 0 ? 3 : 0) + k;
          if (row < 20 && r(id) > 0.58) { const p = person(true, [0x2a2a32, 0x3a3028, 0x283040, 0x403a30][id % 4], id); p.position.set(x, 0.0, z + 0.05); p.scale.setScalar(0.92); s.add(p); this.pax.push(p); }
        }
      }
      // the hijacker: rear rows, right side, dark business suit; face never lit
      this.cooper = person(true, 0x111216, 1971); this.cooper.position.set(1.0, 0, -19.75); this.cooper.scale.setScalar(0.95); s.add(this.cooper);
      const tie = box(0.05, 0.32, 0.02, std(0x050506, 0.6), 0, 1.02, 0.14); this.cooper.add(tie);
      const brief = box(0.42, 0.3, 0.1, std(0x2a1a12, 0.5), 0.0, 0.62, 0.42); this.cooper.add(brief);
      // flight attendant (standing in the aisle beside him)
      this.attendant = person(false, 0x2a3a5a, 305); this.attendant.position.set(0.05, 0, -19.2); this.attendant.rotation.y = -Math.PI / 2 + 0.3; s.add(this.attendant);
      // rear bulkhead with the aft exit
      s.add(box(3.6, 2.4, 0.1, wallM, 0, 1.2, -22.4));
      this.doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.85), new THREE.MeshBasicMaterial({ color: 0x0a0a0c })); this.doorGlow.position.set(0, 0.95, -22.33); s.add(this.doorGlow);
      s.add(box(0.85, 0.06, 0.06, std(0x9a9a9a, 0.3, { metalness: 0.7 }), 0, 1.9, -22.3));
      this.rearLight = new THREE.PointLight(0xff3020, 0, 5, 1.5); this.rearLight.position.set(0, 1.0, -21.6); s.add(this.rearLight);
      for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffe2b8, 4, 6, 1.6); l.position.set(0, 1.75, -1.5 - i * 3.6); s.add(l); this.lights.push(l); }
      // rain/wind particles blowing in through the open rear exit
      const n = 500, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (r(i) - 0.5) * 1.6; pos[i * 3 + 1] = r(i + 7) * 2.0; pos[i * 3 + 2] = -22.3 + r(i + 13) * 6; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.rain = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xb8c4d0, size: 0.025, transparent: true, opacity: 0.6 })); s.add(this.rain);
      this.dust = K.dust(s, 300, [3, 2, 20], new THREE.Vector3(0, 1.2, -11), 71);
      this.cams = {
        aisle: { from: [0, 1.55, -4], to: [0, 1.55, -12], look: [0.5, 1.0, -20], fov: 50, shake: 0.6 },
        seat: { from: [0.15, 1.85, -18.3], to: [0.25, 1.8, -18.7], look: [1.0, 1.1, -19.75], fov: 46, shake: 0.4 },
        over: { from: [0.35, 1.75, -18.0], to: [0.3, 1.7, -18.35], look: [0.2, 1.3, -19.4], fov: 46, shake: 0.4 },
        rear: { from: [0, 1.5, -15], to: [0, 1.45, -18.5], look: [0, 1.0, -22.4], fov: 46, shake: 0.9 },
        empty: { from: [0.2, 1.6, -21.2], to: [0.2, 1.6, -20.0], look: [0, 1.1, -2], fov: 52, shake: 0.5 },
      };
    }
    update(t: number, u: number, shot: Shot) {
      const empty = !!shot.empty; this.pax.forEach((p) => (p.visible = !empty));
      this.cooper.visible = !shot.gone; this.attendant.visible = !!shot.attendant;
      const open = !!shot.open; const fl = 0.9 + 0.1 * K.noise1(t * 14, 2) - (open && K.noise1(t * 2, 9) > 0.7 ? 0.5 : 0);
      this.lights.forEach((l) => (l.intensity = (empty ? 2.2 : 4) * fl)); this.strips.color.setScalar(fl * (empty ? 0.6 : 1));
      (this.doorGlow.material as THREE.MeshBasicMaterial).color.set(open ? 0x1a2230 : 0x0a0a0c);
      this.rearLight.intensity = open ? 6 * (0.5 + 0.5 * Math.sin(t * 6)) : 0;
      this.rain.visible = open;
      if (open) { const p = this.rain.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { let z = p.getZ(i) + 0.12; if (z > -16) z = -22.3; p.setZ(i, z); } p.needsUpdate = true; }
      this.dust(t);
    }
  }

  // ---------------------------------------------------------------- the jet at night, in rain, over cloud
  class Sky {
    scene = new THREE.Scene(); cams: Record<string, CamPreset> = {}; j: ReturnType<typeof jet>; fig: THREE.Group; rain: THREE.LineSegments; clouds: THREE.Sprite[] = []; hemi: THREE.HemisphereLight;
    constructor() {
      const s = this.scene; s.background = new THREE.Color(0x0a0e16); s.fog = new THREE.FogExp2(0x0c1018, 0.012);
      this.hemi = new THREE.HemisphereLight(0x4a5a78, 0x0a0a10, 0.9); s.add(this.hemi);
      const moonish = new THREE.DirectionalLight(0x8090b0, 0.9); moonish.position.set(-20, 30, 10); s.add(moonish);
      this.j = jet(K); s.add(this.j.g);
      const fill = new THREE.PointLight(0xffd8a8, 30, 18, 1.4); fill.position.set(0, -4, -12); s.add(fill);
      // the hijacker on the stairs (silhouette), only when shot.figure
      this.fig = person(false, 0x0c0c0e, 1971); this.fig.scale.setScalar(1.0); s.add(this.fig);
      // cloud deck below and drifting puffs
      const [c, g] = K.mk(256, 256); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      const tex = canvasTex(c);
      for (let i = 0; i < 70; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x5a6478, transparent: true, opacity: 0.35, depthWrite: false }));
        sp.position.set((Math.sin(i * 12.9) * 0.5) * 120, -14 + Math.sin(i * 3.1) * 4 + (i % 5 === 0 ? 10 : 0), -60 + (i * 37) % 140); sp.scale.setScalar(26 + (i % 7) * 6); s.add(sp); this.clouds.push(sp);
      }
      // rain streaks
      const n = 1400, pos = new Float32Array(n * 6);
      for (let i = 0; i < n; i++) { const x = (Math.sin(i * 7.3) * 0.5) * 60, y = (Math.sin(i * 3.7) * 0.5 + 0.5) * 30 - 12, z = (Math.sin(i * 1.9) * 0.5) * 80; pos.set([x, y, z, x, y - 0.9, z + 0.5], i * 6); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x8a98b0, transparent: true, opacity: 0.35 })); s.add(this.rain);
      this.cams = {
        side: { from: [-44, 7, 22], to: [-42, 6, 12], look: [0, 0, -2], look2: [0, 0, -6], fov: 40, shake: 0.6 },
        tail: { from: [-7, -4.5, -8], to: [-6.2, -4.2, -11], look: [0, -2.6, -17], fov: 44, shake: 0.9 },
        below: { from: [6, -14, -4], to: [5, -13, -10], look: [0, -2, -16], fov: 50, shake: 0.6 },
        stairs: { from: [-2.2, -3.8, -12.5], to: [-1.9, -3.6, -13.6], look: [0, -3.4, -18], fov: 48, shake: 1.2 },
      };
    }
    update(t: number, u: number, shot: Shot) {
      const down = shot.stairs ? 1 : 0; this.j.ramp.rotation.x = -0.55 * down; this.j.glow.intensity = shot.stairs ? 14 : 0;
      (this.j.beacon.material as THREE.MeshBasicMaterial).color.set(Math.sin(t * 5) > 0.6 ? 0xff2020 : 0x220000);
      // flying: clouds and rain stream backwards (plane holds still)
      this.clouds.forEach((c, i) => { c.position.z -= 0.9; if (c.position.z < -80) c.position.z += 160; c.material.opacity = 0.28 + 0.1 * Math.sin(i + t * 0.3); });
      const p = this.rain.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i += 2) { let y = p.getY(i) - 0.8, z = p.getZ(i) - 1.6; if (y < -14) y += 30; if (z < -40) z += 80; p.setY(i, y); p.setZ(i, z); p.setY(i + 1, y - 0.9); p.setZ(i + 1, z + 0.5); }
      p.needsUpdate = true;
      this.fig.visible = !!shot.figure;
      if (shot.figure) {
        // stand at the bottom of the stairs, then drop away behind and below
        const fall = shot.jump ? clamp((u - 0.35) / 0.65) : 0;
        this.fig.position.set(0.05 * fall, -3.4 - fall * fall * 16, -18.6 - fall * 9); this.fig.rotation.set(fall * 1.4, Math.PI, fall * 0.6);
      }
    }
  }

  // ---------------------------------------------------------------- the tarmac at night (the jet parked away from the terminal)
  class Tarmac {
    scene = new THREE.Scene(); cams: Record<string, CamPreset> = {}; walkers: THREE.Group[] = [];
    constructor() {
      const s = this.scene; s.background = new THREE.Color(0x0b0c12); s.fog = new THREE.FogExp2(0x101218, 0.02);
      s.add(new THREE.HemisphereLight(0x3a4058, 0x0a0806, 0.8));
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), std(0x18181a, 0.35, { metalness: 0.25 })); ground.rotation.x = -Math.PI / 2; s.add(ground);
      for (let i = 0; i < 40; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x3a6aff : 0xffe0a0 })); l.position.set(-14 + (i % 2) * 28, 0.1, 40 - i * 4); s.add(l); }
      const j = jet(K); j.g.position.set(0, 3.1, 0); j.g.rotation.y = 0.5; s.add(j.g); j.ramp.rotation.x = -0.55;
      for (const [x, z] of [[-20, 14], [14, 18], [-6, -26]]) { const f = new THREE.SpotLight(0xffd8a0, 900, 80, 0.5, 0.6, 1.2); f.position.set(x, 14, z); f.target.position.set(0, 3, -4); s.add(f, f.target); }
      for (const [x, z] of [[-18, 10], [16, -14], [-10, -30]]) { s.add(box(0.25, 12, 0.25, std(0x333333, 0.6), x, 6, z)); const sl = new THREE.PointLight(0xffb060, 160, 45, 1.3); sl.position.set(x, 11.5, z); s.add(sl); s.add(box(1.2, 0.3, 0.6, new THREE.MeshBasicMaterial({ color: 0xffc070 }), x, 11.9, z)); }
      const truck = new THREE.Group(); truck.position.set(9, 0, 8); truck.rotation.y = -0.8; s.add(truck);
      truck.add(box(2.4, 2.2, 6, std(0xd8d0b0, 0.6), 0, 1.4, 0), box(2.4, 1.6, 2, std(0x8a1a14, 0.6), 0, 1.1, 4));
      for (let i = 0; i < 9; i++) { const p = person(false, [0x2a2a32, 0x3a3028, 0x283040][i % 3], 50 + i); p.position.set(-2 - i * 1.3, 0, -9 + i * 2.2); p.rotation.y = -2.2; s.add(p); this.walkers.push(p); }
      this.cams = {
        wide: { from: [-46, 9, 40], to: [-41, 8, 34], look: [0, 3, -6], fov: 44, shake: 0.4 },
        walk: { from: [-16, 1.6, 12], to: [-15, 1.6, 9.5], look: [-6, 1.6, -2], fov: 46, shake: 0.6 },
      };
    }
    update(t: number, u: number) { this.walkers.forEach((p, i) => { p.position.x = -2 - i * 1.3 - u * 4; p.position.z = -9 + i * 2.2 + u * 5; p.position.y = Math.abs(Math.sin(t * 6 + i)) * 0.03; }); }
  }

  // ---------------------------------------------------------------- the Columbia River sandbar, 1980 (overcast day)
  class River {
    scene = new THREE.Scene(); cams: Record<string, CamPreset> = {}; kid: THREE.Group; bundles: THREE.Group;
    constructor() {
      const s = this.scene; s.background = new THREE.Color(0x8a9098); s.fog = new THREE.FogExp2(0x8a9098, 0.018);
      s.add(new THREE.HemisphereLight(0xc8ccd4, 0x3a3428, 1.6)); const sun = new THREE.DirectionalLight(0xfff0e0, 1.2); sun.position.set(-10, 20, 8); s.add(sun);
      const [c, g] = K.mk(512, 512); g.fillStyle = '#9a8a6c'; g.fillRect(0, 0, 512, 512); K.speckle(g, 512, 512, 9000, 5, '#5a4c38', 2); K.speckle(g, 512, 512, 4000, 9, '#c8b894', 2);
      const sand = new THREE.Mesh(new THREE.PlaneGeometry(120, 60, 60, 30), std(0xffffff, 1, { map: canvasTex(c, true, [20, 10]) }));
      const sp = sand.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.sin(sp.getX(i) * 0.3) * 0.15 + Math.cos(sp.getY(i) * 0.5) * 0.1); sand.geometry.computeVertexNormals();
      sand.rotation.x = -Math.PI / 2; sand.position.z = 10; s.add(sand);
      const water = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), std(0x4a5a64, 0.15, { metalness: 0.5 })); water.rotation.x = -Math.PI / 2; water.position.set(0, -0.05, -110); s.add(water);
      for (let i = 0; i < 60; i++) { const tr = new THREE.Mesh(new THREE.ConeGeometry(2 + (i % 3), 9 + (i % 5) * 2, 8), std(0x1e2a22, 1)); tr.position.set(-150 + i * 5.2, 4.5, -200 - (i % 4) * 6); s.add(tr); }
      // the boy, kneeling, digging (child-sized silhouette, back to camera)
      this.kid = person(true, 0x3a4a2a, 1980); this.kid.scale.setScalar(0.62); this.kid.position.set(0.2, 0, 0.6); this.kid.rotation.y = Math.PI * 0.95; s.add(this.kid);
      this.bundles = new THREE.Group(); this.bundles.position.set(0.1, 0, -0.1); s.add(this.bundles);
      for (let i = 0; i < 3; i++) { const b = box(0.16, 0.05, 0.07, std(0x5a6248, 1), (i - 1) * 0.12, 0.05, (i % 2) * 0.05); b.rotation.y = i * 0.5; this.bundles.add(b); b.add(box(0.02, 0.055, 0.075, std(0xb8a888, 1), 0, 0, 0)); }
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.35, 20), std(0x4a3e2e, 1)); hole.rotation.x = -Math.PI / 2; hole.position.set(0.1, 0.045, -0.05); s.add(hole);
      this.cams = {
        wide: { from: [-6, 2.2, 7], to: [-5, 2.0, 5.5], look: [0, 0.4, 0], look2: [0.1, 0.2, -0.1], fov: 42, shake: 0.5 },
        close: { from: [0.55, 0.65, 0.55], to: [0.4, 0.5, 0.35], look: [0.1, 0.02, -0.1], fov: 40, shake: 0.4 },
        river: { from: [2, 1.6, 4], to: [3, 1.6, 2], look: [-6, 1.0, -60], fov: 48, shake: 0.4 },
      };
    }
    update(_t: number, _u: number, shot: Shot) { this.kid.visible = !shot.nokid; }
  }

  // ---------------------------------------------------------------- southwest Washington forest (the search, the 1978 find)
  class Forest {
    scene = new THREE.Scene(); cams: Record<string, CamPreset> = {}; searchers: THREE.Group[] = []; hunter: THREE.Group; sign: THREE.Mesh; fog: (t: number) => void;
    constructor() {
      const s = this.scene; s.background = new THREE.Color(0x6a7270); s.fog = new THREE.FogExp2(0x6a7270, 0.045);
      s.add(new THREE.HemisphereLight(0xb8c0bc, 0x2a2a1e, 1.4)); const sun = new THREE.DirectionalLight(0xe8ecf0, 0.9); sun.position.set(-8, 20, 6); s.add(sun);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), std(0xffffff, 1, { map: canvasTex(K.grassTex(19), true, [40, 40]) })); ground.rotation.x = -Math.PI / 2; s.add(ground);
      const bark = std(0x3a2c22, 1), needles = std(0x1c2c20, 1), needles2 = std(0x243826, 1);
      for (let i = 0; i < 260; i++) {
        const x = Math.sin(i * 12.9898) * 43758 % 1 * 90 - 45, z = Math.sin(i * 78.233) * 12543 % 1 * 90 - 60;
        if (Math.abs(x) < 2.2 && z > -14 && z < 8) continue; // a clearing down the middle
        const h = 9 + (i % 7) * 1.6; const tr = new THREE.Group(); tr.position.set(x, 0, z); s.add(tr);
        tr.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, h * 0.4, 6), bark)); (tr.children[0] as THREE.Mesh).position.y = h * 0.2;
        for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.8 - k * 0.45, h * 0.38, 8), k % 2 ? needles2 : needles); c.position.y = h * (0.35 + k * 0.2); tr.add(c); }
      }
      for (let i = 0; i < 40; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.6, 6), needles2); f.position.set(Math.sin(i * 4.1) * 3, 0.3, -12 + i * 0.5); s.add(f); } // ferns / undergrowth
      for (let i = 0; i < 7; i++) { const p = person(false, [0x5a4a2a, 0x3a4a2a, 0x6a2a1a][i % 3], 70 + i); p.position.set(-6 + i * 2, 0, -6 - (i % 2) * 2); s.add(p); this.searchers.push(p); }
      this.hunter = person(false, 0x6a3a1a, 1978); this.hunter.position.set(0.6, 0, -2.2); this.hunter.rotation.y = 0.4; s.add(this.hunter);
      const [pc] = K.mk(256, 140); const pg = pc.getContext('2d')!; pg.fillStyle = '#d8d0b4'; pg.fillRect(0, 0, 256, 140); pg.fillStyle = '#a3161a'; pg.fillRect(0, 0, 256, 28); pg.fillStyle = '#2a2018'; for (let i = 0; i < 3; i++) pg.fillRect(20, 44 + i * 28, 200 - i * 30, 10);
      this.sign = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.17), new THREE.MeshStandardMaterial({ map: canvasTex(pc), roughness: 0.8 })); this.sign.rotation.set(-Math.PI / 2, 0, 0.5); this.sign.position.set(0.1, 0.03, -3); s.add(this.sign);
      this.fog = K.fogSprites(s, 20, [-20, 20, -40, 10], [0.5, 4], 33, 0.18, 0xb0b8b4);
      this.cams = {
        search: { from: [0, 1.7, 8], to: [0, 1.7, 4], look: [0, 1.4, -10], fov: 50, shake: 0.9 },
        canopy: { from: [0, 1.4, 0], to: [0, 1.4, -1], look: [0.5, 14, -6], fov: 60, shake: 0.4 },
        hunter: { from: [-2.5, 1.6, 1.5], to: [-2.0, 1.5, 0.4], look: [0.3, 0.4, -2.8], fov: 46, shake: 0.6 },
        sign: { from: [0.35, 0.8, -2.3], to: [0.25, 0.6, -2.6], look: [0.1, 0.03, -3], fov: 40, shake: 0.3 },
      };
    }
    update(t: number, u: number, shot: Shot) {
      this.searchers.forEach((p, i) => { p.visible = !!shot.searchers; p.position.z = -6 - (i % 2) * 2 + u * 3; p.position.y = Math.abs(Math.sin(t * 5 + i)) * 0.03; });
      this.hunter.visible = !!shot.hunter; this.sign.visible = !!shot.sign; this.fog(t);
    }
  }

  return { cabin: new Cabin(), sky: new Sky(), tarmac: new Tarmac(), river: new River(), forest: new Forest() };
}
