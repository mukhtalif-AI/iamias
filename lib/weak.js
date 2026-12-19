'use client';
import { reask } from './questionEngine.js';
// Weak spots: every wrong answer anywhere on the site is noted here with its
// chapter and concept. Missed questions come back later in a different form
// (new options, flipped direction) and clear after 3 right in a row.
// Kept in this browser's localStorage, like the rest of your progress.
import { useEffect, useState } from 'react';

const KEY = 'upsc.weak.v1';
const EVT = 'upsc-weak-change';
export const CLEAR_AFTER = 3;
const GAP_DAYS = [1, 3]; // after 1st and 2nd right answer in a row
const HOUR = 3600e3, DAY = 24 * HOUR;

const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const uniq = a => [...new Set(a.filter(Boolean))];
export const plain = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const slugify = s => plain(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60);

function read() {
  if (typeof window === 'undefined') return {};
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
}
function write(all) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {}
  window.dispatchEvent(new Event(EVT));
}

// item: { kind, concept (unique within chapter), label, chapter, chapterTitle, subject, href, data }
export function logMiss(item, { quiet = false } = {}) {
  if (typeof window === 'undefined' || !item?.kind) return;
  const id = `${item.chapter || 'general'}|${item.kind}|${slugify(item.concept || item.label)}`;
  const all = read();
  const cur = all[id];
  const now = Date.now();
  all[id] = {
    ...(cur || { created: now, hits: 0 }),
    ...item, id,
    misses: (cur?.misses || 0) + 1,
    streak: 0, cleared: false, last: now,
    due: now + 2 * HOUR, // comes back later today, not straight away
  };
  write(all);
  if (!quiet) window.dispatchEvent(new CustomEvent('upsc-weak-noted', { detail: { label: item.label, again: !!cur && !cur.cleared } }));
  return id;
}

// A right answer on something already noted (in its original game or in revision).
export function logHit(id) {
  const all = read(); const it = all[id];
  if (!it || it.cleared) return null;
  const streak = (it.streak || 0) + 1;
  const now = Date.now();
  all[id] = { ...it, streak, hits: (it.hits || 0) + 1, last: now, cleared: streak >= CLEAR_AFTER, clearedAt: streak >= CLEAR_AFTER ? now : undefined, due: now + (GAP_DAYS[streak - 1] || 7) * DAY };
  write(all);
  return all[id];
}
export function findId(chapter, kind, concept) { return `${chapter || 'general'}|${kind}|${slugify(concept)}`; }
export function hitIfNoted(chapter, kind, concept) { const id = findId(chapter, kind, concept); if (read()[id]) logHit(id); }
export function removeWeak(id) { const all = read(); delete all[id]; write(all); }

export function useWeak() {
  const [all, setAll] = useState(null);
  useEffect(() => {
    const load = () => setAll(read());
    load();
    window.addEventListener(EVT, load); window.addEventListener('storage', load);
    return () => { window.removeEventListener(EVT, load); window.removeEventListener('storage', load); };
  }, []);
  return all;
}
export const openItems = all => Object.values(all || {}).filter(x => !x.cleared);
export const dueItems = (all, now = Date.now()) => openItems(all).filter(x => (x.due || 0) <= now).sort((a, b) => (b.misses - a.misses) || (a.due - b.due));

// ---------- making a fresh version of a missed question ----------
// Returns { prompt, sub, options?, answer?, self?, reveal, map? }
const pick = (a, n) => shuffle(a).slice(0, n);
const PAIR_WORDS = {
  terms: [a => `What is “${a}”?`, b => `Which term fits this: “${b}”?`],
  causes: [a => `This happened: “${a}”. What followed from it?`, b => `“${b}”. What led to this?`],
  chain: [a => `In the chain, what comes right after “${a}”?`, b => `What comes just before “${b}”?`],
  parts: [a => `Where in the Constitution is “${a}”?`, b => `What does ${b} deal with?`],
};

export function makeQuestion(it, all = []) {
  const d = it.data || {};
  if (it.kind === 'mcq') {
    // re-asked through the question engine: stored options must still pass its rules
    if (d.bank && Array.isArray(d.options)) { // a hand-written bank question comes back exactly as written
      const q = reask({ bank: true, answer: d.answer, options: d.options, statements: d.statements, qkind: d.qkind }, [], []);
      return { prompt: d.text, statements: d.statements, tail: d.tail, numbering: d.numbering, options: q.options, answer: d.answer, reveal: (d.explain || '').replace(/^You picked “[^”]*”\.\s*/, '') };
    }
    const item = { answer: d.answer, text: d.text, fact: d.fact, subject: it.subject, topicId: d.topicId, scene: d.scene };
    const q = reask(item, uniq(d.distractors || []), []);
    if (!q) return { prompt: d.text.includes('_____') ? d.text.replace('_____', '____') : d.text, self: true, reveal: d.answer };
    return { prompt: d.text, blank: d.text.includes('_____'), options: q.options, answer: d.answer, reveal: d.explain || '' };
  }
  if (it.kind === 'pair') {
    const rel = d.rel || 'terms';
    const others = (d.pool || []).filter(p => p.a !== d.a && p.b !== d.b);
    const flip = others.length >= 2 && (it.misses + (it.hits || 0)) % 2 === 1 ? true : others.length >= 2 && Math.random() < 0.5;
    const [fa, fb] = PAIR_WORDS[rel] || PAIR_WORDS.terms;
    if (!flip || others.length < 2) {
      return { prompt: fa(d.a), options: shuffle([d.b, ...pick(uniq(others.map(o => o.b)), 3)]), answer: d.b, reveal: `${d.a} → ${d.b}` };
    }
    return { prompt: fb(d.b), options: shuffle([d.a, ...pick(uniq(others.map(o => o.a)), 3)]), answer: d.a, reveal: `${d.a} → ${d.b}`, flipped: true };
  }
  if (it.kind === 'order') {
    const ev = d.ev, others = (d.others || []).filter(o => o.year !== ev.year);
    const mode = (it.misses + (it.hits || 0)) % 2 === 0 && others.length ? 'first' : 'when';
    if (mode === 'first') {
      const o = others.sort((a, b) => Math.abs(a.year - ev.year) - Math.abs(b.year - ev.year))[Math.floor(Math.random() * Math.min(3, others.length))];
      const pair = shuffle([ev, o]); const first = ev.year < o.year ? ev : o;
      const later = Math.random() < 0.4;
      const ans = later ? (first === ev ? o : ev) : first;
      return { prompt: later ? 'Which came later?' : 'Which came first?', options: pair.map(x => x.label), answer: ans.label, reveal: pair.map(x => `${x.label}: ${x.yearText || x.year}`).join(' · ') };
    }
    const near = uniq(others.map(o => o.yearText || String(o.year))).filter(y => y !== (ev.yearText || String(ev.year)));
    const fill = [-10, -5, -3, 3, 5, 10].map(k => String(ev.year + k));
    const opts = uniq([...pick(near, 3), ...fill]).slice(0, 3);
    return { prompt: `When was this: “${ev.label}”?`, options: shuffle([ev.yearText || String(ev.year), ...opts]), answer: ev.yearText || String(ev.year), reveal: ev.text || '' };
  }
  if (it.kind === 'lever') {
    const NAMES = { up: '▲ goes up', down: '▼ goes down', same: '● no change' };
    const alts = (d.alts || []).filter(a => a.value !== d.value);
    if (alts.length && (it.misses + (it.hits || 0)) % 2 === 1) {
      const wrong = pick(uniq(alts.map(a => a.lever)), 3);
      return { prompt: `Which of these makes “${d.gauge}” ${d.value === 'up' ? 'go up' : d.value === 'down' ? 'go down' : 'stay unchanged'}?`, options: shuffle([d.lever, ...wrong]), answer: d.lever, reveal: d.note || '', flipped: true };
    }
    return { prompt: `${d.lever}. What happens to “${d.gauge}”?`, options: ['up', 'down', 'same'].map(v => NAMES[v]), answer: NAMES[d.value], reveal: d.note || '' };
  }
  if (it.kind === 'place') {
    const others = (d.others || []);
    if (others.length >= 3 && (it.misses + (it.hits || 0)) % 2 === 1) {
      const km = (a, b) => { const R = 6371, r = Math.PI / 180; const x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
      const opts = pick(others, 3);
      const best = opts.reduce((m, o) => (km(o, d) < km(m, d) ? o : m), opts[0]);
      return { prompt: `Which of these is nearest to ${d.name}?`, options: shuffle(opts.map(o => o.name)), answer: best.name, reveal: `${d.name}${d.where ? ` (${d.where})` : ''}. Picture it on the map.` };
    }
    return { prompt: `Tap where this is: ${d.name}`, map: true, place: d };
  }
  // typed answers: pick the key point you missed out of look-alikes; else self-check
  if (it.kind === 'points') {
    const missed = d.missed || [];
    const pool = uniq((d.pool || []).filter(k => !(d.keys || []).includes(k)));
    if (missed.length && pool.length >= 3) {
      const k = missed[Math.floor(Math.random() * missed.length)];
      return { prompt: `Which of these is a key point of “${d.title}”?`, options: shuffle([k, ...pick(pool, 3)]), answer: k, reveal: `The key points: ${(d.keys || missed).join(', ')}.` };
    }
  }
  return { prompt: d.prompt || `Recall: ${it.label}`, self: true, reveal: d.answer || (d.keys ? d.keys.join(', ') : '') };
}

export function dueLabel(it, now = Date.now()) {
  const ms = (it.due || 0) - now;
  if (ms <= 0) return 'due now';
  if (ms < DAY) return `back in ${Math.max(1, Math.round(ms / HOUR))} h`;
  return `back in ${Math.round(ms / DAY)} day${Math.round(ms / DAY) === 1 ? '' : 's'}`;
}
