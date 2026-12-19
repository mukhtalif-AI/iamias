// The note reader. The one parser for every note format (classic template and story format).
// Every page reads notes through here (lib/notes.js re-exports it), and checkNote() flags
// notes that the site would read wrongly, so content can be fixed at the source.
import matter from 'gray-matter';
import { validateChain, validateBoard } from './boardRules.js';

export function stripComments(s) { return (s || '').replace(/<!--[\s\S]*?-->/g, ''); }
export function isBlank(md) { return !stripComments(md).trim(); }
export function plain(md) {
  return tidyMarks(stripComments(md).replace(/```[\s\S]*?```/g, ' '));
}
// Markdown to plain text without breaking words: "**E**very" -> "Every", "accountable **.**" -> "accountable."
export function tidyMarks(md) {
  return String(md || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*+|`+/g, '').replace(/_{3,}/g, ' ')                // bold/italic/code markers: just remove
    .replace(/(^|[\s(])_{1,2}(?=\S)|(?<=\S)_{1,2}(?=[\s).,;:!?]|$)/g, '$1') // _emphasis_ (a long ____ blank stays)
    .replace(/^\s*#+\s*|^\s*>\s?/gm, ' ').replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?)\]])/g, '$1').replace(/([(\[])\s+/g, '$1')
    .trim();
}

// Front matter. Never throws: a broken YAML block keeps the body readable and reports the error.
export function parseMatter(src) {
  try {
    const { data, content } = matter(src);
    return { meta: data || {}, body: content, yamlError: null };
  } catch (e) {
    return { meta: {}, body: String(src).replace(/^---[\s\S]*?\n---\s*\n/, ''), yamlError: String(e.reason || e.message || e).split('\n')[0] };
  }
}

export function splitSections(body) {
  const lines = body.split(/\r?\n/);
  let title = '', inFence = false;
  let cur = { name: '', md: [] };
  const list = [cur];
  for (const l of lines) {
    if (/^```/.test(l)) inFence = !inFence;
    if (!inFence && !title && /^#\s+/.test(l)) { title = l.replace(/^#\s+/, '').trim(); continue; }
    if (!inFence && /^##\s+/.test(l)) { cur = { name: l.replace(/^##\s+/, '').trim(), md: [] }; list.push(cur); continue; }
    cur.md.push(l);
  }
  const out = list.map(s => ({ name: s.name, md: s.md.join('\n').trim() }));
  return { title, intro: out[0].md, sections: out.slice(1) };
}

// Known template sections -> stable keys.
export function sectionKey(name) {
  const n = name.toLowerCase();
  if (n.startsWith('one-line') || n.startsWith('one line') || n.includes('in one breath')) return 'oneline';
  if (n === 'the story' || n.startsWith('the story ')) return 'story';
  if (n.startsWith('causation')) return 'chain';
  if (n.startsWith('key facts')) return 'facts';
  if (n.startsWith('memory hook')) return 'hook';
  if (n.startsWith('past upsc') || n.startsWith('pyq')) return 'pyq';
  if (n.startsWith('mains')) return 'mains';
  if (n.startsWith('connect') || n.startsWith('related') || n.startsWith('links') || n.startsWith('see also')) return 'connects';
  return 'other';
}

export function noteFormat(meta, sections) {
  if (meta?.format === 'story' || sections.some(s => sectionKey(s.name) === 'story')) return 'story';
  return 'classic';
}

// Scenes of a story section: "### Scene 2 · Building the Assembly (1946-47)"
export function sceneList(md) {
  const out = [];
  let cur = null;
  for (const l of stripComments(md).split(/\r?\n/)) {
    const h = l.match(/^###\s+(.*)$/);
    if (h) { cur = { heading: h[1].trim(), md: [] }; out.push(cur); continue; }
    if (cur) cur.md.push(l);
  }
  return out.map(s => {
    const t = s.heading.replace(/[*_`]/g, '');
    const num = t.match(/^scene\s+(\d+)\s*[·:.\-–]\s*/i);
    return { heading: s.heading, n: num ? +num[1] : null, title: (num ? t.slice(num[0].length) : t).trim(), md: s.md.join('\n') };
  });
}

// Everything a page needs from one note file.
export function readNote(src) {
  const { meta, body, yamlError } = parseMatter(src);
  const { title, intro, sections } = splitSections(body);
  const secs = sections.map(s => ({ ...s, key: sectionKey(s.name), blank: isBlank(s.md) }));
  return { meta, body, yamlError, title: meta.title || title, intro, sections: secs, format: noteFormat(meta, secs) };
}

// ---------- note checker ----------
// Issues: { level: 'error' | 'warn', rule, line, msg }. errors break what the site shows; warns weaken it.
// opts.exists(relPath) -> bool checks relative links; opts.validateEvents(meta) adds timeline issues.
// Lines that describe how the notes were made ("every chapter now has ...", "TODO", "auto-generated")
// talk to the authors, not to the student. Checked in chapters, subject _index.md files and 00_Strategy.
const PROCESS_LINE = /(every|each|this|the) (topic|note|chapter|file|section)s? (now has|now have|has been|have been) |subject threads|being written (now|in)|follows the causation template|\ball applied|\*\*Status \(|auto-?generated|^Checked against|are checked against|placeholder file|empty stubs?|not yet written|to be written|coming soon|Notes phase|\bTODO\b/i;
export function processLines(src) {
  const out = [];
  let inFence = false, inFm = false;
  String(src).split(/\r?\n/).forEach((l, i) => {
    if (i === 0 && /^---\s*$/.test(l)) { inFm = true; return; }
    if (inFm) { if (/^---\s*$/.test(l)) inFm = false; return; }
    if (/^```/.test(l)) { inFence = !inFence; return; }
    if (inFence) return;
    const t = l.replace(/<!--.*?-->/g, '').replace(/^\s*([-*>]|\d+\.)\s*/, '');
    if (PROCESS_LINE.test(t)) out.push({ level: 'warn', rule: 'process-line', line: i + 1, msg: 'Line describes how the notes were made; rewrite it as guidance for the student.' });
  });
  return out;
}

export function checkNote(src, opts = {}) {
  const issues = [];
  const add = (level, rule, line, msg) => issues.push({ level, rule, line, msg });
  const note = readNote(src);
  const fmLines = (String(src).match(/^---\r?\n[\s\S]*?\r?\n---\r?\n/) || [''])[0].split('\n').length - 1;
  if (note.yamlError) add('error', 'yaml', 1, `Front matter does not parse: ${note.yamlError}`);
  if (!note.title) add('warn', 'title', 1, 'No title (front matter `title:` or a "# " heading).');
  issues.push(...processLines(src));

  let inFence = false;
  const lines = String(src).split(/\r?\n/);
  lines.forEach((l, i) => {
    const ln = i + 1;
    if (ln <= fmLines) return;
    if (/^```/.test(l)) { inFence = !inFence; return; }
    if (inFence) return;
    const t = l.replace(/<!--.*?-->/g, '').replace(/`[^`]*`/g, '');
    const stars = (t.match(/\*\*/g) || []).length;
    if (stars % 2) add('error', 'bold-unclosed', ln, 'A **bold** span is not closed on this line, so the rest of the line reads as bold and quiz blanks break.');
    for (const m of t.matchAll(/\*\*([^*]*?)\*\*/g)) {
      const b = m[1];
      if (!b.trim()) { add('warn', 'bold-empty', ln, 'Empty bold (****).'); continue; }
      const open = (b.match(/\(/g) || []).length, close = (b.match(/\)/g) || []).length;
      if (open !== close) add('error', 'bold-bracket', ln, `Bold crosses a bracket: **${b.slice(0, 50)}**. Close the bracket inside the bold or move it outside.`);
      if ((b.match(/\[/g) || []).length !== (b.match(/\]/g) || []).length) add('error', 'bold-bracket', ln, `Bold crosses a link bracket: **${b.slice(0, 50)}**.`);
      if (/^\s|\s$/.test(b)) add('warn', 'bold-space', ln, `Bold starts or ends with a space: "**${b.slice(0, 40)}**" (markdown will not render it as bold).`);
    }
    for (const b of validateBoard(t)) add(b.level, 'board', ln, b.msg);
    const call = t.match(/^>\s*\*\*UPSC asked[^*]*\*\*:?\s*(.*)$/i);
    if (call && /\?/.test(call[1]) && !call[1].split('?').slice(1).join('?').trim()) add('warn', 'callout-answer', ln, 'A "UPSC asked" callout asks a question but gives no answer after the "?".');
    for (const m of t.matchAll(/\]\(([^)\s]+\.md)(#[^)]*)?\)/g)) {
      if (opts.exists && !/^[a-z]+:/i.test(m[1]) && !opts.exists(m[1])) add('error', 'link-broken', ln, `Link points to a note that does not exist: ${m[1]}`);
    }
  });

  // tables: every row should have the header's number of cells
  let head = 0;
  lines.forEach((l, i) => {
    if (!/^\s*\|/.test(l)) { head = 0; return; }
    const n = l.trim().replace(/^\||\|$/g, '').split('|').length;
    if (!head) { head = n; return; }
    if (/^\s*\|[\s:\-|]+\|?\s*$/.test(l)) return;
    if (n !== head) add('warn', 'table-cells', i + 1, `Table row has ${n} cells; the header has ${head}.`);
  });

  if (note.format === 'story') {
    const story = note.sections.find(s => s.key === 'story');
    if (!story || story.blank) add('error', 'story-missing', 1, 'Story-format note without a "## The story" section.');
    else {
      const sc = sceneList(story.md);
      if (!sc.length) add('warn', 'scenes', 1, 'The story has no "### Scene N · Title" headings.');
      sc.forEach((s, k) => { if (s.n !== null && s.n !== k + 1) add('warn', 'scene-number', 1, `Scene "${s.heading}" is number ${s.n}; expected ${k + 1}.`); });
    }
  }
  const chain = note.sections.find(s => s.key === 'chain');
  if (chain && !chain.blank) for (const c of validateChain(chain.md)) add(c.level, 'chain', 1, c.msg);
  if (!note.sections.some(s => s.key === 'pyq')) add('warn', 'pyq-missing', 1, 'No "## Past UPSC questions" section.');
  if (opts.validateEvents) for (const e of opts.validateEvents(note.meta)) add(e.level, 'events', 1, e.msg);
  return { format: note.format, title: note.title, issues };
}
