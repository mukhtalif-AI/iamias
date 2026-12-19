// Board engine, part 2: the side board's picture for every subject.
// One picture per chapter, picked by subject; each scene says which parts light up.
//   polity         -> mini Constitution building (data/polity-map.json)
//   economy        -> mini money machine (data/economy-machine.json)
//   events: list   -> the chapter's timeline, scene's stretch lit, "you are here"
//   chain / tree   -> the chapter's chain or concept tree, matching steps lit
//   anything else  -> the scene's idea route: its key terms in reading order
// The map of places is drawn by the story board on top of any of these.
// Server-side (reads data files). Matching rules live in lib/visMatch.js.
import fs from 'node:fs';
import path from 'node:path';
import { textHits } from './visMatch.js';
import { curatedEvents } from './timelineEngine.js';
import { findYears } from './years.js';
import { keyFacts } from './questionEngine.js';

const readJson = f => { try { return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', f), 'utf8')); } catch { return null; } };
const plain = html => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ');
const HISTORY = new Set(['ancient-history', 'medieval-history', 'modern-history', 'art-culture', 'gs1']);

// Names people actually write for each part of the building.
const POLITY_SHORT = { amend: 'Amendment', emergency: 'Emergency', 'u-leg': 'Parliament', 'u-exe': 'President & PM', 'u-jud': 'Supreme Court', 's-leg': 'Legislature', 's-exe': 'Governor & CM', 's-jud': 'High Courts', local: 'Panchayats & municipalities', fed: 'Centre–State', money: 'Money sharing', special: 'Special areas', ut: 'UTs', eci: 'Election Commission', cbodies: 'Const. bodies', sbodies: 'Statutory bodies', preamble: 'Preamble', citizen: 'Citizenship', fr: 'Fund. Rights', dpsp: 'DPSP', duties: 'Duties' };
const POLITY_KEYS = {
  amend: ['amendment', 'amend', 'basic structure', 'kesavananda'],
  emergency: ['emergency', "president's rule", 'national emergency', 'financial emergency'],
  'u-leg': ['parliament', 'lok sabha', 'rajya sabha', 'speaker', 'money bill', 'joint sitting'],
  'u-exe': ['president', 'prime minister', 'council of ministers', 'vice-president', 'cabinet', 'attorney general', 'ordinance'],
  'u-jud': ['supreme court', 'chief justice', 'judicial review', 'collegium', 'writ'],
  's-leg': ['state legislature', 'legislative assembly', 'legislative council', 'vidhan sabha'],
  's-exe': ['governor', 'chief minister'],
  's-jud': ['high court', 'high courts'],
  local: ['panchayat', 'panchayats', 'municipal', 'municipality', 'gram sabha', '73rd', '74th', 'local government'],
  fed: ['centre-state', 'union list', 'state list', 'concurrent list', 'seventh schedule', 'inter-state council', 'federal', 'federalism'],
  money: ['finance commission', 'gst', 'goods and services tax', 'consolidated fund', 'grants-in-aid', 'devolution'],
  special: ['fifth schedule', 'sixth schedule', 'scheduled areas', 'tribal areas', 'article 371'],
  ut: ['union territory', 'union territories', 'delhi', 'puducherry'],
  eci: ['election commission', 'elections', 'anti-defection', 'tenth schedule', 'delimitation'],
  cbodies: ['cag', 'upsc', 'comptroller', 'ncsc', 'ncst', 'ncbc', 'constitutional bodies', 'constitutional body'],
  sbodies: ['nhrc', 'cvc', 'cbi', 'lokpal', 'niti aayog', 'statutory body', 'statutory bodies', 'information commission'],
  preamble: ['preamble', 'sovereign', 'socialist', 'secular', 'constituent assembly'],
  citizen: ['citizenship', 'citizen', 'reorganisation of states', 'new states'],
  fr: ['fundamental rights', 'fundamental right', 'right to equality', 'article 21', 'right to life', 'writs'],
  dpsp: ['directive principles', 'dpsp', 'dpsps'],
  duties: ['fundamental duties', 'duties'],
};
const ECON_KEYS = {
  rbi: ['rbi', 'reserve bank', 'monetary policy', 'central bank'],
  banks: ['bank', 'banks', 'npa', 'npas', 'credit', 'loan', 'loans', 'deposits'],
  house: ['household', 'households', 'consumer', 'consumers', 'savings', 'consumption', 'workers', 'wages'],
  firms: ['firm', 'firms', 'companies', 'company', 'industry', 'industries', 'investment', 'msme', 'msmes', 'factories'],
  govt: ['government', 'budget', 'fiscal', 'tax', 'taxes', 'gst', 'subsidy', 'subsidies', 'spending', 'borrowing'],
  farm: ['farmer', 'farmers', 'agriculture', 'msp', 'crop', 'crops', 'rural'],
  world: ['export', 'exports', 'import', 'imports', 'fdi', 'fpi', 'trade', 'wto', 'current account', 'balance of payments', 'rupee', 'dollar'],
};
const GAUGE_KEYS = {
  inflation: ['inflation', 'cpi', 'wpi', 'prices'], growth: ['gdp', 'growth'], rates: ['interest rate', 'interest rates', 'repo'],
  money: ['money supply', 'liquidity'], rupee: ['rupee', 'exchange rate'], fd: ['fiscal deficit'], cad: ['current account deficit', 'cad'],
};

function partsOf(where) {
  const arts = [];
  for (const m of String(where).matchAll(/(\d{1,3})[A-Z]{0,3}(?:\s*-\s*(\d{1,3}))?/g)) arts.push([+m[1], m[2] ? +m[2] : +m[1]]);
  return /Art\./.test(where) ? arts : [];
}

function polity(id) {
  const d = readJson('polity-map.json'); if (!d) return null;
  const items = d.blocks.map(b => ({
    id: b.id, short: POLITY_SHORT[b.id] || b.name, zone: b.zone, floor: b.floor || '', col: b.col || '', name: b.name, where: b.where,
    keys: [b.name.toLowerCase(), ...(POLITY_KEYS[b.id] || [])], arts: partsOf(b.where), home: (b.notes || []).includes(id),
  }));
  return { kind: 'building', items };
}

function economy(id) {
  const d = readJson('economy-machine.json'); if (!d) return null;
  const items = d.nodes.map(n => ({
    id: n.id, name: n.name, x: n.x, y: n.y,
    keys: [n.name.toLowerCase(), ...(ECON_KEYS[n.id] || []), ...(n.terms || []).map(t => t.toLowerCase())],
    home: (n.notes || []).includes(id),
  }));
  const gauges = d.gauges.map(g => ({ id: 'g-' + g.id, name: g.name, keys: [g.name.toLowerCase(), ...(GAUGE_KEYS[g.id] || [])] }));
  const flows = d.flows.map(f => ({ id: f.id, from: f.from, to: f.to, label: f.label, bend: f.bend, at: f.at, via: f.via }));
  return { kind: 'machine', items, gauges, flows };
}

function timeline(meta) {
  const ev = curatedEvents(meta);
  if (ev.length < 3) return null;
  return { kind: 'timeline', items: ev.map((e, i) => ({ id: 'e' + i, year: e.year, approx: e.approx, label: e.label, weight: e.weight, keys: [] })) };
}

function chain(c) {
  const STOP = new Set(['about', 'after', 'their', 'there', 'which', 'these', 'those', 'where', 'other', 'under', 'between', 'through', 'makes', 'more', 'less']);
  const items = c.steps.slice(0, 8).map((s, i) => {
    const words = s.toLowerCase().match(/[a-z][a-z-]{4,}/g)?.filter(w => !STOP.has(w)) || [];
    return { id: 'c' + i, name: s, keys: [s.toLowerCase(), ...words.slice(0, 3)] };
  });
  return { kind: c.kind === 'tree' ? 'tree' : 'chain', items };
}

// scenes: from storyScenes (with _md). Adds sc.lit / sc.ideas; returns the chapter picture.
export function sceneVisuals({ slug, id, meta, body, scenes, chainLine }) {
  let vis = null;
  if (slug === 'polity') vis = polity(id);
  else if (slug === 'economy') vis = economy(id);
  if (!vis && HISTORY.has(slug)) vis = timeline(meta);
  if (!vis) { const c = chainLine(meta, body); if (c) vis = chain(c); }
  if (!vis) vis = timeline(meta);

  for (const sc of scenes) {
    const text = sc.title + ' ' + plain(sc.html);
    sc.ideas = keyFacts(sc._md || '', 14).filter(t => t.length <= 42 && /^[A-Z0-9]/.test(t) && /[a-z]{3}/i.test(t) && !/^[\d.,%₹$ -]+\s*\w{0,6}$/.test(t)).slice(0, 6);
    if (!vis) { sc.lit = []; continue; }
    if (vis.kind === 'timeline') {
      // A scene's own "(1919-22)" is a stretch; otherwise only the years it actually names.
      const own = findYears(sc.years || '').map(h => h.year);
      const near = e => y => Math.abs(y - e.year) <= (e.approx ? 10 : 0);
      if (own.length) {
        const lo = Math.min(...own), hi = Math.max(...own);
        sc.lit = vis.items.filter(e => e.year >= lo - (e.approx ? 10 : 0) && e.year <= hi + (e.approx ? 10 : 0)).map(e => e.id);
      } else {
        const ys = findYears(text).map(h => h.year);
        sc.lit = vis.items.filter(e => ys.some(near(e))).map(e => e.id);
      }
    } else {
      sc.lit = textHits(text, vis.items).slice(0, vis.kind === 'building' ? 5 : vis.kind === 'machine' ? 4 : 2);
      if (vis.gauges) sc.gauges = textHits(text, vis.gauges).slice(0, 3);
    }
  }
  // "You are here": the scene's last lit event; a scene with none keeps the previous spot.
  if (vis?.kind === 'timeline') {
    let last = null;
    for (const sc of scenes) { if (sc.lit.length) last = sc.lit[sc.lit.length - 1]; sc.here = last; }
  }
  return vis;
}
