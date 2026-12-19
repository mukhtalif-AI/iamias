'use client';
// "Force finish": a self-imposed lock on one chapter until its check is passed.
import { useEffect, useState } from 'react';

const KEY = 'upsc.lock.v1';
const LOG = 'upsc.lock.log';
const STEP = 'upsc.lessonstep.v1';
const EVT = 'upsc-lock-change';

const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const fire = () => window.dispatchEvent(new Event(EVT));

export function startLock({ key, title, subjectName, minutes }) {
  const now = Date.now();
  localStorage.setItem(KEY, JSON.stringify({ key, title, subjectName, startedAt: now, minutes, deadline: minutes ? now + minutes * 60000 : null, extended: false }));
  fire();
}
export function extendLock(min = 15) {
  const cur = read(KEY); if (!cur || cur.extended || !cur.deadline) return;
  localStorage.setItem(KEY, JSON.stringify({ ...cur, deadline: Math.max(cur.deadline, Date.now()) + min * 60000, extended: true, overran: true }));
  fire();
}
export function markOverrun() {
  const cur = read(KEY); if (!cur || cur.overran) return;
  localStorage.setItem(KEY, JSON.stringify({ ...cur, overran: true }));
  fire();
}
function log(entry) {
  const l = read(LOG) || [];
  localStorage.setItem(LOG, JSON.stringify([entry, ...l].slice(0, 50)));
}
export function endLock(how) {
  const cur = read(KEY);
  if (!cur) return;
  const end = Date.now();
  log({ ...cur, how, endedAt: end, took: Math.round((end - cur.startedAt) / 60000), onTime: how === 'finished' && !cur.overran && (!cur.deadline || end <= cur.deadline) });
  localStorage.removeItem(KEY);
  fire();
}
export function lockLog() { return read(LOG) || []; }
export function saveLessonStep(key, i, total, name) {
  const all = read(STEP) || {};
  all[key] = { i, total, name, at: Date.now() };
  localStorage.setItem(STEP, JSON.stringify(all));
  fire();
}
export function lessonStep(key) { return (read(STEP) || {})[key] || null; }

export function useLock() {
  const [lock, setLock] = useState(undefined); // undefined until loaded
  useEffect(() => {
    const load = () => setLock(read(KEY));
    load();
    window.addEventListener(EVT, load); window.addEventListener('storage', load);
    return () => { window.removeEventListener(EVT, load); window.removeEventListener('storage', load); };
  }, []);
  return lock;
}
