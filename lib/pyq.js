// Server side of the PYQ reader: lists papers in 05_PYQ, serves PDFs,
// saves extracted text/questions, and loads question data for browsing.
import fs from 'fs/promises';
import path from 'path';
import { ROOT, memo } from './notes';
import { guessMeta } from './pyqParse';
import { pyqProblem, fixPyq } from './pyqClean.js';
import { IS_PUBLIC } from './siteMode.js';

export const PYQ = '05_PYQ';
const PYQ_ABS = () => path.join(ROOT, PYQ);
const SKIP = new Set(['_ocr', 'data', 'node_modules', '.git']);

export function pyqAbs(rel) {
  const base = PYQ_ABS();
  const abs = path.resolve(base, rel);
  if (!abs.startsWith(base + path.sep)) return null;
  return abs;
}
const baseName = rel => rel.split('/').pop().replace(/\.pdf$/i, '');

async function walk(rel, out) {
  let entries = [];
  try { entries = await fs.readdir(path.join(PYQ_ABS(), rel), { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) { if (!SKIP.has(e.name)) await walk(r, out); }
    else if (/\.pdf$/i.test(e.name)) out.push(r);
  }
  return out;
}
async function exists(p) { try { await fs.access(p); return true; } catch { return false; } }
async function readJson(p) { try { return JSON.parse(await fs.readFile(p, 'utf8')); } catch { return null; } }

export async function listPapers() {
  const pdfs = (await walk('', [])).sort();
  const papers = [];
  for (const rel of pdfs) {
    const name = baseName(rel);
    const data = await readJson(path.join(PYQ_ABS(), 'data', `${name}.json`));
    const hasOcr = await exists(path.join(PYQ_ABS(), '_ocr', `${name}.txt`));
    const m = guessMeta(rel);
    papers.push({
      rel, name,
      exam: data?.exam || m.exam, year: data?.year ?? m.year, paper: data?.paper || m.paper,
      questions: data?.questions?.length ?? null,
      source: data?.extracted_by || (data ? 'pyq-analysis' : null),
      hasOcr,
    });
  }
  papers.sort((a, b) => (a.exam > b.exam ? -1 : a.exam < b.exam ? 1 : 0) || (b.year || 0) - (a.year || 0) || String(a.paper).localeCompare(String(b.paper)));
  return papers;
}

// One name per subject in PYQ data (QA .57: "Indian society" vs "Indian Society", "Polity" vs "Polity constitution").
const SUBJECT_ALIAS = {
  'polity-constitution': 'polity', 'indian-polity': 'polity', 'polity-governance': 'polity',
  'modern-indian-history': 'modern-history', 'modern-india': 'modern-history', 'history-modern': 'modern-history',
  'ancient-indian-history': 'ancient-history', 'medieval-indian-history': 'medieval-history',
  'indian-society': 'society', 'society-indian': 'society',
  'economy-development': 'economy', 'indian-economy': 'economy', 'economic-development': 'economy',
  'ethics-aptitude': 'ethics', 'ethics-integrity-aptitude': 'ethics',
  'science-technology': 'science-tech', 'science-and-technology': 'science-tech', 'sci-tech': 'science-tech',
  'environment-ecology': 'environment', 'ecology-environment': 'environment',
  'indian-geography': 'geography', 'world-geography': 'geography', 'geography-india-world': 'geography',
  'art-and-culture': 'art-culture', 'culture': 'art-culture',
  'ir': 'international-relations', 'international-relation': 'international-relations',
  'misc-current': 'current-affairs', 'current': 'current-affairs', 'misc': 'current-affairs',
  'society-education-gender': 'society', 'environment-nature': 'environment',
  'infrastructure-industry-energy': 'economy', 'international-history': 'world-history',
};
export const PYQ_SUBJECT_NAMES = { 'world-history': 'World History', 'history-ancient-medieval': 'Ancient & Medieval History', ethics: 'Ethics', essay: 'Essay', 'current-affairs': 'Current Affairs', society: 'Indian Society' };
export function canonSubject(s) {
  if (!s) return s;
  const k = String(s).trim().toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return SUBJECT_ALIAS[k] || k;
}

export const loadQuestions = memo('loadQuestions', async function loadQuestions() {
  const dir = path.join(PYQ_ABS(), 'data');
  let files = [];
  try { files = (await fs.readdir(dir)).filter(f => f.endsWith('.json') && f !== 'all_questions.json'); } catch { return []; }
  const all = [];
  for (const f of files) {
    const d = await readJson(path.join(dir, f));
    if (!d || !Array.isArray(d.questions)) continue;
    for (const q of d.questions) {
      const x = fixPyq({ ...q, exam: d.exam, year: d.year, paper: d.paper, source_file: d.source_file });
      x.subject = canonSubject(x.subject);
      if (IS_PUBLIC && pyqProblem(x)) continue; // public: only questions whose OCR text reads cleanly
      all.push(x);
    }
  }
  all.sort((a, b) => (b.year || 0) - (a.year || 0) || String(a.paper).localeCompare(String(b.paper)) || a.q_no - b.q_no);
  return all;
});

export async function saveExtraction({ rel, ocrText, data, force }) {
  if (!pyqAbs(rel) || !/\.pdf$/i.test(rel)) throw new Error('Bad paper path');
  const name = baseName(rel);
  const dataPath = path.join(PYQ_ABS(), 'data', `${name}.json`);
  const ocrPath = path.join(PYQ_ABS(), '_ocr', `${name}.txt`);
  const existing = await readJson(dataPath);
  if (existing && !force) return { conflict: true, existingSource: existing.extracted_by || 'pyq-analysis', count: existing.questions?.length || 0 };
  await fs.mkdir(path.dirname(ocrPath), { recursive: true });
  await fs.mkdir(path.dirname(dataPath), { recursive: true });
  if (ocrText && (force || !(await exists(ocrPath)))) await fs.writeFile(ocrPath, ocrText, 'utf8');
  // source_file is relative to 05_PYQ, same as the PYQ analysis data
  const payload = { ...data, source_file: rel, extracted_by: 'website-reader', extracted_at: new Date().toISOString() };
  await fs.writeFile(dataPath, JSON.stringify(payload, null, 2), 'utf8');
  return { ok: true, count: data.questions?.length || 0 };
}

export async function saveUpload(fileName, buf) {
  const safe = fileName.replace(/[^A-Za-z0-9._\- ]+/g, '_').replace(/^\.+/, '');
  if (!/\.pdf$/i.test(safe)) throw new Error('Only PDF files');
  const dir = path.join(PYQ_ABS(), 'papers', 'uploads');
  await fs.mkdir(dir, { recursive: true });
  let target = path.join(dir, safe), i = 1;
  while (await exists(target)) target = path.join(dir, safe.replace(/\.pdf$/i, `-${i++}.pdf`));
  await fs.writeFile(target, buf);
  return `papers/uploads/${path.basename(target)}`;
}

// Past questions that look like they are about a topic: the full title as a phrase,
// or (within the same subject) every important word of the title.
const STOP = new Set(['and', 'the', 'of', 'in', 'to', 'for', 'with', 'its', 'india', 'indian', 'other', 'basics', 'part']);
export async function questionsForTopic(title, subject, limit = 8) {
  const all = await loadQuestions();
  const phrase = title.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const words = phrase.split(' ').filter(w => w.length > 3 && !STOP.has(w)).map(w => w.replace(/s$/, ''));
  const scored = [];
  for (const q of all) {
    const text = [q.question, ...(q.statements || []), ...Object.values(q.options || {}), q.topic || ''].join(' ').toLowerCase();
    let score = 0;
    if (phrase.length > 4 && text.includes(phrase.replace(/s$/, ''))) score += 10;
    if (words.length && words.every(w => text.includes(w))) score += 4 + (q.subject === subject ? 3 : 0);
    if (q.topic && words.some(w => q.topic.toLowerCase().includes(w)) && q.subject === subject) score += 3;
    if (score) scored.push({ q, score });
  }
  scored.sort((a, b) => b.score - a.score || (b.q.year || 0) - (a.q.year || 0));
  return scored.slice(0, limit).map(x => x.q);
}

export async function subjectPyqStats(subject) {
  const all = (await loadQuestions()).filter(q => q.subject === subject);
  const byYear = {};
  for (const q of all) if (q.exam === 'prelims') byYear[q.year] = (byYear[q.year] || 0) + 1;
  return { total: all.length, byYear, recent: all.slice(0, 6) };
}
