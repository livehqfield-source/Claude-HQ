// Shared timing for the quiz Short: used by the 3D scene (picture) and audio.py (sound),
// so every whoosh, tick and impact lands exactly on its visual beat.

export const INTRO = 2.8; // title + "I DARE YOU"
export const ROUND = 8.2; // per question
export const OUTRO = 3.6; // "comment your score"
export const CARD_IN = 0.4; // round start -> record card appears
export const COUNT_FROM = 1.6; // round start -> countdown starts
export const COUNT_SECS = 4; // countdown length
export const REVEAL = COUNT_FROM + COUNT_SECS; // round start -> answer reveal
export const ROUND_OUT = 7.8; // round start -> slide out

export function buildTimeline(spec) {
  const rounds = spec.rounds.map((r, i) => ({ index: i, start: INTRO + i * ROUND }));
  const outroStart = INTRO + spec.rounds.length * ROUND;
  const total = outroStart + OUTRO;
  const events = [{ t: 0.05, type: 'riser_short' }, { t: 1.6, type: 'slam' }];
  for (const r of rounds) {
    events.push({ t: r.start, type: 'whoosh' });
    events.push({ t: r.start + CARD_IN, type: 'card' });
    for (let k = 0; k < COUNT_SECS; k++) events.push({ t: r.start + COUNT_FROM + k, type: 'tick', n: COUNT_SECS - k });
    events.push({ t: r.start + REVEAL - 1.2, type: 'riser' });
    events.push({ t: r.start + REVEAL, type: 'impact' });
    events.push({ t: r.start + ROUND_OUT, type: 'whoosh' });
  }
  events.push({ t: outroStart + 0.3, type: 'slam' });
  return { rounds, outroStart, total, events, bpm: 120 };
}
