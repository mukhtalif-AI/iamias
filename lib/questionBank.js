// The question bank: hand-written, checked UPSC-style questions, stored as data.
// data/qbank/<subject>.json ships with the site; NOTES_DIR/_data/qbank/<subject>.json (if any)
// is read live on the PC and wins by id. Each question: {id, chapter, stem, statements?,
// options[4], answer, why, upsc?}. Bank questions come first in the level test and the
// chapter quizzes; generated cards only fill gaps, and only if they pass the strict check.
import fs from 'node:fs';
import path from 'node:path';

const DIRS = () => [path.join(process.cwd(), 'data', 'qbank'), process.env.NOTES_DIR ? path.join(process.env.NOTES_DIR, '_data', 'qbank') : null].filter(Boolean);
let cache = { key: '', items: [] };

function stamp() {
  const parts = [];
  for (const d of DIRS()) {
    let names = [];
    try { names = fs.readdirSync(d).filter(f => f.endsWith('.json')); } catch { continue; }
    for (const f of names) { try { parts.push(d + '/' + f + ':' + fs.statSync(path.join(d, f)).mtimeMs); } catch {} }
  }
  return parts.join('|');
}

export function validQuestion(q) {
  if (!q || !q.id || !q.chapter || !q.stem || !Array.isArray(q.options)) return false;
  if (q.options.length !== 4 || new Set(q.options).size !== 4) return false;
  if (!q.options.includes(q.answer)) return false;
  if (q.statements && (!Array.isArray(q.statements) || q.statements.length < 2)) return false;
  return true;
}

// All bank questions as quiz items (same shape the quizzes already use).
export function loadBank() {
  const key = stamp();
  if (key === cache.key) return cache.items;
  const byId = new Map();
  for (const d of DIRS()) {
    let names = [];
    try { names = fs.readdirSync(d).filter(f => f.endsWith('.json')); } catch { continue; }
    for (const f of names) {
      let data;
      try { data = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')); } catch { continue; }
      const subject = data.subject || f.replace(/\.json$/, '');
      for (const q of data.questions || []) {
        if (!validQuestion(q)) continue;
        const c = tidyPyq(q);
        byId.set(subject + '/' + q.id, {
          id: `bank/${subject}/${q.id}`, bank: true, prompt: true, kind: 'bank', fact: 'bank',
          subject, topicId: q.chapter, href: `/topic/${subject}/${q.chapter}`,
          text: c.stem, statements: q.statements || undefined, answer: c.answer, options: c.options,
          explain: q.why || '', upsc: q.upsc || undefined, scene: '',
          tail: q.tail || undefined, numbering: c.numbering || undefined, qkind: q.kind || undefined,
          difficulty: q.difficulty || undefined, keyNote: q.key_note || undefined,
        });
      }
    }
  }
  cache = { key, items: [...byId.values()] };
  return cache.items;
}

// Copied past-paper items can carry print traces: a question number before the stem ("99. If ..."),
// a bare "3" among "1 only / 2 only" options, or roman options (I, II) over statements the site numbers 1, 2.
const ROMAN = /\b(I|II|III|IV)\b/;
export function tidyPyq(q) {
  const stem = String(q.stem).replace(/^\s*\d{1,3}\.\s+(?=\S)/, '');
  let options = q.options, answer = q.answer;
  if (options.some(o => /^\d only$/.test(o.trim()))) {
    const fix = o => (/^\d$/.test(o.trim()) ? o.trim() + ' only' : o);
    options = options.map(fix); answer = fix(answer);
  }
  const numbering = q.numbering || (q.statements?.length && options.every(o => ROMAN.test(o) || !/\b\d\b/.test(o)) && options.some(o => ROMAN.test(o)) ? 'roman' : undefined);
  return { stem, options, answer, numbering };
}

export function bankFor(subject, chapter) {
  return loadBank().filter(q => q.subject === subject && (!chapter || q.topicId === chapter));
}
