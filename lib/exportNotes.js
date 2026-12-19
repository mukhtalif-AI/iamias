'use client';
// Exporting your notes and highlights: Markdown, Word, or print to PDF.
export function downloadFile(name, content, type = 'text/plain') {
  const blob = new Blob([content], { type: type + ';charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const stamp = () => new Date().toISOString().slice(0, 10);

// notes: [{title, page, folderName, text}], highlights: {path: [{t, s, title}]}
export function notesMarkdown(notes, highlights = {}) {
  const pages = new Map();
  for (const n of notes) pages.set(n.page, { title: n.title, folderName: n.folderName || '', text: n.text, hl: [] });
  for (const [p, list] of Object.entries(highlights)) {
    if (!pages.has(p)) pages.set(p, { title: list[0]?.title || p, folderName: '', text: '', hl: [] });
    pages.get(p).hl = list;
  }
  let out = `# My UPSC notes\n\nExported ${stamp()}. ${pages.size} page${pages.size === 1 ? '' : 's'}.\n`;
  let folder = null;
  for (const [p, n] of [...pages.entries()].sort((a, b) => (a[1].folderName || '~').localeCompare(b[1].folderName || '~') || a[1].title.localeCompare(b[1].title))) {
    if (n.folderName !== folder) { folder = n.folderName; out += `\n\n# ${folder || 'Other pages'}\n`; }
    out += `\n## ${n.title}\n\n_Page: ${p}_\n\n`;
    if (n.text.trim()) out += n.text.trim() + '\n';
    if (n.hl.length) out += `\n### Highlights\n\n` + n.hl.map(h => `- ${h.t}${h.s ? ` _(${h.s})_` : ''}`).join('\n') + '\n';
  }
  return out;
}
export function exportMarkdown(notes, highlights) { downloadFile(`my-upsc-notes-${stamp()}.md`, notesMarkdown(notes, highlights), 'text/markdown'); }
export async function exportWord(notes, highlights) {
  const { marked } = await import('marked');
  const body = marked.parse(notesMarkdown(notes, highlights));
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>My UPSC notes</title><style>body{font-family:Georgia,serif;font-size:12pt;line-height:1.5}h1{font-size:20pt}h2{font-size:15pt;margin-top:18pt}blockquote{border-left:3px solid #0d7480;margin-left:0;padding-left:10pt;color:#333}</style></head><body>${body}</body></html>`;
  downloadFile(`my-upsc-notes-${stamp()}.doc`, html, 'application/msword');
}
