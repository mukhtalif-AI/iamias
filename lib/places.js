// Places, species and pictures mentioned in the notes.
// data/places.json is a small gazetteer (name, aliases, coordinates or a rough
// line for rivers/ranges, Wikipedia title). We find those names in rendered
// note HTML and turn the first mention in each section into a tappable chip.
// The notes themselves are never changed.
import fs from 'node:fs/promises';
import path from 'node:path';

const FILE = path.join(process.cwd(), 'data', 'places.json');
let cache = { mtime: 0, data: null };

export async function loadPlaces() {
  let st;
  try { st = await fs.stat(FILE); } catch { return { kinds: {}, places: [], byId: {}, re: null, lookup: new Map() }; }
  if (cache.data && cache.mtime === st.mtimeMs) return cache.data;
  const raw = JSON.parse(await fs.readFile(FILE, 'utf8'));
  const byId = {};
  const lookup = new Map(); // exact text → id (case-sensitive); lower-cased key for ci entries
  const terms = [];
  for (const p of raw.places) {
    byId[p.id] = p;
    for (const n of [p.name, ...(p.aliases || [])]) {
      if (!n || n.length < 3) continue;
      const k = p.ci ? n.toLowerCase() : n;
      if (!lookup.has(k)) lookup.set(k, p.id);
      terms.push({ n, ci: !!p.ci });
    }
  }
  // Longest names first so "Gulf of Mannar Marine National Park" wins over "Gulf of Mannar".
  terms.sort((a, b) => b.n.length - a.n.length);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[-‐ ]/g, '[-‐ ]');
  // One regex, case-insensitive; we re-check case for case-sensitive names afterwards.
  const re = terms.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${terms.map(t => esc(t.n)).join('|')})(?![\\p{L}\\p{N}])`, 'giu') : null;
  const data = { kinds: raw.kinds || {}, places: raw.places, byId, re, lookup };
  cache = { mtime: st.mtimeMs, data };
  return data;
}

function resolve(g, text) {
  const exact = g.lookup.get(text) || g.lookup.get(text.replace(/‐/g, '-'));
  if (exact) return exact;
  const lo = text.toLowerCase();
  const id = g.lookup.get(lo);
  return id && g.byId[id]?.ci ? id : null;
}

const SKIP = /^(a|code|pre|h1|h2|h3|h4|h5|h6|button|script|style)$/i;

// Wrap the first mention of each place in `html` (per `seen` set) in a chip.
// Returns { html, ids } — ids in order of first appearance.
export function tagPlaces(html, g, seen = new Set()) {
  if (!html || !g?.re) return { html: html || '', ids: [] };
  const ids = [];
  let depthSkip = 0;
  const out = html.split(/(<[^>]+>)/).map(part => {
    if (part.startsWith('<')) {
      const m = part.match(/^<\s*(\/)?\s*([a-z0-9]+)/i);
      if (m && SKIP.test(m[2]) && !/\/>$/.test(part)) depthSkip += m[1] ? -1 : 1;
      if (depthSkip < 0) depthSkip = 0;
      return part;
    }
    if (depthSkip > 0 || !part.trim()) return part;
    return part.replace(g.re, (txt) => {
      const id = resolve(g, txt);
      if (!id || seen.has(id)) return txt;
      seen.add(id); ids.push(id);
      return `<span class="place k-${g.byId[id].kind}" data-place="${id}" role="button" tabindex="0">${txt}</span>`;
    });
  });
  return { html: out.join(''), ids };
}

// Slim place objects for the browser (what maps and cards need).
export function placeInfo(g, ids) {
  const o = {};
  for (const id of ids) {
    const p = g.byId[id];
    if (!p) continue;
    o[id] = { id, name: p.name, kind: p.kind, kindLabel: g.kinds[p.kind] || p.kind, wiki: p.wiki, lat: p.lat, lng: p.lng, line: p.line };
  }
  return o;
}

export const hasCoords = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
