// Note checker for the content threads.
//   node scripts/check-notes.mjs "D:\UPSC\UPSC_Calude"            -> report on screen
//   node scripts/check-notes.mjs "D:\UPSC\UPSC_Calude" --json      -> JSON
//   node scripts/check-notes.mjs <root> --file 01_Prelims_GS/polity/00-x.md   -> one chapter
// Exit code 1 when any note has an error. Never edits notes.
import { checkAll } from '../lib/noteCheck.js';
const args = process.argv.slice(2);
const root = args.find(a => !a.startsWith('--')) || process.env.NOTES_DIR || '..';
const only = args.includes('--file') ? args[args.indexOf('--file') + 1].replace(/\\/g, '/') : null;
const r = checkAll(root);
if (only) r.rows = r.rows.filter(x => x.rel === only || x.rel.endsWith(only));
if (args.includes('--json')) { console.log(JSON.stringify(r, null, 1)); process.exit(r.errors ? 1 : 0); }
let errs = 0;
for (const row of r.rows) {
  if (!row.issues.length) continue;
  console.log(`\n${row.rel}  (${row.format}, ${row.questions} questions)`);
  for (const i of row.issues) { if (i.level === 'error') errs++; console.log(`  ${i.level === 'error' ? 'ERROR' : 'warn '} L${i.line} [${i.rule}] ${i.msg}`); }
}
console.log(`\n${r.rows.length} chapters checked: ${r.rows.reduce((n, x) => n + x.issues.filter(i => i.level === 'error').length, 0)} errors, ${r.rows.reduce((n, x) => n + x.issues.filter(i => i.level === 'warn').length, 0)} warnings.`);
process.exit(errs ? 1 : 0);
