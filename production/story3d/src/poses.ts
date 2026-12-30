// Procedural poses (loops) and one-shot actions. Angles in radians, see Character.apply.
import { ZERO, Pose, Expr } from './character';
import { clamp, easeOut, easeInOut, lerp } from './util';

type P = Partial<Pose>;
const S = Math.sin, PI = Math.PI;
const mk = (p: P): Pose => ({ ...ZERO, ...p });

/** One-shot actions: duration and the loop pose they settle into. */
export const ACTIONS: Record<string, { d: number; then: string }> = {
  punch: { d: 0.38, then: 'ready' }, kick: { d: 0.5, then: 'ready' }, dodge: { d: 0.5, then: 'ready' },
  block: { d: 0.3, then: 'guard' }, hurt: { d: 0.45, then: 'ready' }, shove: { d: 0.45, then: 'idle' },
  fall: { d: 0.75, then: 'down' }, getup: { d: 0.9, then: 'ready' }, jump: { d: 0.6, then: 'run' },
  land: { d: 0.55, then: 'ready' }, windup: { d: 0.5, then: 'windheld' }, armwin: { d: 0.3, then: 'armwon' },
  armlose: { d: 0.3, then: 'armlost' },
  // football
  pass: { d: 0.45, then: 'jog' }, shoot: { d: 0.55, then: 'jog' }, chip: { d: 0.55, then: 'jog' },
  header: { d: 0.7, then: 'jog' }, slide: { d: 0.9, then: 'jog' }, dive: { d: 0.9, then: 'gkdown' },
  diver: { d: 0.9, then: 'gkdown' }, throwball: { d: 0.6, then: 'jog' }, kneeslide: { d: 1.0, then: 'celebrate' },
  tumble: { d: 0.8, then: 'hurtground' }, whistle: { d: 0.8, then: 'idle' }, trip: { d: 0.7, then: 'down' },
  // superhero
  takeoff: { d: 0.6, then: 'hover' }, zapcast: { d: 0.4, then: 'beam' }, toss: { d: 0.5, then: 'idle' }, grab: { d: 0.4, then: 'hold' },
};

export const DEFAULT_EXPR: Record<string, Expr> = {
  idle: 'neutral', ready: 'determined', guard: 'determined', walk: 'neutral', run: 'determined', shock: 'shock',
  sad: 'sad', laugh: 'laugh', flex: 'smirk', point: 'determined', cheer: 'laugh', power: 'determined',
  pushup: 'determined', armwrestle: 'angry', kneel: 'pain', scared: 'shock', clap: 'smirk', down: 'dizzy',
  drain: 'smirk', punch: 'angry', kick: 'angry', dodge: 'determined', block: 'determined', hurt: 'pain',
  shove: 'angry', fall: 'pain', getup: 'determined', jump: 'determined', land: 'determined', windup: 'angry',
  windheld: 'angry', armwin: 'happy', jog: 'determined', sprint: 'determined', pass: 'determined', shoot: 'angry', chip: 'determined',
  header: 'determined', slide: 'angry', dive: 'determined', diver: 'determined', gkready: 'determined', gkdown: 'determined', gkhold: 'happy',
  throwball: 'determined', kneeslide: 'laugh', celebrate: 'laugh', despair: 'sad', hipshands: 'sad', limp: 'pain', push: 'pain', carry: 'determined',
  sit: 'neutral', sitsad: 'sad', ride: 'laugh', shake: 'happy', shout: 'angry', notebook: 'determined', tumble: 'pain', hurtground: 'pain',
  whistle: 'determined', wave: 'happy', dance: 'laugh', cry: 'happy', trip: 'pain', hug: 'happy', dribble: 'determined', walk2: 'neutral', armwon: 'happy', armlose: 'pain', armlost: 'shock',
  fly: 'determined', hover: 'smirk', heropose: 'smirk', lift: 'determined', shrug: 'neutral', facepalm: 'sad', beam: 'angry', sneak: 'determined',
  drive: 'determined', hold: 'happy', eat: 'happy', think: 'neutral', phone: 'neutral', cower: 'shock', struggle: 'pain', takeoff: 'determined', zapcast: 'angry', toss: 'determined', grab: 'determined', proud: 'happy',
};

const guardArms: P = { lArmF: 1.05, lArmOut: 0.2, lElbow: 2.0, rArmF: 1.15, rArmOut: 0.2, rElbow: 2.05, lArmTw: -0.3, rArmTw: -0.3 };
const stance = (g: number): P => ({ ...guardArms, lLegF: 0.25, rLegF: -0.2, lKnee: 0.35, rKnee: 0.3, lLegOut: 0.12, rLegOut: 0.12, hipY: -0.06 + S(g * 7) * 0.015, spine: 0.12, twist: 0.25, headY: -0.2 });

/** Looping pose at global time g (seconds), t = seconds since this pose began. */
export function loopPose(name: string, t: number, g: number): Pose {
  switch (name) {
    case 'ready': return mk(stance(g));
    case 'guard': return mk({ ...stance(g), lArmF: 1.5, rArmF: 1.55, lElbow: 2.3, rElbow: 2.3, lArmOut: 0.35, rArmOut: 0.35, spine: 0.25, headX: 0.15 });
    case 'walk': {
      const w = g * 2 * PI * 1.7;
      return mk({ lLegF: S(w) * 0.5, rLegF: -S(w) * 0.5, lKnee: Math.max(0, -S(w + 0.9)) * 0.7 + 0.08, rKnee: Math.max(0, S(w + 0.9)) * 0.7 + 0.08,
        lArmF: -S(w) * 0.45, rArmF: S(w) * 0.45, lElbow: 0.35, rElbow: 0.35, lArmOut: 0.12, rArmOut: 0.12, hipY: -Math.abs(S(w)) * 0.03, spine: 0.06, twist: S(w) * 0.08 });
    }
    case 'run': {
      const w = g * 2 * PI * 2.7;
      return mk({ lLegF: S(w) * 0.95, rLegF: -S(w) * 0.95, lKnee: Math.max(0, -S(w + 1.1)) * 1.5 + 0.25, rKnee: Math.max(0, S(w + 1.1)) * 1.5 + 0.25,
        lArmF: -S(w) * 0.9, rArmF: S(w) * 0.9, lElbow: 1.5, rElbow: 1.5, lArmOut: 0.15, rArmOut: 0.15, lift: Math.abs(S(w)) * 0.09, hipY: -0.06, spine: 0.32, twist: S(w) * 0.12, headX: -0.15 });
    }
    case 'shock': {
      const j = Math.max(0, S(clamp(t / 0.35) * PI)) * 0.15;
      return mk({ lArmF: 0.7, rArmF: 0.7, lArmOut: 0.75, rArmOut: 0.75, lElbow: 1.5, rElbow: 1.5, lArmTw: -0.8, rArmTw: -0.8, spine: -0.18, headX: -0.1, lift: j, lLegOut: 0.1, rLegOut: 0.1, hipY: S(g * 30) * 0.004 });
    }
    case 'scared': return mk({ lArmF: 1.1, rArmF: 1.0, lElbow: 2.0, rElbow: 2.1, lArmOut: 0.3, rArmOut: 0.3, spine: -0.2, headX: 0.15, headY: 0.3, hipY: -0.12, lKnee: 0.4, rKnee: 0.4, lLegF: 0.2, rLegF: 0.2, roll: S(g * 25) * 0.01 });
    case 'sad': return mk({ spine: 0.28, headX: 0.45, lArmOut: 0.05, rArmOut: 0.05, lElbow: 0.1, rElbow: 0.1, hipY: -0.02 + S(g * 1.5) * 0.008 });
    case 'laugh': {
      const b = S(g * 18);
      return mk({ spine: -0.22 + b * 0.05, headX: -0.35 + b * 0.06, lArmF: 0.45, rArmF: 0.4, lElbow: 1.7, rElbow: 1.6, lArmOut: 0.25, rArmOut: 0.3, hipY: b * 0.015, lLegOut: 0.1, rLegOut: 0.1 });
    }
    case 'flex': {
      const b = S(g * 4) * 0.08;
      return mk({ lArmOut: 1.45, rArmOut: 1.45, lArmTw: -1.5, rArmTw: -1.5, lElbow: 1.9 + b, rElbow: 1.9 - b, spine: -0.05, headX: -0.1, lLegOut: 0.16, rLegOut: 0.16, hipY: -0.03 });
    }
    case 'point': return mk({ rArmF: 1.45, rArmOut: 0.15, rElbow: 0.05, lArmOut: 0.12, lElbow: 0.2, spine: 0.08, twist: -0.25, headY: 0.2, lLegF: 0.2, rLegF: -0.15 });
    case 'cheer': {
      const b = Math.abs(S(g * 6.5));
      return mk({ lArmF: 2.6, rArmF: 2.6, lArmOut: 0.45, rArmOut: 0.45, lElbow: 0.3, rElbow: 0.3, lift: b * 0.18, lKnee: (1 - b) * 0.4, rKnee: (1 - b) * 0.4, hipY: -(1 - b) * 0.08, headX: -0.2 });
    }
    case 'power': {
      const b = S(g * 3) * 0.03;
      return mk({ lArmF: 0.25, rArmF: 0.25, lArmOut: 0.75, rArmOut: 0.75, lElbow: 0.5, rElbow: 0.5, spine: -0.08, headX: -0.15, lLegOut: 0.2, rLegOut: 0.2, lift: 0.04 + b, hipY: -0.03 });
    }
    case 'pushup': {
      const c = (S(g * 2 * PI * 0.9) + 1) / 2; // 0 up .. 1 down
      return mk({ pitch: PI / 2 - 0.42 + c * 0.16, lift: 0.08, lArmF: PI / 2 - 0.3 + c * 0.2, rArmF: PI / 2 - 0.3 + c * 0.2, lElbow: c * 1.3, rElbow: c * 1.3, lArmOut: 0.3, rArmOut: 0.3, headX: -0.7, lLegF: -0.05, rLegF: -0.05 });
    }
    case 'armwrestle': return mk({ spine: 0.55, rArmF: 1.1, rElbow: 1.5, rArmOut: -0.25, lArmF: 0.5, lElbow: 0.8, lArmOut: 0.3, lLegF: 0.3, rLegF: -0.3, lKnee: 0.3, rKnee: 0.2, hipY: -0.05, headX: -0.4, roll: S(g * 28) * 0.012 });
    case 'armwon': return mk({ spine: 0.5, rArmF: 1.2, rElbow: 0.9, rArmOut: 0.45, lArmF: 0.5, lElbow: 0.8, lArmOut: 0.3, lLegF: 0.3, rLegF: -0.3, headX: -0.3 });
    case 'armlost': return mk({ spine: 0.4, rArmF: 1.0, rElbow: 1.3, rArmOut: -0.9, lArmF: 0.3, lElbow: 0.5, lArmOut: 0.3, lLegF: 0.3, rLegF: -0.3, headX: -0.1 });
    case 'kneel': return mk({ hipY: -0.42, lLegF: 1.55, lKnee: 1.6, rLegF: -0.2, rKnee: 1.75, spine: 0.25, headX: 0.25, lArmF: 0.6, lElbow: 0.9, rArmOut: 0.2 });
    case 'clap': {
      const c = Math.abs(S(g * 2 * PI * 2.2));
      return mk({ lArmF: 1.2, rArmF: 1.2, lArmOut: -0.05 + c * 0.35, rArmOut: -0.05 + c * 0.35, lElbow: 0.9, rElbow: 0.9, spine: 0.04 });
    }
    case 'down': return mk({ pitch: -PI / 2 + 0.05, lift: 0.14, lArmOut: 1.0, rArmOut: 1.3, lElbow: 0.5, rElbow: 0.3, lLegOut: 0.2, rLegOut: 0.3, lKnee: 0.4, headY: 0.4, headZ: 0.2 });
    case 'drain': return mk({ rArmF: 1.4, rElbow: 0.15, rArmOut: 0.1, lArmOut: 0.1, lElbow: 0.3, spine: 0.06, headX: 0.05, lLegF: 0.2, rLegF: -0.1 });
    case 'windheld': return mk({ ...stance(g), rArmF: -0.7, rElbow: 1.8, rArmOut: 0.6, twist: -0.65, spine: -0.05, roll: S(g * 22) * 0.01 });
    case 'jog': {
      const w = g * 2 * PI * 2.0;
      return mk({ lLegF: S(w) * 0.55, rLegF: -S(w) * 0.55, lKnee: Math.max(0, -S(w + 1)) * 0.9 + 0.15, rKnee: Math.max(0, S(w + 1)) * 0.9 + 0.15,
        lArmF: -S(w) * 0.5, rArmF: S(w) * 0.5, lElbow: 1.2, rElbow: 1.2, lArmOut: 0.12, rArmOut: 0.12, lift: Math.abs(S(w)) * 0.04, hipY: -0.03, spine: 0.14, twist: S(w) * 0.08 });
    }
    case 'sprint': case 'dribble': {
      const w = g * 2 * PI * (name === 'sprint' ? 3.2 : 2.6);
      return mk({ lLegF: S(w) * 1.15, rLegF: -S(w) * 1.15, lKnee: Math.max(0, -S(w + 1.1)) * 1.8 + 0.3, rKnee: Math.max(0, S(w + 1.1)) * 1.8 + 0.3,
        lArmF: -S(w) * 1.1, rArmF: S(w) * 1.1, lElbow: 1.6, rElbow: 1.6, lArmOut: 0.12, rArmOut: 0.12, lift: Math.abs(S(w)) * 0.12, hipY: -0.08, spine: name === 'sprint' ? 0.42 : 0.3, twist: S(w) * 0.14, headX: -0.25 });
    }
    case 'walk2': {
      const w = g * 2 * PI * 1.4;
      return mk({ lLegF: S(w) * 0.42, rLegF: -S(w) * 0.42, lKnee: Math.max(0, -S(w + 0.9)) * 0.6 + 0.06, rKnee: Math.max(0, S(w + 0.9)) * 0.6 + 0.06,
        lArmF: -S(w) * 0.3, rArmF: S(w) * 0.3, lElbow: 0.25, rElbow: 0.25, lArmOut: 0.1, rArmOut: 0.1, spine: 0.04, headX: 0.15 });
    }
    case 'gkready': { const b = S(g * 5) * 0.02; return mk({ hipY: -0.22 + b, lKnee: 0.75, rKnee: 0.75, lLegF: 0.45, rLegF: 0.45, lLegOut: 0.22, rLegOut: 0.22, spine: 0.35, lArmF: 0.7, rArmF: 0.7, lArmOut: 0.55, rArmOut: 0.55, lElbow: 0.7, rElbow: 0.7, headX: -0.3 }); }
    case 'gkhold': return mk({ lArmF: 1.2, rArmF: 1.2, lElbow: 1.5, rElbow: 1.5, lArmOut: -0.05, rArmOut: -0.05, spine: 0.1, headX: 0.15 });
    case 'gkdown': return mk({ pitch: 0, bodyRoll: 1.45, lift: 0.18, lArmF: 2.6, rArmF: 2.6, lElbow: 0.2, rElbow: 0.2, lKnee: 0.5, rKnee: 0.3, spine: 0.1 });
    case 'celebrate': {
      const b = Math.abs(S(g * 5));
      return mk({ lArmOut: 1.3, rArmOut: 1.3, lArmF: 0.4, rArmF: 0.4, lElbow: 0.2, rElbow: 0.2, headX: -0.35, spine: -0.15, lift: b * 0.12, lKnee: (1 - b) * 0.35, rKnee: (1 - b) * 0.35 });
    }
    case 'despair': return mk({ lArmF: 2.4, rArmF: 2.4, lArmOut: 0.55, rArmOut: 0.55, lElbow: 2.2, rElbow: 2.2, headX: 0.35 + S(g * 1.3) * 0.04, spine: 0.15, lArmTw: -0.4, rArmTw: -0.4 });
    case 'hipshands': return mk({ lArmOut: 0.75, rArmOut: 0.75, lElbow: 1.6, rElbow: 1.6, lArmF: -0.2, rArmF: -0.2, lArmTw: 0.9, rArmTw: 0.9, headX: 0.25 + S(g * 2) * 0.03, spine: 0.08, hipY: S(g * 3) * 0.01 });
    case 'limp': { const w = g * 2 * PI * 1.1; return mk({ lLegF: S(w) * 0.35, rLegF: -S(w) * 0.2, lKnee: Math.max(0, -S(w + 1)) * 0.6 + 0.1, rKnee: 0.35, bodyRoll: S(w) * 0.08, hipY: -0.04 - Math.max(0, S(w)) * 0.05, spine: 0.15, lArmOut: 0.3, rArmOut: 0.25, lElbow: 0.5, rElbow: 0.5 }); }
    case 'push': { const b = S(g * 2.5) * 0.04; return mk({ spine: 0.75, lArmF: 1.4, rArmF: 1.4, lElbow: 0.6 + b, rElbow: 0.6 + b, lLegF: 0.5, rLegF: -0.6, lKnee: 0.6, rKnee: 0.2, hipY: -0.12, headX: -0.5, fwd: b }); }
    case 'hold': { const b = S(g * 2.2) * 0.02; return mk({ lArmF: 1.1, rArmF: 1.1, lElbow: 1.0, rElbow: 1.0, lArmOut: 0.05, rArmOut: 0.05, spine: 0.03 + b, headX: 0.04, lLegOut: 0.06, rLegOut: 0.06 }); }
    case 'carry': { const w = g * 2 * PI * 1.8; return mk({ lLegF: S(w) * 0.45, rLegF: -S(w) * 0.45, lKnee: Math.max(0, -S(w + 1)) * 0.7 + 0.1, rKnee: Math.max(0, S(w + 1)) * 0.7 + 0.1, lArmF: 1.1, rArmF: 1.1, lElbow: 1.0, rElbow: 1.0, lArmOut: 0.05, rArmOut: 0.05, spine: -0.08, headX: -0.1 }); }
    case 'drive': { const r = S(g * 11) * 0.012; return mk({ hipY: -0.42 + r, lLegF: 1.45, rLegF: 1.45, lKnee: 1.35, rKnee: 1.35, spine: 0.08, headX: -0.04, lArmF: 1.25, rArmF: 1.25, lElbow: 0.7, rElbow: 0.7, lArmOut: 0.12, rArmOut: 0.12 }); }
    case 'sit': case 'sitsad': case 'ride': {
      const sad = name === 'sitsad'; const r = name === 'ride' ? S(g * 9) * 0.015 : 0;
      return mk({ hipY: -0.42 + r, lLegF: 1.5, rLegF: 1.5, lKnee: 1.5, rKnee: 1.5, spine: sad ? 0.45 : 0.05, headX: sad ? 0.5 : -0.05, lArmF: sad ? 0.9 : 0.6, rArmF: sad ? 0.9 : 0.5, lElbow: sad ? 1.0 : 0.9, rElbow: 0.9, lArmOut: 0.1, rArmOut: name === 'ride' ? 1.3 : 0.1 });
    }
    case 'shake': return mk({ rArmF: 1.0, rElbow: 0.5 + S(g * 9) * 0.12, rArmOut: -0.05, lArmOut: 0.1, lElbow: 0.2, spine: 0.08 });
    case 'hug': return mk({ lArmF: 1.4, rArmF: 1.4, lArmOut: -0.2, rArmOut: -0.2, lElbow: 1.0, rElbow: 1.0, spine: 0.1, headY: 0.4 });
    case 'shout': return mk({ lArmF: 1.4, rArmF: 0.4, lElbow: 2.2, lArmOut: 0.3, rArmOut: 0.6, rElbow: 0.6, spine: 0.15 + S(g * 7) * 0.03, headX: -0.1 });
    case 'notebook': return mk({ lArmF: 1.1, lElbow: 1.5, lArmOut: 0.1, rArmF: 0.9, rElbow: 1.4, rArmOut: 0.05, headX: 0.35, spine: 0.06 });
    case 'hurtground': return mk({ pitch: -PI / 2 + 0.05, lift: 0.14, lLegF: 0.9, lKnee: 1.6, rKnee: 0.3, lArmF: 1.8, rArmF: 1.2, lElbow: 1.4, rElbow: 1.6, headY: 0.3 + S(g * 3) * 0.1 });
    case 'wave': return mk({ rArmOut: 2.6, rElbow: 0.4 + Math.abs(S(g * 6)) * 0.6, lArmOut: 0.1, lElbow: 0.2 });
    case 'dance': { const b = S(g * 7); return mk({ lArmOut: 1.0 + b * 0.5, rArmOut: 1.0 - b * 0.5, lElbow: 1.2, rElbow: 1.2, hipY: -0.08 + Math.abs(b) * 0.06, lKnee: 0.4, rKnee: 0.4, twist: b * 0.3, bodyRoll: b * 0.08 }); }
    case 'cry': return mk({ lArmF: 2.0, rArmF: 2.0, lElbow: 2.4, rElbow: 2.4, lArmOut: 0.3, rArmOut: 0.3, headX: 0.45, spine: 0.25 + S(g * 6) * 0.03, lKnee: 0.2, rKnee: 0.2 });
    case 'fly': { const b = S(g * 2.2) * 0.03;
      return mk({ pitch: PI / 2 - 0.12 + b, lift: 0.0, rArmF: PI - 0.05, rElbow: 0.05, rArmOut: 0.12, lArmF: 0.05, lArmOut: 0.12, lElbow: 0.2, headX: -1.0, lLegF: -0.05, rLegF: 0.05, lKnee: 0.12 + b, rKnee: 0.2, spine: -0.05 }); }
    case 'hover': { const b = S(g * 2.4);
      return mk({ lift: b * 0.05, lLegF: 0.12, rLegF: -0.05, lKnee: 0.4 + b * 0.05, rKnee: 0.18, lArmOut: 0.55, rArmOut: 0.55, lElbow: 0.4, rElbow: 0.4, spine: -0.06, headX: -0.08 }); }
    case 'heropose': { const b = S(g * 2) * 0.01;
      return mk({ lArmOut: 0.8, rArmOut: 0.8, lElbow: 1.7, rElbow: 1.7, lArmF: -0.25, rArmF: -0.25, lArmTw: 0.9, rArmTw: 0.9, spine: -0.14 + b, headX: -0.14, headY: 0.15, lLegOut: 0.2, rLegOut: 0.2 }); }
    case 'proud': return mk({ lArmOut: 0.15, rArmOut: 0.15, spine: -0.12, headX: -0.18, lElbow: 0.15, rElbow: 0.15, hipY: S(g * 2) * 0.006 });
    case 'lift': { const b = S(g * 3) * 0.04;
      return mk({ lArmF: 2.95, rArmF: 2.95, lArmOut: 0.38, rArmOut: 0.38, lElbow: 0.25 + b, rElbow: 0.25 + b, lLegOut: 0.22, rLegOut: 0.22, lKnee: 0.2, rKnee: 0.2, hipY: -0.05, headX: -0.25, spine: -0.05 }); }
    case 'shrug': { const b = Math.max(0, S(g * 2.5)) * 0.1;
      return mk({ lArmOut: 0.55, rArmOut: 0.55, lArmF: 0.4, rArmF: 0.4, lElbow: 1.5, rElbow: 1.5, lArmTw: -1.1, rArmTw: -1.1, headZ: 0.15, headX: -0.05, lift: b * 0.1, spine: -0.03 }); }
    case 'facepalm': return mk({ rArmF: 2.05, rArmOut: -0.25, rElbow: 2.55, lArmOut: 0.12, lElbow: 0.2, headX: 0.4, spine: 0.15 + S(g * 1.5) * 0.02 });
    case 'beam': { const r2 = S(g * 30) * 0.01;
      return mk({ ...stance(g), lArmF: 1.5 + r2, rArmF: 1.5 - r2, lElbow: 0.08, rElbow: 0.08, lArmOut: -0.08, rArmOut: -0.08, lArmTw: 0, rArmTw: 0, twist: 0, spine: 0.05, headY: 0, fwd: r2 }); }
    case 'sneak': { const w = g * 2 * PI * 1.3;
      return mk({ lLegF: S(w) * 0.4 + 0.25, rLegF: -S(w) * 0.4 + 0.25, lKnee: 0.7 + Math.max(0, -S(w)) * 0.5, rKnee: 0.7 + Math.max(0, S(w)) * 0.5, hipY: -0.2, spine: 0.45, lArmF: 0.7, rArmF: 0.9, lElbow: 1.4, rElbow: 1.5, headX: -0.4, lArmOut: 0.2, rArmOut: 0.2 }); }
    case 'eat': { const c = Math.abs(S(g * 7)) * 0.05; return mk({ rArmF: 1.5, rElbow: 2.35, rArmOut: -0.15, lArmF: 0.7, lElbow: 1.3, headX: 0.05 + c, spine: 0.03 }); }
    case 'think': return mk({ rArmF: 0.95, rElbow: 2.45, rArmOut: -0.2, lArmF: 0.65, lElbow: 1.7, lArmOut: -0.1, headY: 0.18, headX: -0.12 + S(g * 0.9) * 0.03, headZ: 0.08 });
    case 'phone': return mk({ lArmF: 1.0, lElbow: 1.75, lArmOut: -0.05, rArmF: 0.7, rElbow: 1.6, rArmOut: -0.1, headX: 0.38, spine: 0.06 });
    case 'cower': return mk({ hipY: -0.32, lKnee: 1.1, rKnee: 1.1, lLegF: 0.6, rLegF: 0.6, spine: 0.5, lArmF: 2.6, rArmF: 2.6, lElbow: 2.3, rElbow: 2.3, lArmOut: 0.35, rArmOut: 0.35, headX: 0.4, roll: S(g * 26) * 0.012 });
    case 'struggle': return mk({ lArmOut: -0.04, rArmOut: -0.04, lElbow: 0.3, rElbow: 0.3, roll: S(g * 11) * 0.09, bodyRoll: S(g * 6.5) * 0.05, headY: S(g * 9) * 0.3, spine: 0.05, lLegOut: 0.02, rLegOut: 0.02 });
    case 'idle':
    default: {
      const br = S(g * 2.1) * 0.02;
      return mk({ lArmOut: 0.12 + br, rArmOut: 0.12 + br, lElbow: 0.2, rElbow: 0.25, spine: br, headX: S(g * 0.7) * 0.04, headY: S(g * 0.43) * 0.08, lLegOut: 0.06, rLegOut: 0.06, hipY: br * 0.2 });
    }
  }
}

/** Action at progress u in [0,1] (may exceed); g = global time for underlying stance wobble. */
export function actionPose(name: string, u: number, g: number): Pose {
  const base = stance(g);
  const up = easeOut(clamp(u / 0.45)), back = clamp((u - 0.55) / 0.45);
  const hit = up * (1 - easeInOut(back));
  switch (name) {
    case 'punch': return mk({ ...base, rArmF: lerp(base.rArmF!, 1.6, hit), rElbow: lerp(base.rElbow!, 0.05, hit), rArmTw: 0, rArmOut: lerp(0.2, 0.05, hit), twist: lerp(0.25, -0.5, hit), spine: 0.12 + hit * 0.12, fwd: hit * 0.28, lLegF: 0.25 + hit * 0.2 });
    case 'kick': return mk({ ...base, rLegF: lerp(-0.2, 1.55, hit), rKnee: lerp(0.3, 0.05, hit), lKnee: 0.25, spine: -hit * 0.3, twist: hit * 0.4, lift: hit * 0.05 });
    case 'dodge': return mk({ ...base, hipY: -0.32 * hit - 0.06, lKnee: 0.35 + hit * 0.9, rKnee: 0.3 + hit * 0.9, lLegF: 0.25 + hit * 0.5, rLegF: -0.2 + hit * 0.4, spine: 0.12 + hit * 0.35, bodyRoll: hit * 0.25, side: hit * 0.32, headX: hit * 0.3 });
    case 'block': return mk({ ...base, lArmF: lerp(1.05, 1.5, up), rArmF: lerp(1.15, 1.55, up), lElbow: 2.3, rElbow: 2.3, lArmOut: 0.35, rArmOut: 0.35, spine: 0.25 * up, fwd: -0.12 * up, headX: 0.15 });
    case 'hurt': return mk({ ...base, spine: -0.45 * hit + 0.12, headX: -0.5 * hit, headY: 0.3 * hit, fwd: -0.35 * easeOut(u), lArmOut: 0.2 + hit * 0.6, rArmOut: 0.2 + hit * 0.6, lArmF: 1.05 - hit * 0.7, rArmF: 1.15 - hit * 0.7 });
    case 'shove': return mk({ lArmF: 1.5 * hit, rArmF: 1.5 * hit, lElbow: 0.9 * (1 - hit) + 0.1, rElbow: 0.9 * (1 - hit) + 0.1, lArmOut: 0.1, rArmOut: 0.1, spine: 0.2 * hit, fwd: hit * 0.35, lLegF: 0.35 * hit });
    case 'fall': {
      const f = easeInOut(clamp(u));
      return mk({ pitch: -(PI / 2 - 0.05) * f, lift: 0.14 * f, fwd: -0.9 * easeOut(clamp(u * 1.3)), lArmOut: lerp(0.2, 1.0, f), rArmOut: lerp(0.2, 1.3, f), lArmF: 1.2 * (1 - f), rArmF: 1.2 * (1 - f), lElbow: 0.5, rElbow: 0.3, lKnee: 0.4 * f + 0.2 * S(f * PI), rKnee: 0.5 * S(f * PI), headX: -0.5 * S(f * PI), headY: 0.4 * f, spine: -0.3 * S(f * PI) });
    }
    case 'getup': {
      const f = 1 - easeInOut(clamp(u));
      return mk({ ...(f < 0.5 ? base : {}), pitch: -(PI / 2 - 0.05) * f, lift: 0.14 * f, hipY: -0.25 * S((1 - f) * PI), lKnee: 0.4 + S((1 - f) * PI) * 0.8, rKnee: 0.5 + S((1 - f) * PI) * 0.8, lArmOut: lerp(0.2, 1, f), rArmOut: lerp(0.2, 1.3, f) });
    }
    case 'jump': {
      const h = S(clamp(u) * PI);
      return mk({ lift: h * 0.75, lLegF: 0.9 * h, rLegF: 0.5 * h, lKnee: 1.6 * h, rKnee: 1.5 * h, lArmF: 2.0 * h, rArmF: 1.6 * h, lElbow: 0.6, rElbow: 0.6, spine: 0.2 });
    }
    case 'land': {
      const fall = clamp(u / 0.4), sq = clamp((u - 0.4) / 0.6);
      return mk({ ...base, lift: (1 - easeInOut(fall)) * 3.2, hipY: -0.45 * S(sq * PI) * (sq > 0 ? 1 : 0), lKnee: 0.5 + 1.2 * S(sq * PI), rKnee: 0.5 + 1.2 * S(sq * PI), lLegF: 0.6 + 0.6 * S(sq * PI), rLegF: 0.4 + 0.5 * S(sq * PI), spine: 0.2 + 0.4 * S(sq * PI), lArmOut: 0.9 * (1 - sq) + 0.2, rArmOut: 0.9 * (1 - sq) + 0.2 });
    }
    case 'windup': { const w = easeOut(u); return mk({ ...base, rArmF: lerp(1.15, -0.7, w), rElbow: lerp(2.05, 1.8, w), rArmOut: lerp(0.2, 0.6, w), twist: lerp(0.25, -0.65, w), spine: lerp(0.12, -0.05, w) }); }
    case 'armwin': { const w = easeOut(u); const a = loopPose('armwrestle', 0, g), b = loopPose('armwon', 0, g); return blendPose(a, b, w); }
    case 'armlose': { const w = easeOut(u); const a = loopPose('armwrestle', 0, g), b = loopPose('armlost', 0, g); return blendPose(a, b, w); }
    case 'pass': case 'shoot': case 'chip': {
      const pw = name === 'shoot' ? 1.0 : name === 'chip' ? 0.7 : 0.55;
      const back = clamp(u / 0.4), fwdK = clamp((u - 0.4) / 0.25);
      const leg = -0.9 * pw * easeOut(back) * (1 - fwdK) + (1.7 * pw) * easeOut(fwdK) * (1 - clamp((u - 0.75) / 0.25));
      return mk({ rLegF: leg, rKnee: back > 0 && fwdK < 1 ? 1.3 * (1 - fwdK) * back : 0.15, lKnee: 0.25, lLegF: 0.15, spine: 0.15 - fwdK * 0.25 * pw, twist: -0.35 * back + 0.5 * fwdK * pw, lArmOut: 0.6 * pw + 0.2, rArmOut: 0.4, lArmF: 0.3, rArmF: -0.3 * fwdK, lElbow: 0.5, rElbow: 0.5, headX: 0.3, lift: fwdK * 0.04 * pw });
    }
    case 'header': {
      const h = S(clamp(u) * PI);
      return mk({ lift: h * 0.6, lKnee: 1.2 * h, rKnee: 1.0 * h, lLegF: -0.2 * h, rLegF: 0.3 * h, spine: -0.35 * h + 0.6 * clamp((u - 0.45) / 0.2) * (1 - clamp((u - 0.7) / 0.3)), lArmOut: 0.9 * h, rArmOut: 0.9 * h, lElbow: 0.9, rElbow: 0.9, headX: -0.5 * h + 0.6 * clamp((u - 0.45) / 0.2) });
    }
    case 'slide': {
      const f = easeOut(clamp(u / 0.3)), rec = clamp((u - 0.7) / 0.3);
      return mk({ pitch: -1.25 * f * (1 - rec), lift: 0.1 * f, fwd: 1.6 * easeOut(clamp(u / 0.6)), rLegF: 1.4 * f, rKnee: 0.1, lKnee: 1.4 * f, lLegF: 0.3, lArmOut: 1.2 * f, rArmOut: 0.6, lElbow: 0.4, headX: 0.6 * f });
    }
    case 'dive': case 'diver': {
      const dir = name === 'dive' ? 1 : -1; const f = easeOut(clamp(u / 0.5)); const land = clamp((u - 0.5) / 0.4);
      return mk({ bodyRoll: dir * (1.45 * f), lift: S(clamp(u / 0.8) * PI) * 0.7 + 0.18 * land, side: dir * 1.6 * easeOut(clamp(u / 0.7)), lArmF: 2.6, rArmF: 2.6, lElbow: 0.15, rElbow: 0.15, lArmOut: dir * 0.2, rArmOut: -dir * 0.2, lKnee: 0.4, rKnee: 0.6, spine: 0.1 });
    }
    case 'throwball': { const w = clamp(u / 0.5); return mk({ rArmF: lerp(-0.6, 2.8, easeOut(w)), rElbow: lerp(1.6, 0.1, w), rArmOut: 0.2, lArmF: 1.0, lElbow: 0.4, lLegF: 0.5, rLegF: -0.4, lKnee: 0.3, spine: lerp(-0.2, 0.35, w), twist: lerp(-0.5, 0.3, w), fwd: w * 0.3 }); }
    case 'kneeslide': {
      const f = easeOut(clamp(u / 0.3));
      return mk({ hipY: -0.5 * f, lLegF: -0.1, rLegF: -0.1, lKnee: 2.2 * f, rKnee: 2.2 * f, fwd: 2.2 * easeOut(clamp(u / 0.9)), lArmOut: 1.3, rArmOut: 1.3, lArmF: 0.4, rArmF: 0.4, headX: -0.5, spine: -0.35 * f });
    }
    case 'tumble': case 'trip': {
      const f = easeInOut(clamp(u));
      return mk({ pitch: (name === 'trip' ? -1 : 1) * (PI / 2 - 0.05) * f, bodyRoll: 0.3 * S(f * PI), lift: 0.14 * f + S(f * PI) * 0.2, fwd: (name === 'trip' ? -0.8 : 1.4) * easeOut(clamp(u * 1.2)), lArmF: 1.8 * f, rArmF: 1.4, lElbow: 0.8, rElbow: 1.0, lKnee: 0.8 * f, headX: -0.3 });
    }
    case 'whistle': { const w = S(clamp(u) * PI); return mk({ rArmF: 1.2 + w * 0.3, rElbow: 2.3, rArmOut: 0.2, lArmF: 1.4 * w, lArmOut: 0.6 * w, lElbow: 0.1, headX: -0.1 }); }
    case 'takeoff': { const c = S(clamp(u / 0.5) * PI); const up = clamp((u - 0.45) / 0.55);
      return mk({ hipY: -0.3 * c, lKnee: 1.0 * c + 0.4 * up, rKnee: 1.0 * c + 0.2 * up, lLegF: 0.5 * c, rLegF: 0.5 * c, spine: 0.4 * c - 0.1 * up, lArmF: -0.6 * c + 2.4 * up, rArmF: -0.6 * c + 2.6 * up, lElbow: 0.3, rElbow: 0.3, lift: easeOut(up) * 0.35, headX: -0.3 * up }); }
    case 'zapcast': { const w = easeOut(clamp(u / 0.6)); const b2 = loopPose('beam', 0, g); return blendPose(mk(base), b2, w); }
    case 'toss': { const w = clamp(u / 0.6); return mk({ rArmF: lerp(-0.4, 2.2, easeOut(w)), rElbow: lerp(1.4, 0.2, w), rArmOut: 0.25, lArmF: 0.6, lElbow: 0.4, spine: lerp(-0.1, 0.25, w), twist: lerp(-0.4, 0.3, w) }); }
    case 'grab': { const w = easeOut(clamp(u)); return blendPose(mk({ spine: 0.5, lArmF: 1.2, rArmF: 1.2, lElbow: 0.3, rElbow: 0.3, hipY: -0.15, lKnee: 0.4, rKnee: 0.4 }), loopPose('carry', 0, g), w); }
    default: return loopPose(name, u, g);
  }
}

export function blendPose(a: Pose, b: Pose, w: number): Pose {
  const o: any = {};
  for (const k in a) o[k] = lerp((a as any)[k], (b as any)[k], w);
  return o;
}
