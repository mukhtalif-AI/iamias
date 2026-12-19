'use client';
// PUBLIC site only. The PC site keeps a visitor's notepad, doubts and progress in files beside the
// notes (/api/mynotes, /api/doubts, /api/progress). A public website must not keep anyone's data on
// its own disk, so here the browser answers those same calls itself:
//   /api/mynotes, /api/doubts -> upsc.mynotes.v1 / upsc.doubts.v1 in this browser's localStorage
//                                (upsc.* keys, so lib/sync.js carries them to the visitor's account)
//   /api/progress             -> the visitor's own rows in the cloud (lib/cloud.js); 401 when signed out
//   /api/pyq/*                -> 404 (paper PDFs and uploads are PC-only)
// The components (NotePad, Doubts, sync) keep calling fetch exactly as on the PC, so nothing else forks.
import { IS_PUBLIC } from './siteMode';
import { placeFor, pageKey, newDoubt, applyDoubtPatch } from './pagePlace';
import { cloudConfigured, currentUser, pullKeys, pushChanges } from './cloud';

export const NOTES_KEY = 'upsc.mynotes.v1';   // { "<folder>/<file>": { title, page, text, updated } }
export const DOUBTS_KEY = 'upsc.doubts.v1';   // { "<id>": doubt (same fields as _data/doubts.json) + at }

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const err = (e, status = 400) => json({ error: String(e?.message || e) }, status);

async function myNotes(method, u, body) {
  const all = read(NOTES_KEY, {});
  if (method === 'GET' && u.searchParams.get('all')) {
    const notes = Object.entries(all).map(([id, n]) => { const [folder, file] = id.split('/'); return { folder, file, title: n.title || file, page: n.page || '/', updated: n.updated || '', text: String(n.text || '').trim() }; });
    return json({ notes: notes.sort((a, b) => String(b.updated).localeCompare(String(a.updated))) });
  }
  if (method === 'GET') {
    const p = placeFor(u.searchParams.get('page') || '/'), n = all[`${p.folder}/${p.file}`];
    return json({ ...p, title: n?.title || '', text: n?.text || '', updated: n?.updated || null });
  }
  if (method === 'PUT') {
    if (String(body.text || '').length > 200000) return err('Note too long', 413);
    const p = placeFor(body.page), id = `${p.folder}/${p.file}`;
    if (!String(body.text || '').trim()) { delete all[id]; write(NOTES_KEY, all); return json({ ...p, removed: true }); }
    const updated = new Date().toISOString();
    all[id] = { title: String(body.title || p.page).slice(0, 200), page: p.page, text: String(body.text).replace(/\r\n/g, '\n'), updated };
    write(NOTES_KEY, all);
    return json({ ...p, updated });
  }
  return err('Method not allowed', 405);
}

async function doubts(method, u, body) {
  const all = read(DOUBTS_KEY, {});
  if (method === 'GET') {
    const page = u.searchParams.get('page');
    const list = Object.values(all).filter(d => d.status !== 'withdrawn').sort((a, b) => String(a.asked_at).localeCompare(String(b.asked_at)));
    return json({ doubts: page ? list.filter(d => d.page === pageKey(page)) : list });
  }
  try {
    if (method === 'POST') { const d = { ...newDoubt(body), at: Date.now() }; all[d.id] = d; write(DOUBTS_KEY, all); return json(d); }
    if (method === 'PATCH') {
      const d = all[body.id]; if (!d) throw new Error('No such doubt');
      applyDoubtPatch(d, body); d.at = Date.now(); write(DOUBTS_KEY, all); return json(d);
    }
  } catch (e) { return err(e); }
  return err('Method not allowed', 405);
}

async function progress(method, body) {
  if (!cloudConfigured || !currentUser()) return json({ signedOut: true }, 401);
  if (method === 'GET') return json({ keys: await pullKeys() });   // a network failure throws: sync shows "offline"
  if (method === 'POST') { await pushChanges(body.changes || {}); return json({ ok: true }); }
  return err('Method not allowed', 405);
}

let installed = false;
export function installPublicApi() {
  if (installed || !IS_PUBLIC || typeof window === 'undefined') return;
  installed = true;
  const real = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url || String(input);
    const u = new URL(url, location.href);
    if (u.origin !== location.origin || !u.pathname.startsWith('/api/')) return real(input, init);
    const method = (init.method || (typeof input === 'object' && input.method) || 'GET').toUpperCase();
    const body = () => { try { return JSON.parse(init.body || '{}'); } catch { return {}; } };
    if (u.pathname === '/api/mynotes') return myNotes(method, u, method === 'GET' ? {} : body());
    if (u.pathname === '/api/doubts') return doubts(method, u, method === 'GET' ? {} : body());
    if (u.pathname === '/api/progress') return progress(method, method === 'GET' ? {} : body());
    if (u.pathname.startsWith('/api/pyq/')) return json({ error: 'Not available on the public site' }, 404);
    return real(input, init); // /api/practice, /api/wiki: served by the site as usual
  };
  // After a sync brings doubts from another device, open lists refresh.
  window.addEventListener('upsc-synced', () => window.dispatchEvent(new Event('upsc-doubts-change')));
}

// Install as soon as this module loads (before any component effect calls fetch).
installPublicApi();
