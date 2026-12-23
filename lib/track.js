'use client';
// Visitor tracker for the PUBLIC site only (lib/siteMode.js). Tells the owner how people move through
// the site so it can be improved: which pages, in what order, how long, how far down, where they leave.
//
// Privacy rules (keep the privacy page in step with these):
//   * no cookies; two random ids: one kept in this browser (visitor), one per sitting (visit)
//   * no IP address and no name or email: location is the host's city-level guess, added on the server
//   * off when the visitor turned it off (Settings), when the browser sends Global Privacy Control or
//     Do Not Track, and for automated browsers
//   * events are sent in small batches when the page is hidden, never one request per click
import { IS_PUBLIC } from './siteMode';
import { currentUser } from './cloud';

const OFF = 'iam.track.off';            // '1' = visitor turned tracking off (not synced: per device)
const VISITOR = 'iam.track.visitor';
const VISIT = 'iam.track.visit';         // sessionStorage: { id, seq, last }
export const PROFILE = 'upsc.profile.v1'; // { gender } from the optional question; synced with the account
const NEW_VISIT_AFTER = 30 * 60 * 1000;

const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '').slice(0, 20);

export function readProfile() { try { return JSON.parse(localStorage.getItem(PROFILE) || 'null'); } catch { return null; } }

export function trackingAllowed() {
  if (!IS_PUBLIC || typeof window === 'undefined') return false;
  try {
    if (localStorage.getItem(OFF) === '1') return false;
    if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || navigator.webdriver) return false;
  } catch { return false; }
  return true;
}
export function setTrackingOff(off) {
  try { off ? localStorage.setItem(OFF, '1') : localStorage.removeItem(OFF); } catch {}
  if (off) { queue.length = 0; try { localStorage.removeItem(VISITOR); sessionStorage.removeItem(VISIT); } catch {} }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('iam:tracking-change'));
}
export const trackingOff = () => { try { return localStorage.getItem(OFF) === '1'; } catch { return false; } };

function visitor() {
  let v = localStorage.getItem(VISITOR);
  if (!v) { v = rid(); localStorage.setItem(VISITOR, v); }
  return v;
}
function visit(bump) {
  let s; try { s = JSON.parse(sessionStorage.getItem(VISIT) || 'null'); } catch {}
  const now = Date.now();
  if (!s || now - (s.last || 0) > NEW_VISIT_AFTER) s = { id: rid(), seq: 0, last: now };
  if (bump) s.seq += 1;
  s.last = now;
  sessionStorage.setItem(VISIT, JSON.stringify(s));
  return s;
}

const queue = [];
function base() {
  const p = readProfile() || {};
  const s = visit(false);
  return {
    visitor: visitor(), visit: s.id, seq: s.seq,
    lang: (navigator.language || '').slice(0, 12), signed_in: !!currentUser(),
    gender: p.gender || undefined,
  };
}
function push(e) {
  if (!trackingAllowed()) return;
  try { queue.push({ ...base(), ...e }); } catch { return; }
  if (queue.length >= 25) flush();
}
export function flush() {
  if (!queue.length) return;
  const body = JSON.stringify({ ev: queue.splice(0, 60) });
  try { if (navigator.sendBeacon && navigator.sendBeacon('/api/e', new Blob([body], { type: 'application/json' }))) return; } catch {}
  fetch('/api/e', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {});
}

// A step worth counting (funnels). Names: a-z and _ only. props: small, no personal details.
//   track('placement_start') · track('placement_done', { pct }) · track('lesson_start', { chapter })
//   track('lesson_pass', { chapter, pct }) · track('lesson_fail', { chapter, pct }) · track('quiz_done', { chapter, pct })
export function track(name, props) { push({ name, props, path: location.pathname }); }

// ---- page views: one 'view' row when a page opens, 'time' rows with visible seconds + scroll depth ----
let page = null; // { path, seq, shown, ms, depth }
function closeTime() {
  if (!page) return;
  if (page.shown) { page.ms += Date.now() - page.shown; page.shown = 0; }
  push({ name: 'time', path: page.path, seq: page.seq, ms: page.ms, depth: page.depth });
}
export function pageView(path) {
  if (!trackingAllowed()) return;
  if (page?.path === path) return;
  if (page) closeTime();
  const s = visit(true);
  const first = s.seq === 1;
  let ref, src;
  if (first) {
    try { const r = document.referrer && new URL(document.referrer); if (r && r.host !== location.host) ref = r.host.replace(/^www\./, ''); } catch {}
    const q = new URLSearchParams(location.search);
    src = [q.get('utm_source'), q.get('utm_medium'), q.get('utm_campaign')].filter(Boolean).join(' / ').slice(0, 80) || undefined;
  }
  page = { path, seq: s.seq, shown: document.visibilityState === 'visible' ? Date.now() : 0, ms: 0, depth: 0 };
  push({ name: 'view', path, seq: s.seq, ref, src });
  onScroll();
}
function onScroll() {
  if (!page) return;
  const h = document.documentElement.scrollHeight - innerHeight;
  const d = h <= 0 ? 100 : Math.min(100, Math.round((scrollY / h) * 100));
  if (d > page.depth) page.depth = d;
}
let started = false;
export function startTracking() {
  if (started || !trackingAllowed()) return;
  started = true;
  let t = 0;
  addEventListener('scroll', () => { if (!t) t = setTimeout(() => { t = 0; onScroll(); }, 400); }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!page) return;
    if (document.visibilityState === 'hidden') { closeTime(); flush(); }
    else { page.shown = Date.now(); visit(false); }
  });
  addEventListener('pagehide', () => { if (page?.shown) closeTime(); flush(); });
}
