// Runs the note checker over every chapter. Used by /checker and scripts/check-notes.mjs.
// Read-only: it never changes a note.
import fs from 'fs';
import path from 'path';
import { checkNote, readNote, processLines } from './noteReader.js';
import { validateEvents } from './timelineEngine.js';
import { audit } from './questionEngine.js';
import { bankFor } from './questionBank.js';

const TOPS = ['01_Prelims_GS', '02_Mains'];

export function listChapters(root) {
  const out = [];
  for (const top of TOPS) {
    const t = path.join(root, top);
    if (!fs.existsSync(t)) continue;
    for (const d of fs.readdirSync(t)) {
      const dd = path.join(t, d);
      if (!fs.statSync(dd).isDirectory()) continue;
      for (const f of fs.readdirSync(dd)) if (/^\d\d-.*\.md$/.test(f)) out.push({ subject: d, file: f, rel: `${top}/${d}/${f}`, abs: path.join(dd, f) });
    }
  }
  return out;
}

export function listGuides(root) {
  const out = [];
  for (const top of TOPS) {
    const t = path.join(root, top);
    if (!fs.existsSync(t)) continue;
    for (const d of fs.readdirSync(t)) {
      const f = path.join(t, d, '_index.md');
      if (fs.existsSync(f)) out.push({ subject: d, file: '_index.md', rel: `${top}/${d}/_index.md`, abs: f });
    }
  }
  const st = path.join(root, '00_Strategy');
  if (fs.existsSync(st)) for (const f of fs.readdirSync(st)) if (f.endsWith('.md')) out.push({ subject: '00_Strategy', file: f, rel: `00_Strategy/${f}`, abs: path.join(st, f) });
  return out;
}

export function checkAll(root) {
  if (!process.env.NOTES_DIR) process.env.NOTES_DIR = root; // the live question bank sits in <notes>/_data/qbank
  const rows = [];
  for (const c of listChapters(root)) {
    const src = fs.readFileSync(c.abs, 'utf8');
    const dir = path.dirname(c.abs);
    const r = checkNote(src, { exists: rel => fs.existsSync(path.resolve(dir, decodeURI(rel))), validateEvents });
    const note = readNote(src);
    const teach = note.sections.filter(s => !['pyq', 'mains', 'connects'].includes(s.key)).map(s => `## ${s.name}\n${s.md}`).join('\n');
    const q = audit(teach, { subject: c.subject, topicId: c.file.replace(/\.md$/, '') });
    // ethics, essay and CSAT teach ways of thinking: the engine asks few blanks there on purpose
    // Quiz questions now come first from the hand-written bank; cards made from the text only fill in
    // (and pass a strict check, so far fewer are made than before .48). Warn only if both together are thin.
    const banked = bankFor(c.subject, c.file.replace(/\.md$/, '')).length;
    if (banked + q.kept < 5 && !/^(gs4-ethics|ethics|essay|csat)$/.test(c.subject)) r.issues.push({ level: 'warn', rule: 'few-questions', line: 1, msg: `Only ${banked + q.kept} quiz questions (${banked} in the question bank, ${q.kept} made from the text). Add bank questions for this chapter; text cards come only from full sentences with one bold year, person, body, Article, amendment or number.` });
    rows.push({ ...c, title: r.title, format: r.format, issues: r.issues, questions: banked + q.kept, rejected: q.rejected.length });
  }
  // Subject guides (_index.md) and 00_Strategy files: only the "how the notes were made" rule.
  for (const c of listGuides(root)) {
    const issues = processLines(fs.readFileSync(c.abs, 'utf8'));
    if (issues.length) rows.push({ ...c, title: c.file, format: 'guide', issues, questions: 0, rejected: 0 });
  }
  const count = l => rows.reduce((n, r) => n + r.issues.filter(i => i.level === l).length, 0);
  return { when: new Date().toISOString(), chapters: rows.length, errors: count('error'), warns: count('warn'), rows };
}
