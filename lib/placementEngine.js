// The placement engine: where you stand in each subject, so the plan starts there.
// Questions, best first:
//   1. the hand-written question bank (lib/questionBank.js): UPSC-style, checked, stored as data;
//   2. generated cards are switched off (ALLOW_GENERATED); a chapter without bank questions is skipped.
// One question per chapter, spread across the subject in study order, options from the
// same subject and the same kind of fact. Marked like Prelims: +1 right, -1/3 wrong,
// 0 for "not sure", so guessing doesn't inflate your level.
// pickPlacement() runs on the server; scorePlacement()/levelOf() are pure and run anywhere.
import { buildQuestion, distractorsFor } from './questionEngine.js';

// Prelims subjects, heaviest first (share of 2016-2026 Prelims questions).
export const PLACEMENT_SUBJECTS = ['economy', 'polity', 'environment', 'science-tech', 'geography', 'international-relations', 'modern-history', 'ancient-history', 'art-culture', 'medieval-history'];
export const PER_SUBJECT = 6;
// Facts whose wrong options are fair (same family): people, bodies, articles, years...
const TIGHT = new Set(['person', 'org', 'art', 'amend', 'year', 'date']);
const LOOSE = new Set(['name', 'dated', 'num']);

const ALLOW_GENERATED = false;
const rand = a => a[Math.floor(Math.random() * a.length)];
function rank(it) {
  let s = 0;
  if (it.prompt) s += 10;                       // a real past question
  if (TIGHT.has(it.fact)) s += 6; else if (LOOSE.has(it.fact)) s += 3; else s -= 20;
  if (it.text.length >= 60 && it.text.length <= 220) s += 2;
  if (it.scene) s += 1;
  return s;
}

// clozes: loadPractice().clozes; path: [{key, subject, id, title}] in teaching order.
export function pickPlacement(clozes, path, subjects = PLACEMENT_SUBJECTS, n = PER_SUBJECT) {
  const out = [];
  for (const slug of subjects) {
    const chapters = path.filter(t => t.subject === slug);
    if (!chapters.length) continue;
    const pool = clozes.filter(c => c.subject === slug);
    // spread the questions evenly across the subject's chapters
    const want = Math.min(n, chapters.length);
    const picks = [...new Set(Array.from({ length: want }, (_, i) => Math.floor((i + 0.5) * chapters.length / want)))];
    const qs = [];
    for (const ci of picks) {
      const ch = chapters[ci];
      // 1. a hand-written bank question for this chapter
      const bank = pool.filter(c => c.bank && c.topicId === ch.id);
      // prefer easy/medium items, and real UPSC questions where a chapter has them
      const fair = bank.filter(c => c.difficulty !== 'hard');
      const pyq = fair.filter(c => c.qkind === 'pyq');
      const pickFrom = pyq.length && Math.random() < 0.5 ? pyq : (fair.length ? fair : bank);
      let q = bank.length ? buildQuestion(rand(pickFrom), pool, 3) : null;
      // 2. no generated cards in the level test (QA: even strict ones were not good enough here)
      if (!q && ALLOW_GENERATED) {
        const items = pool.filter(c => !c.bank && c.topicId === ch.id && rank(c) >= 5 && !qs.some(x => x.answer === c.answer)).sort((a, b) => rank(b) - rank(a));
        const top = items.filter(c => rank(c) >= rank(items[0] || { text: '' }) - 2).slice(0, 8);
        for (let tries = 0; tries < 6 && !q && top.length; tries++) q = buildQuestion(rand(top), pool, 3);
        for (const it of items) { if (q) break; q = buildQuestion(it, pool, 3); }
      }
      if (q && q.options.length === 4) qs.push({ ...q, chapterKey: ch.key, chapterTitle: ch.title });
    }
    // An answer to one placement question must not show up as a wrong option in another.
    const answers = new Set(qs.map(q => q.answer));
    for (const q of qs) {
      if (q.bank) continue;
      if (!q.options.some(o => o !== q.answer && answers.has(o))) continue;
      const wrong = distractorsFor(q, pool, 10).filter(o => !answers.has(o)).slice(0, 3);
      q.options = wrong.length === 3 ? [q.answer, ...wrong].sort(() => Math.random() - 0.5) : null;
    }
    for (let i = qs.length - 1; i >= 0; i--) if (!qs[i].options) qs.splice(i, 1);
    if (qs.length >= 3) out.push({ subject: slug, subjectName: chapters[0].subjectName || slug, questions: qs });
  }
  return out;
}

export const LEVELS = {
  strong: { label: 'Strong', plan: 'Prove and revise: take each chapter check, read only what you miss' },
  some: { label: 'Some base', plan: 'Fill the gaps: chapters you missed come first' },
  new: { label: 'Starting out', plan: 'Start from the first chapter, in order' },
};
export function levelOf(pct) { return pct >= 60 ? 'strong' : pct >= 30 ? 'some' : 'new'; }

// answers: [{subject, chapterKey, result: 'right'|'wrong'|'skip'}]
export function scorePlacement(answers, date = new Date().toISOString().slice(0, 10)) {
  const subjects = {}, chapters = {};
  for (const a of answers) {
    const s = subjects[a.subject] ||= { right: 0, wrong: 0, skip: 0, n: 0 };
    s.n++; s[a.result]++;
    chapters[a.chapterKey] = a.result === 'right' ? 'known' : 'gap';
  }
  for (const s of Object.values(subjects)) {
    const net = s.right - s.wrong / 3;
    s.pct = Math.max(0, Math.round(100 * net / s.n));
    s.level = levelOf(s.pct);
  }
  return { v: 1, date, subjects, chapters };
}
