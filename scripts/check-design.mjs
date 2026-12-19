// Design engine check: node scripts/check-design.mjs [--json]
// Which pages are built from components/ui.js, and how much one-off styling is left per file.
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';
const root = new URL('..', import.meta.url).pathname;
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? (['node_modules', '.next', 'design'].includes(f) ? [] : walk(p)) : [p]; });
const files = [...walk(join(root, 'app')), ...walk(join(root, 'components'))].filter(f => /\.(js|css)$/.test(f));
const UI = /from ['"](\.\.\/)+components\/ui['"]|from ['"]\.\/ui['"]/;
const rows = [];
for (const f of files) {
  const src = readFileSync(f, 'utf8'), rel = relative(root, f);
  const hex = (src.match(/#[0-9a-fA-F]{3,8}\b(?![-\w])/g) || []).filter(h => !/^#(s|scene)/.test(h)).length;
  const px = (src.match(/font(-size)?:\s*[^;"]*\d+(\.\d+)?px/g) || []).length;
  const inline = f.endsWith('.js') ? (src.match(/style=\{\{(?!\s*'--)/g) || []).length : 0;
  rows.push({ file: rel, engine: f.endsWith('.js') && UI.test(src), hex, px, inline });
}
const pages = rows.filter(r => /^app\/.*page\.js$/.test(r.file) || /^components\/[A-Z]\w+\.js$/.test(r.file));
if (process.argv.includes('--json')) { console.log(JSON.stringify(rows, null, 1)); process.exit(0); }
const on = pages.filter(r => r.engine).map(r => r.file);
console.log(`On the engine (${on.length}):\n  ${on.join('\n  ') || '(none)'}\n`);
const worst = rows.filter(r => r.hex + r.px + r.inline > 0).sort((a, b) => (b.hex + b.px + b.inline) - (a.hex + a.px + a.inline));
console.log('One-off styling left (hex colours / px font sizes / inline styles):');
for (const r of worst.slice(0, 25)) console.log(`  ${String(r.hex).padStart(4)} ${String(r.px).padStart(4)} ${String(r.inline).padStart(4)}  ${r.file}`);
const tot = worst.reduce((a, r) => [a[0] + r.hex, a[1] + r.px, a[2] + r.inline], [0, 0, 0]);
console.log(`Total: ${tot[0]} hex, ${tot[1]} px font sizes, ${tot[2]} inline styles`);
