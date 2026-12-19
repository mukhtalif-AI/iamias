// Doubts you ask while reading. One file beside the notes, UPSC_Calude/_data/doubts.json,
// so the PC and the phone share it.
//
// File format (version 1):
// { "version": 1, "doubts": [ {
//     "id": "d-<time>-<rand>", "asked_at": ISO, "status": "open" | "cleared" | "withdrawn",
//     "page": "/topic/economy/00-how-the-economy-works", "scene": "scene-4", "href": page#scene,
//     "subject": "economy", "chapter": "00-how-the-economy-works", "chapter_title": "...", "scene_title": "...",
//     "quote": "the passage you selected (may be empty)", "question": "your doubt in your words (empty = explain the quote)",
//     "terms": ["bold terms of that scene, used to frame a search later"],
//     "cleared_at": ISO, "my_note": "what you found when you cleared it (your words, optional)" } ] }
// Doubts are your own to-clear-later list: you clear them yourself (search, books), nobody answers them.
// The site never deletes a doubt; "withdrawn" hides it. Writes are atomic (tmp file + rename).
import fs from 'fs/promises';
import path from 'path';
import { ROOT } from './notes.js';
import { pageKey, newDoubt, applyDoubtPatch } from './pagePlace.js';
export { pageKey };

export const DOUBTS_FILE = path.join(ROOT, '_data', 'doubts.json');

export async function readDoubts() {
  try { const d = JSON.parse(await fs.readFile(DOUBTS_FILE, 'utf8')); return Array.isArray(d.doubts) ? d.doubts : []; } catch { return []; }
}
async function save(list) {
  await fs.mkdir(path.dirname(DOUBTS_FILE), { recursive: true });
  const tmp = DOUBTS_FILE + '.tmp';
  await fs.writeFile(tmp, JSON.stringify({ version: 1, doubts: list }, null, 2) + '\n', 'utf8');
  await fs.rename(tmp, DOUBTS_FILE);
}
let chain = Promise.resolve();
const locked = fn => (chain = chain.then(fn, fn));

export function addDoubt(b) {
  return locked(async () => {
    const list = await readDoubts();
    const d = newDoubt(b);
    list.push(d); await save(list); return d;
  });
}

export function updateDoubt(id, patch) {
  return locked(async () => {
    const list = await readDoubts(); const d = list.find(x => x.id === id);
    if (!d) throw new Error('No such doubt');
    applyDoubtPatch(d, patch);
    await save(list); return d;
  });
}
