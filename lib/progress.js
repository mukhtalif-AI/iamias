'use client';
// Personal study progress, kept in this browser's localStorage.
// (Your note files are never changed by the website.)
import { useEffect, useState, useCallback } from 'react';

const KEY = 'upsc.progress.v1';
const CARDS = 'upsc.cards.v1';
const EVT = 'upsc-progress-change';

export const STUDY_STATES = [
  { id: 'todo', label: 'Not studied' },
  { id: 'read', label: 'Read once' },
  { id: 'revised', label: 'Revised' },
  { id: 'confident', label: 'Confident' },
];

function read(key) {
  if (typeof window === 'undefined') return {};
  try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch { return {}; }
}
function write(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
  window.dispatchEvent(new Event(EVT));
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function useStore(key) {
  const [val, setVal] = useState(null); // null until loaded (avoids hydration mismatch)
  useEffect(() => {
    const load = () => setVal(read(key));
    load();
    window.addEventListener(EVT, load);
    window.addEventListener('storage', load);
    return () => { window.removeEventListener(EVT, load); window.removeEventListener('storage', load); };
  }, [key]);
  const update = useCallback(fn => { const next = fn(read(key)); write(key, next); }, [key]);
  return [val, update];
}

export function useProgress() {
  const [p, update] = useStore(KEY);
  const setTopic = useCallback((tkey, patch) => update(all => {
    const cur = all[tkey] || {};
    const next = { ...cur, ...patch, updated: today() };
    if (patch.state && patch.state !== cur.state && patch.state !== 'todo') {
      next.history = [...(cur.history || []), { state: patch.state, date: today() }].slice(-20);
    }
    return { ...all, [tkey]: next };
  }), [update]);
  const setTopicAward = useCallback((tkey, patch) => {
    const prev = read(KEY)[tkey]?.state || 'todo';
    setTopic(tkey, patch);
    const order = ['todo', 'read', 'revised', 'confident'];
    if (patch.state && order.indexOf(patch.state) > order.indexOf(prev)) award(patch.state === 'read' ? 20 : 15, 'Topic ' + patch.state, patch.state === 'read' ? 'read' : 'revise');
  }, [setTopic]);
  return [p, setTopicAward];
}

// Leitner boxes: 1 = every day ... 5 = monthly.
const INTERVALS = [0, 1, 3, 7, 14, 30];
export function useCards() {
  const [c, update] = useStore(CARDS);
  const grade = useCallback((id, ok) => update(all => {
    const cur = all[id] || { box: 0 };
    const box = ok ? Math.min((cur.box || 0) + 1, 5) : 1;
    return { ...all, [id]: { box, due: addDays(today(), ok ? INTERVALS[box] : 0), seen: (cur.seen || 0) + 1, last: today() } };
  }), [update]);
  const gradeAndAward = useCallback((id, ok) => { grade(id, ok); award(ok ? 5 : 1, ok ? 'Card remembered' : 'Card reviewed', 'cards'); }, [grade]);
  return [c, gradeAndAward];
}

export function exportAll() {
  return JSON.stringify({ exported: new Date().toISOString(), progress: read(KEY), cards: read(CARDS), game: read('upsc.game.v1') }, null, 2);
}
export function importAll(text) {
  const d = JSON.parse(text);
  if (d.progress) write(KEY, d.progress);
  if (d.cards) write(CARDS, d.cards);
  if (d.game) write('upsc.game.v1', d.game);
}
export function resetCards() { write(CARDS, {}); }

// ---------- game layer: XP, levels, streaks ----------
const GAME = 'upsc.game.v1';
export const DAILY_GOAL = 100;

export function award(xp, reason, kind) {
  if (typeof window === 'undefined' || !xp) return;
  const g = read(GAME);
  const d = today();
  const days = { ...(g.days || {}) };
  days[d] = (days[d] || 0) + xp;
  const before = levelOf(g.xp || 0).level;
  const log = g.log?.date === d ? { ...g.log } : { date: d };
  if (kind) log[kind] = (log[kind] || 0) + 1;
  const next = { ...g, xp: (g.xp || 0) + xp, days, log };
  write(GAME, next);
  window.dispatchEvent(new CustomEvent('upsc-xp', { detail: { xp, reason, levelUp: levelOf(next.xp).level > before, goalHit: days[d] >= DAILY_GOAL && days[d] - xp < DAILY_GOAL } }));
}

export function levelOf(xp) {
  // level n needs 50 * n^2 XP: 50, 200, 450, 800 ...
  let level = Math.floor(Math.sqrt(xp / 50));
  const cur = 50 * level * level, nxt = 50 * (level + 1) * (level + 1);
  return { level, into: xp - cur, need: nxt - cur, pct: (xp - cur) / (nxt - cur) };
}

const RANKS = ['Aspirant', 'Reader', 'Note-maker', 'Reviser', 'Answer-writer', 'Prelims-ready', 'Mains warrior', 'Interview-ready', 'Topper material', 'Collector'];
export const rankOf = level => RANKS[Math.min(level, RANKS.length - 1)];

export function streakOf(days) {
  let s = 0, d = today();
  if (!days?.[d]) d = addDays(d, -1); // today not done yet: streak still alive from yesterday
  while (days?.[d]) { s++; d = addDays(d, -1); }
  return s;
}

export function useGame() {
  const [g] = useStore(GAME);
  return g;
}
