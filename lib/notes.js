import { sceneVisuals } from './sceneVisuals.js';
import { findYears, markYearsHtml } from './years.js';
// Reads the UPSC notes folder from disk on every request (no caching),
// so pages always show what the note-writing threads saved last.
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { loadPlaces, tagPlaces, placeInfo } from './places.js';
import matter from 'gray-matter';
import * as qe from './questionEngine.js';
import { bankFor } from './questionBank.js';
import { stripComments, isBlank, plain, parseMatter, splitSections, sectionKey } from './noteReader.js';
import { curatedEvents, standaloneLabel, eraNameOk, tidyClause, MONTHS, DATE_RE } from './timelineEngine.js';
export { stripComments, isBlank, plain, splitSections, sectionKey, curatedEvents, standaloneLabel };
import { Marked } from 'marked';
import { IS_PUBLIC } from './siteMode.js';

// The website lives in UPSC_Calude/website, so notes are one level up.
// Public website build: notes are bundled into ./content at build time (scripts/bundle-notes.mjs).
export const ROOT = process.env.NOTES_DIR
  ? path.resolve(process.env.NOTES_DIR)
  : IS_PUBLIC ? path.join(process.cwd(), 'content')
  : path.resolve(process.cwd(), '..');

const PRELIMS = '01_Prelims_GS';
const MAINS = '02_Mains';
// Mains folders with their own topic notes (gs4-ethics, essay…) are subjects too.
const MAINS_SUBJ = new Set();
function scanMains() {
  try { for (const d of fsSync.readdirSync(path.join(ROOT, MAINS), { withFileTypes: true })) if (d.isDirectory() && !d.name.startsWith('_') && fsSync.readdirSync(path.join(ROOT, MAINS, d.name)).some(f => /^\d+.*\.md$/.test(f))) MAINS_SUBJ.add(d.name); } catch {}
}
scanMains();
export const dirOf = slug => (MAINS_SUBJ.has(slug) ? `${MAINS}/${slug}` : `${PRELIMS}/${slug}`);
const isSubjRoot = parts => parts[0] === PRELIMS || (parts[0] === MAINS && MAINS_SUBJ.has(parts[1]));
const SKIP_DIRS = new Set(['website', 'node_modules', '.next', '.git', '_data', 'my-notes']);
const PRIORITY_ORDER = { must: 0, good: 1, low: 2 };

export const LIBRARY_SECTIONS = [
  { dir: '00_Strategy', name: 'Strategy' },
  { dir: '02_Mains', name: 'Mains' },
  { dir: '03_Optional', name: 'Optional' },
  { dir: '04_Revision_Sheets', name: 'Revision sheets' },
  { dir: '05_PYQ', name: 'Past questions (PYQ)' },
  { dir: '06_Current_Affairs', name: 'Current affairs' },
];

// ---------- low level ----------
// File cache: re-read a note only when its modified time changes.
const textCache = new Map();
async function readText(abs) {
  try {
    const st = await fs.stat(abs);
    const hit = textCache.get(abs);
    if (hit && hit.m === st.mtimeMs && hit.size === st.size) return hit.text;
    const text = await fs.readFile(abs, 'utf8');
    textCache.set(abs, { m: st.mtimeMs, size: st.size, text });
    return text;
  } catch { return null; }
}

// Whole-folder fingerprint (names + modified times), checked at most every 2 s.
// Derived data (subjects, cards, graph) is rebuilt only when this changes.
let fpState = { at: 0, value: '' };
async function fingerprint() {
  if (IS_PUBLIC) return 'bundled'; // public build: notes never change while it runs
  const now = Date.now();
  if (now - fpState.at < 2000) return fpState.value;
  const parts = [];
  async function walkFp(rel) {
    let entries = [];
    try { entries = await fs.readdir(path.join(ROOT, rel), { withFileTypes: true }); } catch { return; }
    await Promise.all(entries.map(async e => {
      if (e.name.startsWith('.') || e.name === 'website' || e.name === 'node_modules' || e.name === 'my-notes') return;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) return walkFp(r);
      if (/\.(md|json)$/i.test(e.name) && !/^progress(\.prev)?\.json$/i.test(e.name)) {
        try { const st = await fs.stat(path.join(ROOT, r)); parts.push(`${r}:${st.mtimeMs}:${st.size}`); } catch {}
      }
    }));
  }
  await walkFp('');
  fpState = { at: now, value: parts.sort().join('|') };
  return fpState.value;
}
const memoStore = new Map();
export function memo(name, fn) {
  return async (...args) => {
    const key = name + JSON.stringify(args);
    const fp = await fingerprint();
    const hit = memoStore.get(key);
    if (hit && hit.fp === fp) return hit.value;
    const value = await fn(...args);
    memoStore.set(key, { fp, value });
    return value;
  };
}
async function listDir(abs) {
  try { return await fs.readdir(abs, { withFileTypes: true }); } catch { return []; }
}
function safeJoin(rel) {
  const abs = path.resolve(ROOT, rel);
  if (abs !== ROOT && !abs.startsWith(ROOT + path.sep)) return null;
  return abs;
}
function titleFromFile(file) {
  return file.replace(/\.md$/, '').replace(/^\d+[-_]/, '').replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}
function sortPriority(a, b) {
  return (PRIORITY_ORDER[a.priority] ?? 3) - (PRIORITY_ORDER[b.priority] ?? 3)
    || (a.phase ?? 9) - (b.phase ?? 9)
    || (b.avg_questions_2015_2026 ?? 0) - (a.avg_questions_2015_2026 ?? 0);
}

// ---------- markdown ----------
function makeMarked(baseRelDir) {
  const m = new Marked({ gfm: true, breaks: false });
  m.use({
    renderer: {
      html() { return ''; }, // drop raw HTML / comments from notes
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        let url = href || '#';
        if (/^https?:/i.test(url)) {
          return `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
        }
        if (/\.md(#.*)?$/i.test(url) && !/^[a-z]+:/i.test(url)) {
          const rel = path.posix.normalize(path.posix.join(baseRelDir || '', url.replace(/#.*$/, '')));
          url = docHref(rel);
        } else if (/^[a-z]+:/i.test(url) && !/^mailto:/i.test(url)) {
          url = '#';
        }
        return `<a href="${url}"${title ? ` title="${title}"` : ''}>${text}</a>`;
      },
    },
  });
  return m;
}
export function markYears(html) { return markYearsHtml(html); }
export function renderMd(md, baseRelDir = '') {
  const html = makeMarked(baseRelDir).parse(stripComments(md || ''));
  return markYears(html.replace(/-&gt;|=&gt;/g, '→'));
}

// Map any notes-relative .md path to the best page for it.
export function docHref(rel) {
  const parts = rel.split('/');
  if (isSubjRoot(parts) && parts.length === 3 && parts[2] !== '_index.md') {
    return `/topic/${parts[1]}/${parts[2].replace(/\.md$/, '')}`;
  }
  if (isSubjRoot(parts) && parts.length >= 2) return `/subject/${parts[1]}`;
  return '/doc/' + parts.map(encodeURIComponent).join('/');
}

// Split body into title + "## " sections.
// ---------- subjects & topics ----------
export async function loadSubjectsJson() {
  const raw = await readText(path.join(ROOT, '_data', 'subjects.json'));
  if (!raw) return { exam: {}, subjects: [] };
  let data;
  try { data = JSON.parse(raw); } catch { return { exam: {}, subjects: [], error: 'subjects.json could not be parsed' }; }
  scanMains();
  for (const x of data.subjects || []) if (typeof x.folder === 'string' && x.folder.replace(/\\/g, '/').startsWith(MAINS + '/')) MAINS_SUBJ.add(x.slug);
  const have = new Set((data.subjects || []).map(s => s.slug));
  for (const f of [...MAINS_SUBJ].sort()) {
    if (have.has(f)) continue;
    const idx = await readText(path.join(ROOT, MAINS, f, '_index.md'));
    const im = idx ? parseMatter(idx).meta : {};
    const title = idx ? (im.title || (idx.match(/^#\s+(.+)$/m) || [])[1]) : null;
    data.subjects = [...(data.subjects || []), { slug: f, name: MAINS_NAMES[f] || title || f, priority: ['must', 'good', 'low'].includes(im.priority) ? im.priority : 'good', paper: MAINS_PAPER[f] || 'Mains', mains: true }];
  }
  return data;
}
const MAINS_NAMES = { 'gs4-ethics': 'Ethics (GS4)', essay: 'Essay', gs1: 'GS1: Society & World History', gs2: 'Mains GS2', gs3: 'GS3: Security, Disasters & Agriculture' };
const MAINS_PAPER = { 'gs4-ethics': 'Mains GS4, 250 marks', essay: 'Mains Essay, 250 marks', gs1: 'Mains GS1', gs2: 'Mains GS2', gs3: 'Mains GS3' };

async function loadTopicFile(slug, file) {
  const rel = `${dirOf(slug)}/${file}`;
  const src = await readText(path.join(ROOT, rel));
  if (src == null) return null;
  const { meta, body } = parseMatter(src);
  const parsed = splitSections(body);
  const filled = parsed.sections.filter(s => !isBlank(s.md)).length;
  return { meta, body, parsed, filled, total: parsed.sections.length, rel };
}

// Full picture of every subject and topic, ordered by priority.
export const loadAll = memo('loadAll', async function loadAll() {
  const data = await loadSubjectsJson();
  const subjects = [];
  for (const s of data.subjects || []) {
    const dir = path.join(ROOT, dirOf(s.slug));
    const onDisk = (await listDir(dir)).filter(e => e.isFile() && e.name.endsWith('.md') && e.name !== '_index.md' && !/^pyq-/i.test(e.name)).map(e => e.name);
    const files = [...(s.topics || []).map(t => t.file)];
    for (const f of onDisk.sort()) if (!files.includes(f)) files.push(f);
    const topics = [];
    for (const file of files) {
      const jsonT = (s.topics || []).find(t => t.file === file) || {};
      const t = await loadTopicFile(s.slug, file);
      const meta = t?.meta || {};
      const written = !!t && t.filled > 0;
      const status = String(meta.status || jsonT.status || 'not-started');
      topics.push({
        subject: s.slug,
        file,
        id: file.replace(/\.md$/, ''),
        title: meta.title || t?.parsed.title || jsonT.title || titleFromFile(file),
        status,
        written,
        missing: !t,
        pyq_years: Array.isArray(meta.pyq_years) ? meta.pyq_years : [],
        mains_years: Array.isArray(meta.mains_pyq_years) ? meta.mains_pyq_years.length : 0,
        has_mains: !!t?.parsed.sections.some(x => sectionKey(x.name) === 'mains' && plain(x.md).trim().length > 40),
        priority: meta.priority || s.priority,
        oneline: t ? plain(t.parsed.sections.find(x => sectionKey(x.name) === 'oneline')?.md || '').slice(0, 200) : '',
        hook: t ? plain(t.parsed.sections.find(x => sectionKey(x.name) === 'hook')?.md || '').slice(0, 160) : '',
        filled: t?.filled || 0, total: t?.total || 0,
      });
    }
    subjects.push({ ...s, topics, written: topics.filter(t => t.written).length });
  }
  subjects.sort(sortPriority);
  return { exam: data.exam || {}, subjects, error: data.error };
});

export async function loadSubject(slug) {
  const all = await loadAll();
  const subject = all.subjects.find(s => s.slug === slug);
  if (!subject) return null;
  const idx = await readText(path.join(ROOT, dirOf(slug), '_index.md'));
  let introHtml = '';
  if (idx) {
    const { body } = parseMatter(idx);
    const { intro, sections } = splitSections(body);
    const md = [intro, ...sections.map(s => `## ${s.name}\n${s.md}`)].join('\n\n');
    introHtml = renderMd(rewriteRefs(md, { slug, list: subject.topics || [], subjects: all.subjects }), dirOf(slug));
  }
  return { subject, introHtml, exam: all.exam };
}

// Notes are written for the owner's folder: file paths, paper codes and bare "(see 07)" / "Scene 7"
// cross-references. Readers get titled links and plain words instead (QA .55, user: formatting mistakes).
export function rewriteRefs(md, { slug, list = [], scenes = [], subjects = [] } = {}) {
  if (!md) return md;
  const topicByNum = n => list.find(t => t.written !== false && new RegExp('^0*' + Number(n) + '-').test(t.id || ''));
  const topicById = id => list.find(t => t.id === id);
  let out = md
    // [05_PYQ/by-subject/prelims-polity.md](../../05_PYQ/...) -> all past questions for that subject
    .replace(/\[`?05_PYQ\/by-subject\/(prelims|mains)-([a-z-]+)\.md`?\]\([^)]*\)/g, (_, ex, sub) => ex === 'prelims' ? `[all past Prelims questions on this subject](/pyq/questions?exam=prelims&subject=${sub})` : `[all past Mains questions](/pyq/questions?exam=mains)`)
    .replace(/`?05_PYQ\/by-subject\/(prelims|mains)-([a-z-]+)\.md`?/g, (_, ex, sub) => ex === 'prelims' ? `[all past Prelims questions on this subject](/pyq/questions?exam=prelims&subject=${sub})` : `[all past Mains questions](/pyq/questions?exam=mains)`)
    .replace(/`?05_PYQ\/[A-Za-z0-9_\/.-]*`?/g, '[the past questions page](/pyq/questions)')
    .replace(/`?\b(prelims|mains)-[a-z-]+\.md`?/g, (_, ex) => `[past ${ex === 'mains' ? 'Mains' : 'Prelims'} questions](/pyq/questions?exam=${ex})`)
    // paper codes: "**2021** (CSP-2021-GS1-048):" -> "**2021** (Prelims):"; a lone code -> "Prelims 2021"
    .replace(/(\b(\d{4})\**\s*)\(CS([PM])-\2-[A-Z0-9]+-\d+\)/g, (_, pre, y, k) => `${pre}(${k === 'P' ? 'Prelims' : 'Mains'})`)
    .replace(/\bCS([PM])-(\d{4})-[A-Z0-9]+-\d+\b/g, (_, k, y) => `UPSC ${k === 'P' ? 'Prelims' : 'Mains'} ${y}`)
    // (see 09-statutory-bodies) / (see 07) / see Chapter 05 / (see 10 Amendments)
    .replace(/\bsee (?:[Cc]hapter |[Cc]h\.? ?)?(\d{2})(-[a-z0-9-]+)?(?: [A-Z][A-Za-z&-]*(?: [A-Za-z&-]+){0,3})?(?=[).;,]|$)/gm, (m, n, rest) => {
      const t = (rest && topicById(n + rest)) || topicByNum(n);
      return t ? `see [${t.title}](/topic/${slug}/${t.id})` : 'see the related chapter';
    });
  // public site: strategy/planning files are not published, so their links become plain words
  if (IS_PUBLIC) out = out.replace(/\[([^\]]+)\]\((?:\.\.\/)*00_Strategy\/[^)]+\)/g, '$1');
  // links into another subject: "[Ancient 05](../ancient-history/05-post-mauryan-guptas.md)" -> that chapter's title
  out = out.replace(/\[([^\]]{1,60})\]\((?:\.\.\/)+(?:0[12]_[A-Za-z_]+\/)?([a-z0-9-]+)\/([0-9][a-z0-9-]*)\.md(#[^)]*)?\)/g, (m, text, sub, id) => {
    const s2 = subjects.find(x => x.slug === sub);
    const t = s2?.topics?.find(x => x.id === id);
    const label = /\b\d{2}\b/.test(text) ? (t?.title || text.replace(/^(?:[A-Za-z &]+ )?\d{2}\b ?/, '').trim() || 'the related chapter') : text;
    return t && t.written !== false ? `[${label}](/topic/${sub}/${id})` : label;
  });
  // plain cross-subject numbers: "Ancient 05 (Guptas)", "Medieval History 04" -> that chapter's title as a link
  const SUBJ_WORD = { ancient: 'ancient-history', medieval: 'medieval-history', modern: 'modern-history', polity: 'polity', economy: 'economy', geography: 'geography', environment: 'environment', 'art & culture': 'art-culture', art: 'art-culture', 's&t': 'science-tech', 'science & tech': 'science-tech', science: 'science-tech', ir: 'international-relations' };
  if (subjects.length) out = out.split('\n').map(line => /^\s*#/.test(line) ? line : line.replace(/(?<![\[\w/-])(Ancient|Medieval|Modern|Polity|Economy|Geography|Environment|Art & Culture|Art|S&T|Science & Tech|Science|IR)(?: History)? (\d{2})\b(?: \(([^)]{1,90})\))?(?=\s*(?:[,.;:)]|$| and | or |\u2192))(?![^\[]*\]\()/g, (m, word, num, note) => {
    const sub = SUBJ_WORD[word.toLowerCase()]; const s2 = subjects.find(x => x.slug === sub);
    const t = s2?.topics?.find(x => x.written !== false && new RegExp('^0*' + Number(num) + '-').test(x.id || ''));
    return t ? `[${t.title}](/topic/${sub}/${t.id})` + (note && note.length > 12 && !/\(/.test(t.title) ? ` (${note})` : '') : (note || m);
  })).join('\n');
  // same-subject bare numbers in brackets: "Buddhist art (02)" -> "Buddhist art (see Title)"
  out = out.split('\n').map(line => /^\s*#/.test(line) ? line : line.replace(/ \((\d{2})\)(?![^\[]*\]\()/g, (m, n) => { const t = topicByNum(n); return t ? ` (see [${t.title}](/topic/${slug}/${t.id}))` : m; })).join('\n');
  // existing links whose text is just a chapter number: "[03](03-parliament.md)", "[10 Amendments](...)" -> the chapter's title
  out = out.replace(/\[(\d{2})(?: [^\]]{0,40})?\]\(([^)\s]+)\)/g, (m, n, href) => {
    const id = (href.split('/').pop() || '').replace(/\.md(#.*)?$/, '');
    const t = topicById(id) || (!/^(https?:|\/|#)/.test(href) || /\.md/.test(href) ? topicByNum(n) : null);
    return t ? `[${t.title}](/topic/${slug}/${t.id})` : m;
  });
  // "Scene 7" -> a jump link with the scene's title (not inside headings, which are the scenes themselves)
  if (scenes.length) out = out.split('\n').map(line => /^\s*#/.test(line) ? line : line.replace(/\b[Ss]cene (\d+)\b(?![^\[]*\])/g, (m, n) => {
    const sc = scenes.find(x => x.n === +n);
    return sc ? `[${sc.title.replace(/[\[\]]/g, '')}](#${sc.id})` : m;
  })).join('\n');
  return out;
}

export async function loadTopic(slug, id) {
  const file = id.endsWith('.md') ? id : `${id}.md`;
  if (/[\\/]/.test(file) || /[\\/]/.test(slug)) return null;
  const t = await loadTopicFile(slug, file);
  if (!t) return null;
  const all = await loadAll();
  const subject = all.subjects.find(s => s.slug === slug);
  const list = subject?.topics || [];
  const i = list.findIndex(x => x.file === file);
  const base = dirOf(slug);
  const storyRaw = t.parsed.sections.find(s => sectionKey(s.name) === 'story');
  const sceneList = storyRaw ? storyScenes(storyRaw.md, base).map(x => ({ n: x.n, id: x.id, title: x.title })) : [];
  const refs = { slug, list, scenes: sceneList, subjects: all.subjects };
  const sections = t.parsed.sections.map(s0 => ({ ...s0, md: rewriteRefs(s0.md, refs) })).map(s => ({
    name: s.name,
    key: sectionKey(s.name),
    blank: isBlank(s.md),
    md: sectionKey(s.name) === 'story' ? s.md.split(/\r?\n/).filter(l => !/^\s*\*\*On the board:?\*\*/i.test(l)).join('\n') : s.md,
    html: ['chain', 'story'].includes(sectionKey(s.name)) ? null : renderMd(s.md, base),
    chain: sectionKey(s.name) === 'chain' ? chainBlocks(s.md, base) : null,
    scenes: sectionKey(s.name) === 'story' ? storyScenes(s.md, base) : null,
  }));
  // a drop cap only on a word: a first paragraph that opens with a number ("1. The paper…") keeps plain text
  const nocap = h => (typeof h === 'string' ? h.replace(/<p>(?=\s*(?:<[^>]+>\s*)*[\d(\[“"'])/g, '<p class="nocap">') : h);
  for (const s of sections) { if (s.html) s.html = nocap(s.html); if (s.scenes) for (const sc of s.scenes) sc.html = nocap(sc.html); }
  // Places, species and pictures: first mention in each section becomes a chip.
  const g = await loadPlaces();
  const used = new Set();
  for (const s of sections) {
    const seen = new Set();
    const tag = h => { const r = tagPlaces(h, g, seen); r.ids.forEach(x => used.add(x)); return r.html; };
    // each scene chips its own first mentions, so the board map knows which places belong to it
    if (s.scenes) for (const sc of s.scenes) { const r = tagPlaces(sc.html, g, new Set()); sc.html = r.html; sc.places = r.ids; r.ids.forEach(x => { used.add(x); seen.add(x); }); }
    else if (s.html) s.html = tag(s.html);
    if (s.chain) for (const b of s.chain) {
      if (b.type === 'md') b.html = tag(b.html);
      else for (const st of b.steps) { if (st.html != null) st.html = tag(st.html); if (st.parts) st.parts = st.parts.map(tag); }
    }
    s.places = [...seen];
  }
  // The side board's picture for this subject, and what each scene lights up on it.
  let vis = null;
  for (const s of sections) if (s.scenes) {
    s.vis = sceneVisuals({ slug, id: file.replace(/\.md$/, ''), meta: t.meta, body: t.body || '', scenes: s.scenes, chainLine });
    vis = vis || s.vis;
    for (const sc of s.scenes) delete sc._md;
  }
  const introSeen = new Set();
  const introHtml = isBlank(t.parsed.intro) ? '' : tagPlaces(renderMd(rewriteRefs(t.parsed.intro, refs), base), g, introSeen).html;
  introSeen.forEach(x => used.add(x));
  return {
    places: placeInfo(g, [...used]),
    subject: subject || { slug, name: titleFromFile(slug) },
    meta: t.meta,
    title: t.meta.title || t.parsed.title || titleFromFile(file),
    heading: t.parsed.title,
    introHtml,
    sections,
    status: String(t.meta.status || list[i]?.status || 'not-started'),
    prev: i > 0 ? list[i - 1] : null,
    next: i >= 0 && i < list.length - 1 ? list[i + 1] : null,
    rel: t.rel,
  };
}

// "## The story": one continuous narrative cut into scenes by "### " headings.
// "### Scene 3 · 1919: the reward (1919-20)" -> { n, title, years }.
// "> **UPSC asked (2025):** ..." callouts become exam pins inside the scene.
export function storyScenes(md, base) {
  const scenes = [];
  let cur = { title: '', md: [] };
  const push = () => { if (cur.title || cur.md.join('').trim()) scenes.push(cur); };
  for (const l of stripComments(md).split(/\r?\n/)) {
    const h = l.match(/^###\s+(.*)$/);
    if (h) { push(); cur = { title: h[1].trim(), md: [] }; continue; }
    cur.md.push(l);
  }
  push();
  return scenes.map((sc, i) => {
    // "**On the board:** a → b → c" is drawn as arrows next to the story, not printed in it.
    let board = [];
    sc.md = sc.md.filter(l => {
      const m = l.match(/^\s*\*\*On the board:?\*\*:?\s*(.+)$/i);
      if (!m) return true;
      board = m[1].split(/\s*(?:→|->|=>)\s*/).map(x => x.replace(/\*\*/g, '').trim()).filter(Boolean).slice(0, 8);
      return false;
    });
    let t = sc.title.replace(/[*_`]/g, '');
    const num = t.match(/^scene\s+(\d+)\s*[·:.\-–]\s*/i);
    if (num) t = t.slice(num[0].length);
    const yr = t.match(/\s*\(([^()]*\d{3,4}[^()]*)\)\s*$/);
    if (yr) t = t.slice(0, yr.index);
    const html = renderMd(sc.md.join('\n'), base)
      .replace(/<blockquote>(\s*<p>\s*<strong>\s*UPSC asked)/gi, '<blockquote class="pin">$1');
    return { n: num ? +num[1] : i + 1, title: t.trim(), years: yr ? yr[1].trim() : '', html, board, places: [], id: 'scene-' + (num ? num[1] : i + 1), _md: sc.md.join('\n') };
  });
}

// Turn a causation section into steps. Each top-level list item (or each
// "A -> B -> C" line) becomes a step; anything else stays plain markdown.
export function chainBlocks(md, base) {
  const src = stripComments(md);
  const lines = src.split(/\r?\n/);
  const blocks = [];
  let steps = null, buf = [];
  const flushBuf = () => { if (buf.join('').trim()) blocks.push({ type: 'md', html: renderMd(buf.join('\n'), base) }); buf = []; };
  const flushSteps = () => { if (steps && steps.length) blocks.push({ type: 'steps', steps }); steps = null; };
  let tbl = null; // a markdown table written inside a chain step (e.g. "**What:** | A | B |")
  const flushTbl = () => { if (tbl) { tbl.step.html = (tbl.step.html || '') + '<div class="md steptable">' + renderMd(tbl.lines.join('\n'), base) + '</div>'; tbl = null; } };
  for (const l of lines) {
    if (tbl && /^\s*\|/.test(l)) { tbl.lines.push(l.trim()); continue; }
    flushTbl();
    const item = l.match(/^(\s{0,1})([-*+]|\d+[.)])\s+(.*)$/);
    const arrowLine = !item && /(->|→|=>)/.test(l) && !/^\s/.test(l) && !/^\|/.test(l);
    const tStart = item && (item[3].match(/^\*\*([^*]+?):?\*\*:?\s*(\|.*\|)\s*$/) || item[3].match(/^()(\|.*\|)\s*$/));
    if (tStart) {
      flushBuf();
      if (!steps) steps = [];
      const st = tStart[1] ? { label: tStart[1].replace(/:$/, ''), html: '' } : { html: '' };
      steps.push(st);
      tbl = { step: st, lines: [tStart[2]] };
      continue;
    }
    if (item || arrowLine) {
      flushBuf();
      if (!steps) steps = [];
      const text = item ? item[3] : l.trim();
      const lab = text.match(/^\*\*([^*]+?):?\*\*:?\s*(.*)$/);
      const label = lab ? lab[1].replace(/:$/, '') : null;
      const rest = lab ? lab[2] : text;
      // "A -> B -> C" in one line becomes several linked steps
      const parts = rest.split(/\s*(?:->|→|=>)\s*/).filter(Boolean);
      if (parts.length > 1) steps.push({ arrow: true, label, parts: parts.map(p => inlineMd(p, base)) });
      else if (label && /\*\*(Why|What|Led to|Then|Result|So):?\*\*/i.test(rest)) {
        // "1. **Headline (years):** **Why:** … **What:** … **Led to:** …": headline as the step's
        // title, each Why / What / Led to on its own line under it
        const rows = rest.split(/\s*(?=\*\*(?:Why|What|Led to|Then|Result|So):?\*\*)/i).filter(x => x.trim());
        const html = rows.map(r => {
          const m = r.match(/^\*\*([^*]+?):?\*\*:?\s*(.*)$/s);
          return m ? `<span class="cs-row"><span class="cs-k">${m[1].replace(/:$/, '')}</span> <span class="cs-v">${inlineMd(m[2], base)}</span></span>` : `<span class="cs-row nokey"><span class="cs-v">${inlineMd(r, base)}</span></span>`;
        }).join('');
        steps.push({ label, html, head: true });
      }
      else steps.push(label ? { label, html: inlineMd(rest, base) } : { html: inlineMd(text, base) });
    } else if (steps && /^\s{2,}\S/.test(l)) {
      const last = steps[steps.length - 1];
      if (last.html != null) last.html += ' ' + inlineMd(l.trim(), base);
    } else {
      if (l.trim()) flushSteps();
      buf.push(l);
    }
  }
  flushTbl(); flushSteps(); flushBuf();
  return blocks;
}
function inlineMd(s, base) {
  return markYears('>' + makeMarked(base).parseInline(s).replace(/-&gt;|=&gt;/g, '→')).slice(1);
}

// ---------- library docs ----------
async function walkMd(relDir, out = []) {
  for (const e of await listDir(path.join(ROOT, relDir))) {
    if (e.name.startsWith('.')) continue;
    const rel = relDir ? `${relDir}/${e.name}` : e.name;
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) await walkMd(rel, out); }
    else if (e.isFile() && e.name.toLowerCase().endsWith('.md')) out.push(rel);
  }
  return out;
}

export async function loadLibrary() {
  const groups = [];
  for (const sec of LIBRARY_SECTIONS) {
    const files = (await walkMd(sec.dir)).sort();
    const docs = [];
    for (const rel of files) {
      const src = await readText(path.join(ROOT, rel));
      const { meta, body } = parseMatter(src || '');
      const { title, intro, sections } = splitSections(body);
      const empty = isBlank(intro) && sections.every(s => isBlank(s.md));
      docs.push({ rel, href: docHref(rel), title: meta.title || title || titleFromFile(rel.split('/').pop()), empty, folder: rel.split('/').slice(1, -1).join(' / ') });
    }
    groups.push({ ...sec, docs });
  }
  return groups;
}

export async function loadDoc(relParts) {
  const rel = relParts.map(decodeURIComponent).join('/');
  if (!rel.toLowerCase().endsWith('.md')) return null;
  const abs = safeJoin(rel);
  if (!abs) return null;
  const src = await readText(abs);
  if (src == null) return null;
  const { meta, body } = parseMatter(src);
  const { title } = splitSections(body);
  const dir = rel.split('/').slice(0, -1).join('/');
  return { rel, meta, title: meta.title || title || titleFromFile(rel.split('/').pop()), html: renderMd(body, dir) };
}

// ---------- search ----------
export async function search(q) {
  const terms = q.toLowerCase().split(/\s+/).filter(t => t.length > 1);
  if (!terms.length) return [];
  const files = await walkMd('');
  const results = [];
  for (const rel of files) {
    const src = await readText(path.join(ROOT, rel));
    if (!src) continue;
    const { meta, body } = parseMatter(src);
    const { title } = splitSections(body);
    const name = String(meta.title || title || titleFromFile(rel.split('/').pop()));
    const text = plain(body);
    const lower = text.toLowerCase();
    const nameL = name.toLowerCase();
    if (!terms.every(t => lower.includes(t) || nameL.includes(t))) continue;
    let score = 0;
    for (const t of terms) {
      if (nameL.includes(t)) score += 10;
      score += Math.min(lower.split(t).length - 1, 10);
    }
    // snippet from the prose (no headings), starting at a sentence or word, ending on a word
    const prose = plain(body.replace(/^\s*#{1,6} .*$/gm, '').replace(/^\s*>\s*\*\*[^*]+\*\*\s*$/gm, '')).replace(/\s+/g, ' ').trim() || text;
    const pl = prose.toLowerCase();
    const at = Math.max(0, pl.indexOf(terms[0]));
    let start = Math.max(0, at - 90);
    if (start > 0) { const dot = prose.slice(start, at).search(/[.!?]\s+[A-Z(“"']/); if (dot >= 0) start += dot + 2; else { const sp = prose.indexOf(' ', start); start = sp >= 0 && sp < at ? sp + 1 : start; } }
    let end = Math.min(prose.length, at + 170);
    if (end < prose.length) { const sp = prose.lastIndexOf(' ', end); if (sp > at) end = sp; }
    const startsSentence = start === 0 || /[.!?]\s*$/.test(prose.slice(Math.max(0, start - 3), start));
    const snippet = (startsSentence ? '' : '…') + prose.slice(start, end).trim() + (end < prose.length ? '…' : '');
    results.push({ rel, href: docHref(rel), title: name, snippet, score, where: rel.split('/').slice(0, -1).join(' / ') });
  }
  return results.sort((a, b) => b.score - a.score).slice(0, 60);
}

// ---------- flashcards ----------
// Cards come from: one-line answer, memory hook, causation chain,
// each past-question bullet ("... Answer: ..." splits front/back),
// and any "front :: back" line anywhere in a note.
export const loadCards = memo('loadCards', async function loadCards() {
  const all = await loadAll();
  const cards = [];
  for (const s of all.subjects) {
    for (const t of s.topics) {
      if (!t.written) continue;
      const topic = await loadTopicFile(s.slug, t.file);
      if (!topic) continue;
      const base = dirOf(s.slug);
      const href = `/topic/${s.slug}/${t.id}`;
      const mk = (kind, front, backHtml, n = 0) => cards.push({
        id: `${s.slug}/${t.id}#${kind}${n ? '-' + n : ''}`, subject: s.slug, subjectName: s.name, topic: t.title, href, kind, front, back: backHtml,
      });
      for (const sec of topic.parsed.sections) {
        if (isBlank(sec.md)) continue;
        const key = sectionKey(sec.name);
        if (key === 'oneline') mk('oneline', `${t.title}: what is the core idea in one line?`, renderMd(sec.md, base));
        if (key === 'hook') mk('hook', `${t.title}: what is the memory hook?`, renderMd(sec.md, base));
        if (key === 'chain') mk('chain', `${t.title}: walk through the causation chain (why → what → led to).`, renderMd(sec.md, base));
        if (key === 'pyq') {
          let n = 0;
          for (const line of stripComments(sec.md).split(/\r?\n/)) {
            const m = line.match(/^\s{0,1}([-*+]|\d+[.)])\s+(.*)$/);
            if (!m || line.includes('::')) continue;
            n++;
            const parts = m[2].split(/\s*\b(?:Answer|Ans)\s*[:\-–]\s*/i);
            const front = plain(parts[0]);
            const back = parts.length > 1 ? renderMd(parts.slice(1).join(' ')) : '<p class="muted">Answer from the note: open the topic to check.</p>';
            mk('pyq', front, back, n);
          }
        }
        let c = 0;
        for (const line of stripComments(sec.md).split(/\r?\n/)) {
          const qa = line.replace(/^\s*([-*+]|\d+[.)])\s+/, '').match(/^(.+?)\s::\s(.+)$/);
          if (qa) { c++; mk(`qa-${key}`, plain(qa[1]), renderMd(qa[2], base), c); }
        }
      }
    }
  }
  return { cards, subjects: all.subjects.map(s => ({ slug: s.slug, name: s.name })) };
});

// ---------- active-recall material ----------
// Question rules live in lib/questionEngine.js (one place for every quiz).
export const shapeOf = qe.kindOf;
export const goodTerm = a => !qe.goodAnswer(a);

export function makeClozes(md, ctx) { return qe.extract(md, ctx).items; }

// Ordered steps of a causation chain (for the "rebuild the chain" puzzle).
export function chainSteps(md, base) {
  const steps = [];
  for (const b of chainBlocks(md, base)) {
    if (b.type !== 'steps') continue;
    for (const s of b.steps) {
      if (s.arrow) s.parts.forEach((p, i) => steps.push({ label: i === 0 ? s.label : null, html: p }));
      else if (!/steptable/.test(s.html)) steps.push({ label: s.label || null, html: s.html });
    }
  }
  return steps;
}

export const loadPractice = memo('loadPractice', async function loadPractice() {
  const all = await loadAll();
  const { cards } = await loadCards();
  const clozes = [], chains = [];
  for (const s of all.subjects) {
    for (const t of s.topics) {
      if (!t.written) continue;
      const topic = await loadTopicFile(s.slug, t.file);
      if (!topic) continue;
      const base = dirOf(s.slug);
      const ctx = { subject: s.slug, subjectName: s.name, topic: t.title, topicId: t.id, href: `/topic/${s.slug}/${t.id}` };
      clozes.push(...bankFor(s.slug, t.id).map(b => ({ ...b, subjectName: s.name, topic: t.title })));
      for (const sec of topic.parsed.sections) {
        const key = sectionKey(sec.name);
        if (['oneline', 'chain', 'facts', 'hook', 'story'].includes(key)) clozes.push(...makeClozes(sec.md, ctx));
        if (key === 'chain') {
          const steps = chainSteps(sec.md, base);
          if (steps.length >= 3) chains.push({ id: `${s.slug}/${t.id}#chain`, steps, ...ctx });
        }
      }
    }
  }
  return { cards, clozes, chains, subjects: all.subjects.map(s => ({ slug: s.slug, name: s.name })) };
});


// ---------- connections between topics ----------
// Reads links to other notes: [text](../economy/02-inflation.md), [[economy/02-inflation]],
// or a bare economy/02-inflation(.md). The text after the link on the same line is the reason.
export function extractLinks(md, fromSubject, baseDir) {
  const out = [];
  const base = baseDir || dirOf(fromSubject);
  const add = (target, reason, label) => {
    let t = target.replace(/#.*$/, '').replace(/\.md$/i, '').replace(/\\/g, '/');
    let rel;
    if (t.startsWith('01_Prelims_GS/') || t.startsWith(MAINS + '/')) rel = t;
    else if (t.includes('../') || t.startsWith('./')) rel = path.posix.normalize(path.posix.join(base, t));
    else if (t.includes('/')) { const [a, b] = t.split('/').slice(-2); rel = `${dirOf(a)}/${b}`; }
    else rel = `${base}/${t}`;
    const parts = rel.split('/');
    if (!isSubjRoot(parts) || parts.length !== 3) return;
    out.push({ subject: parts[1], id: parts[2], reason: plain(reason || '').replace(/^[\s:–—\-,]+/, '').slice(0, 220), label });
  };
  for (const line of stripComments(md).split(/\r?\n/)) {
    let found = false;
    for (const m of line.matchAll(/\[([^\]]+)\]\(([^)\s]+\.md(?:#[^)]*)?)\)/gi)) {
      found = true; add(m[2], line.slice(m.index + m[0].length), m[1]);
    }
    for (const m of line.matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)) {
      found = true; add(m[1], line.slice(m.index + m[0].length), m[2]);
    }
    if (!found) {
      const m = line.match(/`?\b([a-z][a-z\-]+\/\d{2}-[a-z0-9\-]+)(?:\.md)?`?/);
      if (m) add(m[1], line.slice(m.index + m[0].length));
    }
  }
  return out;
}

// A connection's reason is the text after a link on a note line; make it a clean sentence:
// chapter numbers become titles ("Economy 04" -> the title), no stray brackets or leading "and", no crumbs.
function cleanReason(r, refs) {
  if (!r) return '';
  if ((String(r).match(/(?:^|[\s,;(])\d{2} [A-Z]/g) || []).length >= 2) return ''; // a list of chapters, not a reason
  let t = rewriteRefs(String(r), refs).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\(see ([^()]+)\)/g, '($1)');
  t = t.trim(); if (t[0] === '(') { let dd = 0; for (let i = 0; i < t.length; i++) { if (t[i] === '(') dd++; else if (t[i] === ')' && --dd === 0) { t = t.slice(1, i) + t.slice(i + 1); break; } } }
  t = t.replace(/\*\*|__|`/g, '').replace(/^[\s.,;:)\]\-–—→]+/, '').replace(/^(and|or|also|plus|then)\s+/i, '').trim();
  let d = 0; for (const ch of t) { if (ch === '(') d++; else if (ch === ')') d--; }
  if (d < 0) t = t.replace(/\)/, ''); if (d > 0) t = t.replace(/\(([^()]*)$/, '$1');
  t = t.replace(/\s*\(\d{2}\)/g, '').trim();
  t = t.replace(/(^|[\s,;(])\d{2} (?=[A-Z])(?!(?:January|February|March|April|May|June|July|August|September|October|November|December)\b)/g, '$1');
  if (t.replace(/[^A-Za-z]/g, '').length < 12) return '';
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?)]$/.test(t) ? t : t + '.';
}

export const loadGraph = memo('loadGraph', async function loadGraph() {
  const all = await loadAll();
  const nodes = new Map();
  for (const s of all.subjects) for (const t of s.topics) {
    nodes.set(`${s.slug}/${t.id}`, { key: `${s.slug}/${t.id}`, subject: s.slug, subjectName: s.name, id: t.id, title: t.title, written: t.written, oneline: t.oneline || '', href: `/topic/${s.slug}/${t.id}` });
  }
  const edges = new Map();
  for (const s of all.subjects) for (const t of s.topics) {
    if (!t.written) continue;
    const topic = await loadTopicFile(s.slug, t.file);
    if (!topic) continue;
    const from = `${s.slug}/${t.id}`;
    for (const sec of topic.parsed.sections) {
      const strong = sectionKey(sec.name) === 'connects';
      for (const l of extractLinks(sec.md, s.slug)) {
        const to = `${l.subject}/${l.id}`;
        if (to === from || !nodes.has(to)) continue;
        const k = [from, to].sort().join('|');
        const e = edges.get(k) || { a: from, b: to, reasons: [], strong: false };
        const why = cleanReason(l.reason, { slug: s.slug, list: s.topics, subjects: all.subjects });
        if (why && !e.reasons.some(r => r.text === why)) e.reasons.push({ from, text: why });
        e.strong = e.strong || strong;
        edges.set(k, e);
      }
    }
  }
  return { nodes: [...nodes.values()], edges: [...edges.values()], subjects: all.subjects.map(s => ({ slug: s.slug, name: s.name })) };
});

// Guided storylines from 00_Strategy/connections-map.md: every heading whose
// section links two or more topic notes becomes a path, in the order written.
export const loadStorylines = memo('loadStorylines', async function loadStorylines() {
  const src = await readText(path.join(ROOT, '00_Strategy', 'connections-map.md'));
  if (src == null) return [];
  const { body } = parseMatter(src);
  const graph = await loadGraph();
  const nodeBy = Object.fromEntries(graph.nodes.map(n => [n.key, n]));
  const out = [];
  let cur = null;
  const flush = () => {
    if (!cur) return;
    const seen = new Set();
    const steps = [];
    for (const l of extractLinks(cur.md.join('\n'), null, '00_Strategy')) {
      const key = `${l.subject}/${l.id}`;
      if (seen.has(key) || !nodeBy[key]) continue;
      seen.add(key);
      steps.push({ ...nodeBy[key], reason: l.reason });
    }
    if (steps.length >= 2) {
      const intro = cur.md.map(x => x.trim()).find(x => x && !/\]\(|\[\[|^[-*+]|^\d+[.)]|^\|/.test(x));
      out.push({ id: cur.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), title: cur.title.replace(/[*_`#]/g, '').trim(), intro: intro ? plain(intro).slice(0, 260) : '', steps, subjects: [...new Set(steps.map(s => s.subject))] });
    }
  };
  for (const line of body.split(/\r?\n/)) {
    const h = line.match(/^#{2,4}\s+(.*)$/);
    if (h) { flush(); cur = { title: h[1], md: [] }; continue; }
    if (cur) cur.md.push(line);
  }
  flush();
  return out;
});

// Atlas: every place/species/picture mentioned anywhere in the notes, with the
// topics that mention it.
export const loadAtlas = memo('loadAtlas', async function loadAtlas() {
  const all = await loadAll();
  const g = await loadPlaces();
  const hits = new Map();
  for (const s of all.subjects) for (const t of s.topics) {
    if (!t.written) continue;
    const topic = await loadTopicFile(s.slug, t.file);
    if (!topic) continue;
    const seen = new Set();
    for (const sec of topic.parsed.sections) tagPlaces(renderMd(sec.md, dirOf(s.slug)), g, seen);
    for (const id of seen) {
      const h = hits.get(id) || [];
      h.push({ key: `${s.slug}/${t.id}`, subject: s.slug, subjectName: s.name, title: t.title, href: `/topic/${s.slug}/${t.id}` });
      hits.set(id, h);
    }
  }
  const info = placeInfo(g, [...hits.keys()]);
  const places = Object.values(info).map(p => ({ ...p, topics: hits.get(p.id) })).sort((a, b) => b.topics.length - a.topics.length || a.name.localeCompare(b.name));
  return { places, kinds: g.kinds, subjects: all.subjects.map(s => ({ slug: s.slug, name: s.name })), total: g.places.length };
});

// ---------- lessons: bite-size beats ----------
// Splits a long narrative section into parts (by ### headings) and each part
// into small blocks (a paragraph, or up to 3 list items), so a lesson can
// reveal one idea at a time. Each part also gets one quick-check question.
export async function lessonParts(sections, base, ctx) {
  const g = await loadPlaces();
  const parts = [];
  for (const sec of sections) {
    const lines = stripComments(sec.md).split(/\r?\n/);
    let cur = null;
    const start = title => { cur = { title, md: [], blocks: [] }; parts.push(cur); };
    let buf = [], listMode = false, listCount = 0;
    const flush = () => {
      const txt = buf.join('\n').trim();
      if (txt) { if (!cur) start(sec.name); cur.blocks.push(txt); }
      buf = []; listMode = false; listCount = 0;
    };
    for (const l of lines) {
      const h = l.match(/^#{3,5}\s+(.*)$/);
      if (h) { flush(); start(h[1].replace(/[*_`]/g, '').trim()); continue; }
      if (cur) cur.md.push(l); else { if (l.trim()) { start(sec.name); cur.md.push(l); } }
      const isItem = /^\s{0,3}([-*+]|\d+[.)])\s+/.test(l);
      if (!l.trim()) { if (!listMode) flush(); continue; }
      if (isItem) {
        if (!listMode) { flush(); listMode = true; }
        if (listCount === 3) { const keep = listMode; flush(); listMode = keep; }
        listCount++;
      } else if (listMode && !/^\s{2,}/.test(l)) { flush(); }
      buf.push(l);
    }
    flush();
  }
  // Questions come from the question engine: each card's quick check is a real fact
  // from that card, with options of the same kind from the same card or chapter.
  const live = parts.filter(p => p.blocks.length);
  const perPart = live.map(p => qe.extract(p.md.join('\n'), ctx).items.map(q => ({ ...q, scene: p.title })));
  const pool = perPart.flat();
  const out = live.map((p, i) => {
    const seen = new Set();
    const blocks = p.blocks.map(b => tagPlaces(renderMd(b, base), g, seen).html);
    const q = qe.pickCheck(perPart[i], pool);
    return { id: `p${i}`, title: p.title, blocks, places: [...seen], keys: keyPoints(p.md.join('\n')),
      check: q ? { text: q.text, answer: q.answer, kind: q.kind, fact: q.fact, prompt: !!q.prompt, options: q.options } : null };
  });
  return { parts: out, places: placeInfo(g, [...new Set(out.flatMap(p => p.places))]) };
}

// Key points of a passage, used to judge a typed answer without AI:
// the bold phrases (what the note itself marks as important) and the years.
export function keyPoints(md, max = 14) { return qe.keyFacts(stripComments(md), max); }

// Sentences with years, in order: a visual timeline when a topic has 3+ dates.
export function timelineFrom(md) {
  const seen = new Map();
  const text = stripComments(md).replace(/^#+.*$/gm, '').replace(/\|/g, ' ');
  for (const sent of text.split(/(?<=[.;!?])\s+|\n+/)) {
    const flat = plain(sent).trim();
    if (flat.length < 12) continue;
    for (const m of flat.matchAll(/\b(1[6-9]\d\d|20[0-3]\d)\b/g)) {
      const y = m[1];
      if (seen.has(y)) continue;
      let label = flat.replace(/^[-*+\d.)\s]+/, '');
      if (label.length > 130) {
        const at = Math.max(0, label.indexOf(y) - 50);
        label = (at ? '…' : '') + label.slice(at, at + 120).trim() + '…';
      }
      seen.set(y, label);
    }
  }
  const list = [...seen.entries()].map(([year, label]) => ({ year: Number(year), label })).sort((a, b) => a.year - b.year);
  return list.length >= 3 ? list.slice(0, 14) : [];
}


export function puzzleEventsFromMd(md, range = [1800, 2030]) {
  const out = [];
  const inRange = y => y >= range[0] && y <= range[1];
  const lines = stripComments(md).split(/\r?\n/).filter(l => l.trim() && !/^\s*\|?\s*:?-{3,}/.test(l) && !/^#{1,6}\s/.test(l));
  for (const raw of lines) {
    if (/^\s*\|/.test(raw)) {
      const cells = raw.split('|').slice(1, -1).map(c => plain(c).trim());
      const ys = findYears(cells.join(' ')).map(h => h.year).filter(inRange);
      const name = cells.slice(0, 2).map(tidyClause).find(c => c && standaloneLabel(c) && c.split(/\s+/).length <= 8);
      if (ys.length && name) out.push({ year: ys[0], label: name, text: cells.filter(Boolean).join(' · '), score: 1.8 });
      continue;
    }
    const line = raw.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').replace(/<!--.*?-->/g, '').replace(/\((?:[^()]*\b(?:asked|PYQ)\b[^()]*)\)/gi, ' ');
    if (/\b(asked|PYQ|Prelims|Mains)\s*(\d{4}|question)/i.test(line)) continue;
    // 1) bold that carries its own year: **Russian Revolution (1917)**, **42nd Amendment, 1976**
    for (const m of line.matchAll(/\*\*([^*]+?)\*\*/g)) {
      const ys = findYears(m[1]).map(h => h.year).filter(inRange);
      if (!ys.length) continue;
      const lab = tidyClause(m[1]);
      if (standaloneLabel(lab)) out.push({ year: ys[0], label: lab, text: plain(line), score: 3 });
    }
    // 2) sentences / clauses that hold a year
    const sentences = line.replace(/\b(Dr|Mr|St|No|vs|v|i\.e|e\.g|c)\.\s/g, '$1§ ').split(/(?<=[.;!?])\s+(?=[A-Z*“"(])/);
    for (let sen of sentences) {
      sen = sen.replace(/§/g, '.');
      const ys = findYears(plain(sen)).map(h => h.year).filter(inRange);
      if (!ys.length) continue;
      const p = plain(sen);
      // "26 November 1949: the Constitution was adopted" / "Berubari case (1960): ..."
      const colon = p.split(/\s?:\s/);
      if (colon.length > 1 && findYears(colon[0]).length && colon[0].length < 60) {
        const head = tidyClause(colon[0]);
        const tail = tidyClause(colon.slice(1).join(': ').split(/[.;]/)[0]);
        const lab = standaloneLabel(tail) && tail.split(/\s+/).length >= 3 ? tail : head;
        if (standaloneLabel(lab)) { out.push({ year: findYears(colon[0])[0].year, label: lab, text: p, score: 2.5 }); continue; }
      }
      const whole = tidyClause(p);
      if (ys.length === 1 && whole.split(/\s+/).length <= 14 && standaloneLabel(whole)) { out.push({ year: ys[0], label: whole, text: p, score: 2 }); continue; }
      for (const chunk of p.split(/[,;]\s+|\s[–-]\s|\s(?=chosen because|because|when|while|which)\b/)) {
        const cy = findYears(chunk).map(h => h.year).filter(inRange);
        if (cy.length !== 1) continue;
        const lab = tidyClause(chunk);
        if (lab.split(/\s+/).length >= 3 && standaloneLabel(lab)) out.push({ year: cy[0], label: lab, text: p, score: 1.5 });
      }
    }
  }
  return out;
}

// ---------- eras: timelines for history-like subjects ----------
// data/eras.json gives each history subject its ages (big periods) and puts
// every chapter on a track with a span. Events are pulled from the notes:
// any list item, table row or paragraph that carries a year becomes an event,
// labelled by its first bold phrase.
const ERA_FILE = path.join(process.cwd(), 'data', 'eras.json');
let eraCfg = null;
// Note folders can bring their own timeline: any *eras.json inside a subject folder
// (e.g. 02_Mains/gs1/world-history-eras.json) gives that subject an era covering just the chapters it lists.
let noteEras = { at: 0, val: {} };
async function eraFromNotes() {
  if (Date.now() - noteEras.at < 5000) return noteEras.val;
  const val = {};
  for (const base of [PRELIMS, MAINS]) {
    for (const d of await listDir(path.join(ROOT, base))) {
      if (!d.isDirectory()) continue;
      for (const f of await listDir(path.join(ROOT, base, d.name))) {
        if (!f.isFile() || !/eras?\.json$/i.test(f.name)) continue;
        try {
          const j = JSON.parse(await readText(path.join(ROOT, base, d.name, f.name)));
          for (const [key, cfg] of Object.entries(j)) if (cfg?.span && cfg.ages && cfg.tracks) val[d.name] = { ...cfg, key, only: true };
        } catch {}
      }
    }
  }
  noteEras = { at: Date.now(), val };
  return val;
}
export async function eraConfig(slug) {
  if (!eraCfg) { try { eraCfg = JSON.parse(await fs.readFile(ERA_FILE, 'utf8')); } catch { eraCfg = {}; } }
  const merged = { ...(await eraFromNotes()), ...eraCfg };
  return slug ? merged[slug] || null : merged;
}
const SKIP_EVENT_SECTIONS = new Set(['pyq', 'mains', 'connects', 'hook']);
export function eventsFromMd(md, sectionName, range = [-1e9, 1e9]) {
  const out = [];
  const lines = stripComments(md).split(/\r?\n/);
  const blocks = [];
  let cur = [], head = sectionName;
  const flush = () => { if (cur.length) blocks.push({ md: cur.join(' '), head }); cur = []; };
  for (const l of lines) {
    if (/^\s*\|?\s*:?-{3,}/.test(l)) continue;
    if (/^#{2,6}\s/.test(l)) { flush(); head = l.replace(/^#+\s*/, ''); continue; }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(l) || /^\s*\|/.test(l)) { flush(); cur.push(l); flush(); continue; }
    if (!l.trim()) { flush(); continue; }
    cur.push(l);
  }
  flush();
  const inRange = y => y >= range[0] && y <= range[1];
  const shortHead = h => { let x = plain(h).replace(/\([^)]*\)/g, '').trim(); if (x.includes(':')) x = x.split(':').slice(1).join(':').trim(); return x; };
  const GENERIC = /^(launched|spread|repression|result|results|programme|significance|constructive|causes?|impact|outcome|why|what|led to|then|background|features?|nature|course|end|aftermath|reaction|response|demands?|leaders?|muslim participation|left and youth|limits|inscriptions|universities|science|texts|economy|art|crafts|geography|origins|literature|decline|councils|coins|secular|religious|discovery|administration|society|architecture|trade|sources?)\b/i;
  for (const b of blocks) {
    const text = plain(b.md);
    const bolds = [...b.md.matchAll(/\*\*([^*]+?)\*\*/g)].map(m => plain(m[1]).replace(/[:(,]+$/, '').trim()).filter(x => x && !/^\d{3,4}s?$/.test(x) && !/^\d/.test(x) && x.length <= 80);
    let label = bolds[0] || text.replace(/^[-*\d.)\s]+/, '').split(/[.;:]/)[0].split(/\s+/).slice(0, 9).join(' ');
    let weight = (bolds.length ? 2 : 1) + ([...b.md.matchAll(/\*\*([^*]+)\*\*/g)].some(m => findYears(m[1]).some(h => inRange(h.year))) ? 1 : 0);
    let inLabel = findYears(label).map(h => h.year).filter(inRange);
    // "Bindusara (297-273 BCE): ..." -> the dated title before the colon is the event
    const body = text.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '');
    const lead = body.split(/\s?:\s/)[0];
    const leadYears = lead.length <= 80 ? findYears(lead).map(h => h.year).filter(inRange) : [];
    if (leadYears.length) {
      let name = lead.replace(/\([^)]*\)/g, ' ').replace(/,?\s*(?:c\.\s*|about\s+)?\d[\d\s–-]*(BCE|BC|CE|AD)?\b/g, ' ').replace(/\s+/g, ' ').replace(/[\s:,.-]+$/, '').trim();
      const short = name.split(/\s*,\s*|\.\s+/)[0].trim();
      if (short.length >= 3) name = short;
      const n = name.split(/\s+/).length;
      if (name.length >= 3 && n <= 8 && !/^(january|february|march|april|may|june|july|august|september|october|november|december)$/i.test(name) && !/\b(of|in|by|the|and|to|on|at)$/i.test(name)) { label = name; inLabel = leadYears; weight = 3; }
    }
    const ys = findYears(text).map(h => h.year).filter(inRange);
    if (!ys.length) continue;
    const year = inLabel[0] ?? ys[0];
    label = label.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').replace(/[\s:,-]+$/, '').trim();
    if (label.length < 3) continue;
    if (GENERIC.test(label) && b.head && shortHead(b.head) && shortHead(b.head).toLowerCase() !== label.toLowerCase()) label = `${shortHead(b.head)}: ${label}`;
    out.push({ year, label, text: text.length > 260 ? text.slice(0, 257).replace(/\s+\S*$/, '') + '…' : text, section: shortHead(b.head) || sectionName, weight });
  }
  return out;
}
export const loadEra = memo('loadEra', async function loadEra(slug) {
  const cfg = await eraConfig(slug);
  if (!cfg) return null;
  const all = await loadAll();
  const s = all.subjects.find(x => x.slug === slug);
  if (!s) return null;
  const chapters = [], events = [];
  const cfs = Object.values(cfg.chapters || {});
  const range = [Math.min(cfg.span[0], ...cfs.map(c => c.from ?? Infinity)), Math.max(cfg.span[1], ...cfs.map(c => c.to ?? -Infinity))];
  for (const t of s.topics) {
    if (cfg.only && !cfg.chapters?.[t.id]) continue;
    const cc = cfg.chapters[t.id] || {};
    const topic = t.written ? await loadTopicFile(slug, t.file) : null;
    const evs = [];
    const seen = new Set();
    if (topic) for (const e of curatedEvents(topic.meta)) {
      const k = e.year + '|' + e.label.toLowerCase();
      if (seen.has(k)) continue; seen.add(k);
      evs.push({ ...e, section: '', id: `${t.id}:${e.year}:${evs.length}`, chapter: t.id });
    }
    const ys = evs.map(e => e.year).sort((a, b) => a - b);
    const q = p => ys[Math.min(ys.length - 1, Math.floor(p * ys.length))];
    const from = cc.from ?? (ys.length ? q(0.08) : null), to = cc.to ?? (ys.length ? q(0.92) : null);
    chapters.push({ id: t.id, title: t.title, href: `/topic/${slug}/${t.id}`, written: t.written, track: cc.track || cfg.tracks[0].id, from, to, count: evs.length });
    events.push(...evs.map(e => ({ ...e, track: cc.track || cfg.tracks[0].id })));
  }
  events.sort((a, b) => a.year - b.year || b.weight - a.weight);
  return { slug, subjectName: s.name, name: cfg.name, span: cfg.span, ages: cfg.ages, tracks: cfg.tracks, chapters, events };
});

// ---- Chapter puzzles (bottom drawer): built from the chapter's own notes ----
const TERM_SKIP = /^(why|what|led to|then|answer|ans|note|tip|trap|result|example|e\.g)$/i;
const cutWords = (s, n) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…');
export function termPairs(md) {
  const out = [];
  for (const raw of stripComments(md).split(/\r?\n/)) {
    const m = raw.match(/^\s*(?:[-*+]|\d+[.)])\s+\*\*([^*]{2,60})\*\*\s*(?:\(([^)]{0,60})\))?\s*(?::|=|->|→|–|—)\s*(.{6,})$/);
    if (!m) continue;
    const term = plain(m[1]).replace(/[:\s]+$/, '').trim();
    if (TERM_SKIP.test(term) || term.length < 2) continue;
    let mean = plain(m[3]).replace(/\s+/g, ' ').trim();
    mean = mean.split(/(?<=[.;])\s/)[0].replace(/[.;]$/, '');
    if (mean.length < 6) continue;
    out.push({ a: term, b: cutWords(mean, 95) });
  }
  return out;
}
export async function chapterPuzzles(slug, id) {
  const t = await loadTopic(slug, id);
  if (!t) return null;
  const filled = t.sections.filter(s => !s.blank && !['pyq', 'connects', 'mains'].includes(s.key));
  const base = dirOf(slug);
  // match the pairs: "**Term**: meaning" lines
  const seen = new Set();
  const terms = filled.flatMap(s => termPairs(s.md)).filter(p => { const k = p.a.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  // cause -> effect: neighbouring steps of each causation chain
  const causes = [];
  const chainSec = t.sections.find(s => s.key === 'chain' && !s.blank);
  if (chainSec) {
    const ent = h => h.replace(/<[^>]+>/g, ' ').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const raw = chainSteps(chainSec.md, base).map(s => ((s.label ? s.label + ': ' : '') + ent(s.html)).replace(/\s+/g, ' ').trim());
    // "Why: X. What: Y. Led to: Z." lines: the cause is X, the effect is Y (and what it led to).
    // Each side shows only its own part, never the whole line (QA: both columns showed the same text).
    const labelled = raw.map(l => {
      const parts = {}; const re = /(?:^|(?<=[.;:!?]\s))(Why|What|Led to|Then)\b\s*:?\s*/g; let m, last = null, lastEnd = 0;
      while ((m = re.exec(l))) { if (last) parts[last] = l.slice(lastEnd, m.index).trim(); last = m[1].toLowerCase(); lastEnd = re.lastIndex; }
      if (last) parts[last] = l.slice(lastEnd).trim();
      const tidy = x => (x || '').replace(/[.;,\s]+$/, '').replace(/^./, c => c.toUpperCase());
      return parts.why && parts.what ? { a: tidy(parts.why), b: tidy(parts.what) + (parts['led to'] ? `, which led to: ${tidy(parts['led to']).replace(/^./, c => c.toLowerCase())}` : '') } : null;
    });
    if (labelled.filter(Boolean).length >= 3) {
      for (const p of labelled) if (p) causes.push({ a: cutWords(p.a, 100), b: cutWords(p.b, 110) });
    } else {
      const steps = raw.map(x => x.replace(/^\s*(why|what|led to|then)\s*:\s*/i, '').trim()).filter(x => x.length > 4);
      for (let i = 0; i + 1 < steps.length; i++) causes.push({ a: cutWords(steps[i], 100), b: cutWords(steps[i + 1], 100) });
    }
  }
  // put it on the timeline: this chapter's dated moments
  let events = [];
  const era0 = await loadEra(slug);
  const era = era0 && era0.chapters.some(c => c.id === id) ? era0 : null;
  {
    // only the hand-checked `events:` list from the note's front matter; no list, no order puzzle
    // same-year events may both appear: the puzzle checks by year, so a tie is right either way
    events = curatedEvents(t.meta).map(e => ({ year: e.year, label: e.label, text: e.text || e.why || e.label }));
  }
  // Polity: where things live in the Constitution
  let parts = [];
  if (slug === 'polity') {
    try {
      const map = JSON.parse(await fs.readFile(path.join(process.cwd(), 'data', 'polity-map.json'), 'utf8'));
      parts = map.blocks.map(b => ({ a: b.name, b: b.where, mine: (b.notes || []).includes(id) }));
    } catch {}
  }
  // places in this chapter that sit on the India map
  let mapPlaces = [], map = null;
  const allPlaces = Object.values(t.places || {});
  const inBox = p => p && Number.isFinite(p.lat) && p.lat > 5.5 && p.lat < 37.5 && p.lng > 66 && p.lng < 99;
  mapPlaces = allPlaces.filter(p => typeof p === 'object' && inBox(p) && !['sea', 'current', 'idea', 'thing', 'species'].includes(p.kind)).map(({ id, name, kind, kindLabel, lat, lng, line }) => ({ id, name, kind, kindLabel, lat, lng, line: line || null }));
  if (mapPlaces.length >= 4) { const { indiaLand } = await import('./indiaMap.js'); map = await indiaLand(); }
  const tf = await loadTopicFile(slug, t.file || `${id}.md`);
  const chainOne = tf ? chainLine(tf.meta, tf.body) : null;
  return { title: t.title, slug, id, isEra: !!era, chainOne, mapPlaces: map ? mapPlaces : [], map, terms: terms.slice(0, 40), causes, events, parts };
}

// One-line chain or concept tree a chapter opens with ("chain:" front matter,
// or a bold "Chain:" / "Concept tree:" line). Split on arrows.
export function chainLine(meta, body) {
  let raw = typeof meta?.chain === 'string' ? meta.chain : typeof meta?.tree === 'string' ? meta.tree : '';
  let kind = meta?.chain ? 'chain' : meta?.tree ? 'tree' : '';
  if (!raw) {
    const m = String(body || '').match(/\*\*(Chain|Concept tree|Tree):\*\*\s*(.+)/i);
    if (m) { raw = m[2]; kind = /chain/i.test(m[1]) ? 'chain' : 'tree'; }
  }
  const steps = raw.split(/\s*(?:→|->|⟶)\s*/).map(s => plain(s).trim()).filter(Boolean);
  return steps.length >= 3 ? { kind, steps } : null;
}
export async function loadChains(slug) {
  const all = await loadAll();
  const s = all.subjects.find(x => x.slug === slug);
  if (!s) return null;
  const rows = [];
  for (const t of s.topics) {
    if (!t.written) continue;
    const f = await loadTopicFile(slug, t.file);
    const c = f && chainLine(f.meta, f.body);
    if (c) rows.push({ id: t.id, title: t.title, href: `/topic/${slug}/${t.id}`, ...c, order: Number(f.meta.study_order) || 99 });
  }
  rows.sort((a, b) => a.order - b.order);
  return { name: s.name, rows };
}

// Syllabus tracker: the audit file, each line resolved to the notes that exist now.
export async function loadSyllabus() {
  const raw = await readText(path.join(ROOT, '_data', 'syllabus-coverage.json'));
  if (!raw) return null;
  let d; try { d = JSON.parse(raw); } catch { return { error: 'The syllabus file could not be read.' }; }
  const all = await loadAll();
  const bySlug = Object.fromEntries(all.subjects.map(s => [s.slug, s]));
  const exists = async rel => { try { await fs.stat(path.join(ROOT, rel)); return true; } catch { return false; } };
  const papers = [];
  for (const p of d.papers || []) {
    const items = [];
    for (const it of p.items || []) {
      const links = [], topics = [];
      for (const rel0 of it.notes || []) {
        const rel = rel0.replace(/\\/g, '/');
        const parts = rel.split('/').filter(Boolean);
        if (isSubjRoot(parts) && parts.length === 2) {
          const s = bySlug[parts[1]];
          if (s) { links.push({ title: s.name, href: `/subject/${s.slug}`, kind: 'subject' }); for (const t of s.topics) if (t.written) topics.push({ key: `${s.slug}/${t.id}`, title: t.title, href: `/topic/${s.slug}/${t.id}` }); }
        } else if (isSubjRoot(parts) && parts.length === 3 && parts[2] !== '_index.md') {
          const s = bySlug[parts[1]]; const id = parts[2].replace(/\.md$/, '');
          const t = s?.topics.find(x => x.id === id);
          if (t) { links.push({ title: t.title, href: `/topic/${s.slug}/${id}`, kind: 'topic', written: t.written }); if (t.written) topics.push({ key: `${s.slug}/${id}`, title: t.title, href: `/topic/${s.slug}/${id}` }); }
        } else if (await exists(rel)) {
          links.push({ title: parts[parts.length - 1].replace(/\.md$/, '').replace(/^\d+-/, '').replace(/[-_]/g, ' ') || parts[parts.length - 2], href: docHref(rel), kind: 'doc' });
        }
      }
      const seen = new Set();
      items.push({ ...it, links, topics: topics.filter(x => !seen.has(x.key) && seen.add(x.key)) });
    }
    papers.push({ id: p.id, name: p.name, marks: p.marks, items });
  }
  return { title: d.title, generated: d.generated, source: d.syllabus_source, legend: d.status_legend || {}, papers };
}
