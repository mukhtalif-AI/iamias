// Pure matching used by the board engine (server, per scene) and by the story
// board (client, per paragraph on screen). An item carries:
//   keys: lowercase phrases that name it ("lok sabha", "repo rate")
//   arts: [[from, to], ...] article ranges (polity)
//   years: [from, to] (timeline events)
// textHits(text, items) -> ids of items the text talks about, best first.
const ART_RE = /\bart(?:icle)?s?\.?\s*(\d{1,3})([A-Z]{0,2})?(?:\s*(?:[-–]|to|and)\s*(\d{1,3}))?/gi;

export function articlesIn(text) {
  const out = [];
  for (const m of String(text || '').matchAll(ART_RE)) {
    const a = +m[1], b = m[3] ? +m[3] : a;
    if (a > 0 && a <= 400 && b >= a && b - a < 60) out.push([a, b]);
  }
  return out;
}

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const reCache = new Map();
function keyRe(k) {
  let r = reCache.get(k);
  if (!r) { r = new RegExp(`(^|[^a-z0-9])${esc(k)}(?=$|[^a-z0-9])`, 'i'); reCache.set(k, r); }
  return r;
}

export function textHits(text, items, { years = null } = {}) {
  const t = String(text || '').toLowerCase();
  if (!t.trim()) return [];
  const arts = articlesIn(text);
  const score = new Map();
  for (const it of items || []) {
    let s = 0;
    for (const k of it.keys || []) if (k && keyRe(k).test(t)) s += k.length > 12 ? 3 : 2;
    if (it.arts && arts.length) for (const [a, b] of arts) if (it.arts.some(([x, y]) => a <= y && b >= x)) s += 3;
    if (years && it.year != null && years.some(y => Math.abs(y - it.year) <= (it.approx ? 10 : 0))) s += 4;
    if (s) score.set(it.id, s);
  }
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}
