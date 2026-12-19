// One shared progress record for every device that opens this site (PC browser, phone on home Wi-Fi).
// Kept beside the notes in UPSC_Calude/_data/progress.json, never in the app folder. Written atomically.
import fs from 'fs/promises';
import path from 'path';
import { ROOT } from './notes.js';

export const PROGRESS_FILE = path.join(ROOT, '_data', 'progress.json');
let queue = Promise.resolve();

async function load() {
  try { const j = JSON.parse(await fs.readFile(PROGRESS_FILE, 'utf8')); return j && j.keys ? j : { v: 1, keys: {} }; }
  catch { return { v: 1, keys: {} }; }
}
async function save(j) {
  await fs.mkdir(path.dirname(PROGRESS_FILE), { recursive: true });
  const tmp = `${PROGRESS_FILE}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(j), 'utf8');
  try { await fs.copyFile(PROGRESS_FILE, PROGRESS_FILE.replace(/\.json$/, '.prev.json')); } catch {}
  await fs.rename(tmp, PROGRESS_FILE);
}
export async function readProgress() { return (await load()).keys; }

// changes: { key: { value: string|null, ts: number } }; newer ts wins per key.
export function writeProgress(changes) {
  const run = queue.then(async () => {
    const j = await load();
    let dirty = false;
    for (const [k, c] of Object.entries(changes || {})) {
      if (!/^upsc\.[\w.-]{1,60}$/.test(k) || !c || typeof c.ts !== 'number') continue;
      if (c.value != null && (typeof c.value !== 'string' || c.value.length > 2_000_000)) continue;
      const cur = j.keys[k];
      if (cur && cur.ts > c.ts) continue;
      j.keys[k] = { value: c.value ?? null, ts: c.ts };
      dirty = true;
    }
    if (dirty) { j.updated = Date.now(); await save(j); }
    return j.keys;
  });
  queue = run.catch(() => {});
  return run;
}

// First paint without waiting for JavaScript: the plan pages render from the synced copy on the PC,
// then the browser's own copy takes over. Only the small keys; null when nothing is stored yet.
export async function readSeed() {
  if (process.env.NEXT_PUBLIC_SITE_MODE === 'public') return null; // public: progress lives in each browser / account
  const k = await readProgress();
  const val = key => { try { return k[key]?.value ? JSON.parse(k[key].value) : null; } catch { return null; } };
  const progress = val('upsc.progress.v1');
  return progress ? { progress, placement: val('upsc.placement.v1'), game: val('upsc.game.v1') } : null;
}
