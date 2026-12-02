// Shared timing for the quiz Short: used by the 3D scene (picture) and audio.py (sound),
// so every whoosh, tick and impact lands exactly on its visual beat.

export const INTRO = 3.6; // title + "I DARE YOU" (narrated)
export const ROUND = 10.0; // per question
export const OUTRO = 4.4; // "comment your score" (narrated)
export const CARD_IN = 0.4; // round start -> record card appears (narrator reads it)
export const COUNT_FROM = 3.8; // round start -> countdown + 3 options
export const COUNT_SECS = 4; // countdown length
export const REVEAL = COUNT_FROM + COUNT_SECS; // round start -> answer reveal
export const ROUND_OUT = 9.6; // round start -> slide out
// narration windows (seconds available for each line)
export const SAY_RECORD = { at: CARD_IN + 0.15, max: COUNT_FROM - CARD_IN - 0.25 };
export const SAY_REVEAL = { at: REVEAL + 0.2, max: ROUND_OUT - REVEAL - 0.3 };
export const SAY_INTRO = { at: 0.25, max: INTRO - 0.4 };
export const SAY_OUTRO = { at: 0.35, max: OUTRO - 0.6 };

export function buildTimeline(spec) {
  const rounds = spec.rounds.map((r, i) => ({ index: i, start: INTRO + i * ROUND }));
  const outroStart = INTRO + spec.rounds.length * ROUND;
  const total = outroStart + OUTRO;
  const events = [{ t: 0.05, type: 'riser_short' }, { t: 2.2, type: 'slam' }];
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

/** What the narrator says and when (each line must fit its window). */
export function narrationPlan(spec) {
  const tl = buildTimeline(spec);
  const lc = (x) => String(x).toLowerCase();
  const clean = (x) => String(x).replace(/[·—|]/g, ',').replace(/\s+,/g, ',').trim();
  const lines = [{ t: SAY_INTRO.at, max: SAY_INTRO.max, text: spec.say_intro || `${lc(spec.kicker)} ${lc(spec.title)} ${lc(spec.subtitle)}. ${lc(spec.dare)}!` }];
  const words = ['one', 'two', 'three', 'four', 'five', 'six'];
  spec.rounds.forEach((r, i) => {
    const s0 = tl.rounds[i].start;
    lines.push({ t: s0 + SAY_RECORD.at, max: SAY_RECORD.max, text: r.say || `Round ${words[i] || i + 1}. ${r.number} ${lc(r.unit)}, ${clean(r.context)}.` });
    // while the 3 choices are on screen, read all three names out (owner's request, 2 Dec)
    const opts = (r.options || []).filter(Boolean);
    const ask = opts.length >= 2 ? `${opts.slice(0, -1).join(', ')}, or ${opts[opts.length - 1]}?` : 'Who is it?';
    lines.push({ t: s0 + COUNT_FROM + 0.05, max: COUNT_SECS - 0.35, text: spec.read_options === false ? 'Who is it?' : ask });
    lines.push({ t: s0 + SAY_REVEAL.at, max: SAY_REVEAL.max, text: `It's ${r.answer}!` });
  });
  lines.push({ t: tl.outroStart + SAY_OUTRO.at, max: SAY_OUTRO.max, text: spec.say_outro || `${lc(spec.outro1)} ${lc(spec.outro2)}, and ${lc(spec.outro3)}!` });
  return lines;
}
