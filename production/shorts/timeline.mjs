// Shared timing for the quiz Short: used by the 3D scene (picture) and audio.py (sound),
// so every whoosh, tick and impact lands exactly on its visual beat.
// Every Short is exactly 60 s (owner's rule, 2 Dec): intro 5 + 3 rounds x 13.5 + like break 5 + outro 9.5.

export const TOTAL = 60.0;
export const INTRO = 5.0; // title + "I DARE YOU" + "only 1 in 10 get all 3" (narrated)
export const ROUND = 13.5; // per question
export const ENGAGE = 5.0; // "2/2 so far? Like to unlock round 3" break before the last round
export const CARD_IN = 0.4; // round start -> record card appears (narrator reads it)
export const COUNT_FROM = 4.2; // round start -> countdown + 3 options (narrator reads all 3 names)
export const COUNT_SECS = 5; // countdown length
export const REVEAL = COUNT_FROM + COUNT_SECS; // round start -> answer reveal
export const ROUND_OUT = 13.1; // round start -> slide out
// narration windows (seconds available for each line)
export const SAY_RECORD = { at: CARD_IN + 0.15, max: COUNT_FROM - CARD_IN - 0.25 };
export const SAY_REVEAL = { at: REVEAL + 0.2, max: ROUND_OUT - REVEAL - 0.3 };
export const SAY_INTRO = { at: 0.25, max: INTRO - 0.4 };
export const SAY_ENGAGE = { at: 0.3, max: ENGAGE - 0.5 };

/** Round start times; the like break sits before the last round when there are 3+ rounds. */
export function buildTimeline(spec) {
  const n = spec.rounds.length;
  const hasEngage = n >= 3 && spec.engage !== false;
  const rounds = [];
  let t = INTRO;
  let engageStart = null;
  for (let i = 0; i < n; i++) {
    if (hasEngage && i === n - 1) { engageStart = t; t += ENGAGE; }
    rounds.push({ index: i, start: t });
    t += ROUND;
  }
  const outroStart = t;
  const total = Math.max(TOTAL, outroStart + 6);
  const outro = total - outroStart;
  const events = [{ t: 0.05, type: 'riser_short' }, { t: 2.2, type: 'slam' }];
  for (const r of rounds) {
    events.push({ t: r.start, type: 'whoosh' });
    events.push({ t: r.start + CARD_IN, type: 'card' });
    for (let k = 0; k < COUNT_SECS; k++) events.push({ t: r.start + COUNT_FROM + k, type: 'tick', n: COUNT_SECS - k });
    events.push({ t: r.start + REVEAL - 1.2, type: 'riser' });
    events.push({ t: r.start + REVEAL, type: 'impact' });
    events.push({ t: r.start + ROUND_OUT, type: 'whoosh' });
  }
  if (engageStart !== null) { events.push({ t: engageStart + 0.15, type: 'slam' }); events.push({ t: engageStart + 2.6, type: 'card' }); }
  events.push({ t: outroStart + 0.3, type: 'slam' });
  return { rounds, engageStart, outroStart, outro, total, events, bpm: 120 };
}

/** Which part of the Short a time falls in: intro, round i (lt = time into it), engage, or outro. */
export function phaseAt(tl, t) {
  if (t < INTRO) return { kind: 'intro', lt: t };
  if (t >= tl.outroStart) return { kind: 'outro', lt: t - tl.outroStart };
  if (tl.engageStart !== null && t >= tl.engageStart && t < tl.engageStart + ENGAGE) return { kind: 'engage', lt: t - tl.engageStart };
  let i = 0;
  for (let k = 0; k < tl.rounds.length; k++) if (t >= tl.rounds[k].start) i = k;
  return { kind: 'round', i, lt: t - tl.rounds[i].start };
}

/** What the narrator says and when (each line must fit its window). */
export function narrationPlan(spec) {
  const tl = buildTimeline(spec);
  const lc = (x) => String(x).toLowerCase();
  const clean = (x) => String(x).replace(/[·—|]/g, ',').replace(/\s+,/g, ',').trim();
  const lines = [{ t: SAY_INTRO.at, max: SAY_INTRO.max, text: spec.say_intro || `${lc(spec.kicker)} ${lc(spec.title)} ${lc(spec.subtitle)}. ${lc(spec.dare)}! Only one in ten get all three.` }];
  const words = ['one', 'two', 'three', 'four', 'five', 'six'];
  spec.rounds.forEach((r, i) => {
    const s0 = tl.rounds[i].start;
    const label = i === spec.rounds.length - 1 && spec.rounds.length > 1 ? 'Final round' : `Round ${words[i] || i + 1}`;
    lines.push({ t: s0 + SAY_RECORD.at, max: SAY_RECORD.max, text: r.say || `${label}. ${r.number} ${lc(r.unit)}, ${clean(r.context)}.` });
    // while the 3 choices are on screen, read all three names out (owner's request, 2 Dec)
    const opts = (r.options || []).filter(Boolean);
    const ask = opts.length >= 2 ? `${opts.slice(0, -1).join(', ')}, or ${opts[opts.length - 1]}?` : 'Who is it?';
    lines.push({ t: s0 + COUNT_FROM + 0.05, max: COUNT_SECS - 0.4, text: spec.read_options === false ? 'Who is it?' : ask });
    lines.push({ t: s0 + SAY_REVEAL.at, max: SAY_REVEAL.max, text: r.reveal_say || `It's ${r.answer}!` });
  });
  if (tl.engageStart !== null) {
    const done = spec.rounds.length - 1;
    lines.push({ t: tl.engageStart + SAY_ENGAGE.at, max: SAY_ENGAGE.max,
      text: spec.say_engage || `${words[done - 1] ? words[done - 1][0].toUpperCase() + words[done - 1].slice(1) : done} out of ${words[done - 1] || done} so far? Leave a like to unlock the final round!` });
  }
  lines.push({ t: tl.outroStart + 0.35, max: tl.outro - 0.8,
    text: spec.say_outro || 'Three out of three? You are a legend. Two? A real fan. Comment your score, and follow for a new quiz every day!' });
  return lines;
}
