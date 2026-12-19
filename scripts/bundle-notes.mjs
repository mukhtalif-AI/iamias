// Copies the notes the PUBLIC website may show into ./content, and checks them before they go public.
//
//   node scripts/bundle-notes.mjs <notes folder> [--out content] [--strict]
//   e.g. node scripts/bundle-notes.mjs D:\UPSC\UPSC_Calude --strict
//
// What goes in (allowlist, nothing else):
//   00_Strategy, 01_Prelims_GS, 02_Mains, 03_Optional, 04_Revision_Sheets, 05_PYQ, 06_Current_Affairs: .md and .json only
//   _data/subjects.json, _data/syllabus-coverage.json
// What never goes in: _data/progress*.json, _data/doubts.json, my-notes, website, PDFs, images, Word files,
//   05_PYQ/_ocr and _tools, any folder starting with "_" or ".", and every path listed in
//   <notes folder>/_data/public-exclude.txt (one path or folder per line, relative, # for comments).
//
// Checks on every copied file (report in <out>/_bundle-report.json):
//   block  personal info (email addresses, phone numbers, Windows drive paths like D:\UPSC) and
//          copyright notices ("©", "all rights reserved"). --strict stops the build on any of these.
//   review names of commercial books and coaching material. Naming a book as a reference is fine;
//          copying its text is not. A person should look at these lines before the first launch.
import fs from 'fs';
import path from 'path';

const args = process.argv.slice(2);
const src = args.find(a => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--out');
const out = path.resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(import.meta.dirname, '..', 'content'));
const strict = args.includes('--strict');
if (!src) { console.error('usage: node scripts/bundle-notes.mjs <notes folder> [--out content] [--strict]'); process.exit(2); }
const SRC = path.resolve(src);
if (!fs.existsSync(path.join(SRC, '_data', 'subjects.json'))) { console.error(`[bundle] ${SRC} has no _data/subjects.json: is this the notes folder?`); process.exit(2); }

const TOP = ['00_Strategy', '01_Prelims_GS', '02_Mains', '03_Optional', '04_Revision_Sheets', '05_PYQ', '06_Current_Affairs'];
const DATA = ['subjects.json', 'syllabus-coverage.json'];
const SKIP_DIRS = new Set(['my-notes', 'website', 'node_modules']);
const exclude = (() => {
  try {
    return fs.readFileSync(path.join(SRC, '_data', 'public-exclude.txt'), 'utf8').split(/\r?\n/)
      .map(l => l.replace(/#.*/, '').trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')).filter(Boolean);
  } catch { return []; }
})();
const excluded = rel => exclude.some(x => rel === x || rel.startsWith(x + '/'));

// ---- checks ----
const RULES = [
  { level: 'block', kind: 'email address', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, ok: m => /@(example\.(com|org)|gov\.in|nic\.in)$/i.test(m) },
  { level: 'block', kind: 'phone number', re: /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g },
  { level: 'block', kind: 'computer path', re: /\b[A-Za-z]:\\[^\s|)*`]*/g },  // any drive path (D:\UPSC, C:\Users\...): private to this PC
  { level: 'block', kind: 'copyright notice', re: /©|\(c\)\s*\d{4}|all rights reserved/gi },
  { level: 'review', kind: 'commercial source named', re: /\b(laxmikanth|lakshmikanth|bipan chandra|nitin singhania|shankar ias|majid husain|ramesh singh|g\.?\s?c\.?\s?leong|vision ias|vajiram|drishti ias|insights ?ias|forum ?ias|next ias|rau'?s ias|jindal|pmf ias|unacademy|byju'?s|study ?iq|sriram'?s ias|the hindu|indian express)\b/gi },
  { level: 'review', kind: 'commercial source named', re: /\bSpectrum(?:'s)?(?= (?:book|modern|publication|edition))/g },
];
const findings = [];
function scan(rel, text) {
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const r of RULES) {
      for (const m of line.matchAll(r.re)) {
        if (r.ok?.(m[0])) continue;
        findings.push({ level: r.level, kind: r.kind, file: rel, line: i + 1, match: m[0], text: line.trim().slice(0, 200) });
      }
    }
  });
}

// ---- copy ----
fs.rmSync(out, { recursive: true, force: true });
let files = 0, bytes = 0;
const skipped = [];
function copyFile(rel) {
  const from = path.join(SRC, rel), to = path.join(out, rel);
  const text = fs.readFileSync(from, 'utf8');
  if (rel.endsWith('.json')) { try { JSON.parse(text); } catch { skipped.push(`${rel} (not valid JSON)`); return; } }
  scan(rel, text);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, text);
  files++; bytes += Buffer.byteLength(text);
}
function walk(rel) {
  for (const e of fs.readdirSync(path.join(SRC, rel), { withFileTypes: true })) {
    const r = `${rel}/${e.name}`;
    if (e.name.startsWith('.') || excluded(r)) { if (excluded(r)) skipped.push(`${r} (public-exclude.txt)`); continue; }
    if (e.isDirectory()) {
      if (e.name.startsWith('_') || SKIP_DIRS.has(e.name)) { skipped.push(`${r}/`); continue; }
      walk(r);
    } else if (/\.(md|json)$/i.test(e.name)) {
      if (rel.startsWith('05_PYQ') && e.name.endsWith('.json') && !rel.startsWith('05_PYQ/data')) { skipped.push(r); continue; }
      copyFile(r);
    } else skipped.push(r);
  }
}
for (const d of TOP) if (fs.existsSync(path.join(SRC, d)) && !excluded(d)) walk(d);
for (const f of DATA) if (fs.existsSync(path.join(SRC, '_data', f))) copyFile(`_data/${f}`);

const block = findings.filter(f => f.level === 'block'), review = findings.filter(f => f.level === 'review');
const report = { bundled_at: new Date().toISOString(), files, bytes, block: block.length, review: review.length, findings, skipped };
fs.writeFileSync(path.join(out, '_bundle-report.json'), JSON.stringify(report, null, 2));

console.log(`[bundle] ${files} files, ${(bytes / 1e6).toFixed(1)} MB -> ${path.relative(process.cwd(), out) || out}`);
console.log(`[bundle] left out ${skipped.length} files/folders (PDFs, private data, tools). Full list in _bundle-report.json`);
const show = (list, n) => list.slice(0, n).forEach(f => console.log(`   ${f.file}:${f.line}  ${f.kind}: "${f.match}"`));
if (block.length) { console.log(`[bundle] ${block.length} line(s) must be fixed before going public:`); show(block, 40); }
if (review.length) {
  const byKind = {};
  for (const f of review) byKind[f.match.toLowerCase()] = (byKind[f.match.toLowerCase()] || 0) + 1;
  console.log(`[bundle] ${review.length} mention(s) of books or coaching sources to look over: ${Object.entries(byKind).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ×${v}`).join(', ')}`);
}
if (strict && block.length) { console.error('[bundle] stopped: fix the lines above (or list the file in _data/public-exclude.txt).'); process.exit(1); }
