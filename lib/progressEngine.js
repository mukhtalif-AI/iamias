'use client';
// The progress engine: one door to everything the learner has done.
//   progress (studied / passed chapters, XP, flashcards)  -> lib/progress.js
//   weak spots (wrong answers, re-ask schedule)           -> lib/weak.js
//   force-finish locks                                    -> lib/lock.js
//   sync between devices (UPSC_Calude/_data/progress.json) -> lib/sync.js
// Components import from here; the stores stay small files behind it.
export * from './progress.js';
export { CLEAR_AFTER, logMiss, logHit, findId, hitIfNoted, removeWeak, useWeak, openItems, dueItems, makeQuestion, dueLabel } from './weak.js';
export * from './lock.js';
export { installSync, pull, onStatus, syncable } from './sync.js';

// The one rule for "finished": a chapter counts only after its lesson check is passed.
export const isPassed = (progress, key) => !!progress?.[key]?.passed;
export const stateOf = (progress, key) => progress?.[key]?.state || 'todo';

// Checks the stored data's shape and lists what looks broken (for the /checker page).
export function auditProgress() {
  const out = [];
  if (typeof localStorage === 'undefined') return out;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith('upsc.')) continue;
    const v = localStorage.getItem(k);
    if (/^\s*[[{]/.test(v || '')) { try { JSON.parse(v); } catch { out.push({ key: k, msg: 'not valid JSON' }); } }
  }
  try {
    const p = JSON.parse(localStorage.getItem('upsc.progress.v1') || '{}');
    for (const [k, e] of Object.entries(p)) if (!e || typeof e !== 'object' || !e.state) out.push({ key: `upsc.progress.v1 → ${k}`, msg: 'entry without a state' });
  } catch {}
  return out;
}
