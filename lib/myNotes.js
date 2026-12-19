// Your own notes, one markdown file per website page, in UPSC_Calude/my-notes/<folder>/<page>.md.
// They live beside the study notes (not in the app folder), so they survive updates and browser resets.
import fs from 'fs/promises';
import path from 'path';
import matter from 'gray-matter';
import { ROOT } from './notes.js';

export const MY_DIR = path.join(ROOT, 'my-notes');
import { placeFor } from './pagePlace.js';
export { placeFor };

export async function readNote(page) {
  const p = placeFor(page);
  try {
    const raw = await fs.readFile(path.join(MY_DIR, p.folder, p.file), 'utf8');
    const { data, content } = matter(raw);
    return { ...p, title: data.title || '', text: content.replace(/^\n+/, ''), updated: data.updated || null };
  } catch { return { ...p, text: '', title: '', updated: null }; }
}

export async function writeNote({ page, title, text }) {
  const p = placeFor(page);
  const file = path.join(MY_DIR, p.folder, p.file);
  if (!String(text || '').trim()) {
    // empty note: move the file aside instead of deleting it
    try { await fs.mkdir(path.join(MY_DIR, '_emptied'), { recursive: true }); await fs.rename(file, path.join(MY_DIR, '_emptied', `${p.folder}--${p.file}`)); } catch {}
    return { ...p, removed: true };
  }
  await fs.mkdir(path.dirname(file), { recursive: true });
  const updated = new Date().toISOString();
  const body = matter.stringify(`\n${String(text).replace(/\r\n/g, '\n')}\n`, { title: String(title || p.page).slice(0, 200), page: p.page, updated });
  await fs.writeFile(file, body, 'utf8');
  return { ...p, updated };
}

export async function listNotes() {
  const out = [];
  let dirs = [];
  try { dirs = await fs.readdir(MY_DIR, { withFileTypes: true }); } catch { return out; }
  for (const d of dirs) {
    if (!d.isDirectory() || d.name.startsWith('_')) continue;
    for (const f of await fs.readdir(path.join(MY_DIR, d.name))) {
      if (!f.endsWith('.md')) continue;
      try {
        const raw = await fs.readFile(path.join(MY_DIR, d.name, f), 'utf8');
        const { data, content } = matter(raw);
        out.push({ folder: d.name, file: f, title: data.title || f, page: data.page || '/', updated: data.updated || '', text: content.trim() });
      } catch {}
    }
  }
  return out.sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
}
