// Judges a typed answer against a note's key points, with no AI.
// A key point counts as "got" when most of its meaningful words (or its year)
// appear in the answer, allowing simple word endings (rivers ~ river).
const STOP = new Set('a an the of and or to in on for by with from at as is are was were be been it its this that these those into than then so such not no can could would should will may might has have had do does did which who whom whose what when where why how their there they them he she his her we our you your i me my also only very more most over under about after before between within without upon per via up down out off'.split(' '));
const norm = w => w.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
const stem = w => w.replace(/(ations?|ments?|ings?|ness|ies|es|s|ed|al|ly)$/u, '') || w;
const words = t => (t.match(/[\p{L}\p{N}]+/gu) || []).map(norm).filter(w => w && !STOP.has(w));

export function judge(answer, keys) {
  const aw = words(answer || '');
  const set = new Set(aw.map(stem));
  const raw = new Set(aw);
  const hit = [], miss = [];
  for (const k of keys || []) {
    const kw = words(k);
    if (!kw.length) continue;
    const yrs = kw.filter(w => /^\d{3,4}$/.test(w));
    const n = kw.filter(w => set.has(stem(w)) || raw.has(w)).length;
    const ok = yrs.length ? yrs.every(y => raw.has(y)) && n / kw.length >= 0.5 : n / kw.length >= (kw.length <= 2 ? 0.99 : 0.6);
    (ok ? hit : miss).push(k);
  }
  const total = hit.length + miss.length;
  const score = total ? hit.length / total : 0;
  const causal = /\b(because|so|therefore|led to|leads to|resulted|result|caused|due to|hence|which made|that is why|thus)\b/i.test(answer || '');
  const verdict = !aw.length ? 'empty' : score >= 0.6 ? 'close' : score >= 0.3 ? 'partly' : 'far';
  return { score, hit, miss, causal, verdict, words: aw.length };
}

export const VERDICT = {
  close: ['Very close', 'You already had most of the key ideas.'],
  partly: ['Partly there', 'You had some of it. Read for the missing pieces below.'],
  far: ['Mostly new to you', "That's fine: now you know exactly what to look for."],
  empty: ['', ''],
};
