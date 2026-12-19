'use client';
// Keeps every upsc.* record in this browser in step with the shared record on the
// home server (UPSC_Calude/_data/progress.json), so the PC and the phone see the same progress.
// First time a browser joins, its own records are merged in, never thrown away.

import { IS_PUBLIC } from './siteMode';

const LOCAL_ONLY = new Set(['upsc.theme', 'upsc.textsize', 'upsc.focus', 'upsc.map.focus', 'upsc.mynotes.pending', 'upsc.sync.meta', 'upsc.placementrun']);
const META = 'upsc.sync.meta';
const EVENTS = ['upsc-progress-change', 'upsc-weak-change', 'upsc-lock-change'];
export const syncable = k => typeof k === 'string' && k.startsWith('upsc.') && !LOCAL_ONLY.has(k);

let installed = false, applying = false, timer = null, origSet = null, origRemove = null;
const dirty = new Set();

function meta() { try { return JSON.parse(localStorage.getItem(META) || '{}'); } catch { return {}; } }
function saveMeta(m) { (origSet || Storage.prototype.setItem).call(localStorage, META, JSON.stringify(m)); }
const parse = v => { try { return JSON.parse(v); } catch { return v; } };

// ---------- merging two browsers' records (first join only) ----------
const STATE = ['todo', 'read', 'revised', 'confident'];
const stamp = o => {
  if (!o || typeof o !== 'object') return 0;
  let t = 0;
  for (const k of ['at', 'last', 'due', 'created', 'startedAt', 'endedAt', 'clearedAt']) if (typeof o[k] === 'number') t = Math.max(t, o[k]);
  for (const k of ['updated', 'passed', 'date']) if (typeof o[k] === 'string') t = Math.max(t, Date.parse(o[k]) || 0);
  return t;
};
function mergeEntry(key, a, b) {
  if (a == null) return b; if (b == null) return a;
  if (typeof a !== 'object' || typeof b !== 'object') return b;
  if (key === 'upsc.progress.v1') {
    const s = STATE.indexOf(a.state) >= STATE.indexOf(b.state) ? a : b, o = s === a ? b : a;
    const hist = [...(a.history || []), ...(b.history || [])].filter((h, i, arr) => arr.findIndex(x => x.state === h.state && x.date === h.date) === i).slice(-20);
    return { ...o, ...s, passed: s.passed || o.passed, history: hist, updated: [a.updated, b.updated].filter(Boolean).sort().pop() };
  }
  if (key === 'upsc.puzzles.v1') {
    const out = { ...a };
    for (const [m, v] of Object.entries(b)) { const u = out[m]; out[m] = !u ? v : { best: Math.max(u.best || 0, v.best || 0), plays: Math.max(u.plays || 0, v.plays || 0), at: Math.max(u.at || 0, v.at || 0) }; }
    return out;
  }
  return stamp(a) >= stamp(b) ? a : b;
}
function mergeValue(key, local, remote) {
  if (local == null) return remote; if (remote == null) return local;
  const A = parse(local), B = parse(remote);
  if (key === 'upsc.game.v1' && A && B) {
    const days = { ...(A.days || {}) };
    for (const [d, v] of Object.entries(B.days || {})) days[d] = Math.max(days[d] || 0, v);
    const log = (A.log?.date || '') >= (B.log?.date || '') ? A.log : B.log;
    return JSON.stringify({ ...B, ...A, xp: Math.max(A.xp || 0, B.xp || 0), days, log });
  }
  if (Array.isArray(A) && Array.isArray(B)) {
    const seen = new Set(), out = [];
    for (const x of [...A, ...B]) { const k = JSON.stringify(x); if (!seen.has(k)) { seen.add(k); out.push(x); } }
    out.sort((x, y) => stamp(y) - stamp(x));
    return JSON.stringify(out.slice(0, 200));
  }
  if (A && B && typeof A === 'object' && typeof B === 'object') {
    const out = { ...B };
    for (const [k, v] of Object.entries(A)) out[k] = mergeEntry(key, v, B[k]);
    return JSON.stringify(out);
  }
  return local; // plain values (last page, lesson step): keep this browser's
}

// ---------- applying and sending ----------
function announce() { for (const e of EVENTS) window.dispatchEvent(new Event(e)); window.dispatchEvent(new Event('upsc-synced')); }
function applyRemote(k, value) {
  applying = true;
  try { if (value == null) origRemove.call(localStorage, k); else origSet.call(localStorage, k, value); } finally { applying = false; }
}
function markDirty(k) {
  const m = meta(); m.ts = { ...(m.ts || {}), [k]: Date.now() }; saveMeta(m);
  dirty.add(k); clearTimeout(timer); timer = setTimeout(push, 700);
}
async function push() {
  if (!dirty.size) return;
  const m = meta(); const changes = {};
  for (const k of dirty) changes[k] = { value: localStorage.getItem(k), ts: m.ts?.[k] || Date.now() };
  const sent = [...dirty]; dirty.clear();
  try {
    const r = await fetch('/api/progress', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ changes }) });
    if (r.status === 401) { sent.forEach(k => dirty.add(k)); setStatus('signed-out'); return; } // public site, not signed in: keep on this device
    if (!r.ok) throw new Error('save failed');
    setStatus('synced');
  } catch { sent.forEach(k => dirty.add(k)); setStatus('offline'); clearTimeout(timer); timer = setTimeout(push, 8000); }
}
export async function pull() {
  let keys;
  try {
    const r = await fetch('/api/progress', { cache: 'no-store' });
    if (r.status === 401) { setStatus('signed-out'); return; } // public site, not signed in
    if (!r.ok) throw 0; keys = (await r.json()).keys || {};
  }
  catch { setStatus('offline'); return; }
  const m = meta(); m.ts = m.ts || {};
  let changed = false;
  if (!m.joined) {
    // first time this browser joins: merge both sides, keep everything
    const all = new Set([...Object.keys(keys), ...Object.keys(localStorage).filter(syncable)]);
    const now = Date.now();
    for (const k of all) {
      if (!syncable(k)) continue;
      const local = localStorage.getItem(k), remote = keys[k]?.value ?? null;
      const merged = mergeValue(k, local, remote);
      if (merged !== local) { applyRemote(k, merged); changed = true; }
      if (merged !== remote) { m.ts[k] = now; dirty.add(k); }
      else m.ts[k] = keys[k]?.ts || now;
    }
    m.joined = Date.now(); saveMeta(m);
    if (dirty.size) await push();
  } else {
    for (const [k, c] of Object.entries(keys)) {
      if (!syncable(k) || dirty.has(k)) continue;
      if ((c.ts || 0) > (m.ts[k] || 0)) { applyRemote(k, c.value); m.ts[k] = c.ts; changed = true; }
    }
    saveMeta(m);
  }
  setStatus('synced');
  if (changed) announce();
}

let status = 'starting';
const listeners = new Set();
function setStatus(s) { status = s; listeners.forEach(f => f(s)); }
export function onStatus(f) { listeners.add(f); f(status); return () => listeners.delete(f); }

export function installSync() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const proto = Object.getPrototypeOf(localStorage);
  origSet = proto.setItem; origRemove = proto.removeItem;
  proto.setItem = function (k, v) { origSet.call(this, k, v); if (this === localStorage && !applying && syncable(k)) markDirty(k); };
  proto.removeItem = function (k) { origRemove.call(this, k); if (this === localStorage && !applying && syncable(k)) markDirty(k); };
  pull();
  setInterval(() => { if (document.visibilityState === 'visible') pull(); }, 15000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(); else push(); });
  window.addEventListener('pagehide', () => {
    if (!dirty.size || IS_PUBLIC) return; // public site: the visibilitychange push above already sent it
    const m = meta(); const changes = {};
    for (const k of dirty) changes[k] = { value: localStorage.getItem(k), ts: m.ts?.[k] || Date.now() };
    navigator.sendBeacon?.('/api/progress', new Blob([JSON.stringify({ changes })], { type: 'application/json' }));
  });
}

// ---------- public site: accounts ----------
// After signing in, merge this browser's records with the account's (same first-join merge as a new
// device on the PC), so nothing studied before signing in is lost.
export async function rejoin() {
  const m = meta(); delete m.joined; m.ts = {}; saveMeta(m);
  await pull();
}
// After signing out. With clearDevice, this browser forgets the account's records too
// (for shared or cyber-cafe devices); theme and text size stay.
export function leave({ clearDevice = false } = {}) {
  dirty.clear(); clearTimeout(timer);
  if (clearDevice) for (const k of Object.keys(localStorage)) if (syncable(k)) origRemove ? origRemove.call(localStorage, k) : localStorage.removeItem(k);
  const m = meta(); delete m.joined; m.ts = {}; saveMeta(m);
  setStatus('signed-out');
  if (clearDevice) announce();
}
