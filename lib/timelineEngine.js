// The timeline engine. Timelines, the "you are here" rail, era pages, the recap-in-order step
// and every "put it in order" puzzle read events only through here.
// Source of truth: a chapter's front matter `arc:` + `events:` list. No list = no timeline.
// Pure functions, shared by server and browser.

// events: [{year, label, detail?, why?, approx?, weight?}] -> clean sorted list
export function curatedEvents(meta) {
  const raw = Array.isArray(meta?.events) ? meta.events : [];
  const out = [];
  const seen = new Set();
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue;
    const year = Number(e.year);
    const label = String(e.label || '').replace(/\s+/g, ' ').trim();
    if (!Number.isFinite(year) || !label || label.length > 90) continue;
    const k = year + '|' + label.toLowerCase();
    if (seen.has(k)) continue; seen.add(k);
    const w = Number(e.weight);
    out.push({ year: Math.round(year), label, text: String(e.detail || '').trim().slice(0, 200), why: String(e.why || '').trim().slice(0, 160), approx: !!e.approx, weight: [1, 2, 3].includes(w) ? w : 2 });
  }
  return out.sort((a, b) => a.year - b.year);
}

export function arcOf(meta) { return typeof meta?.arc === 'string' ? meta.arc.trim() : ''; }

// Items for the order puzzle. Same-year events are a tie: either order is right.
export function orderPuzzle(meta, n = 6) {
  const ev = curatedEvents(meta).filter(e => standaloneLabel(e.label) || e.weight === 3);
  return ev.map(e => ({ year: e.year, label: e.label, text: e.text || e.why || e.label }));
}

// The rules the content threads write to (same as their apply.py checker).
// Returns [{level, msg}].
export function validateEvents(meta) {
  const out = [];
  const raw = meta?.events;
  if (raw === undefined) return out;
  if (!Array.isArray(raw)) return [{ level: 'error', msg: '`events:` must be a list.' }];
  const arc = arcOf(meta);
  if (!arc) out.push({ level: 'warn', msg: '`events:` without a one-sentence `arc:`.' });
  else if ((arc.match(/[.!?](\s|$)/g) || []).length > 1) out.push({ level: 'warn', msg: '`arc:` should be one sentence.' });
  if (raw.length < 4 || raw.length > 15) out.push({ level: 'warn', msg: `${raw.length} events; keep 4-15 per chapter.` });
  const w3 = raw.filter(e => Number(e?.weight) === 3).length;
  if (raw.length >= 4 && (w3 < 4 || w3 > 7)) out.push({ level: 'warn', msg: `${w3} key (weight 3) events; keep 4-7.` });
  const seen = new Set();
  raw.forEach((e, i) => {
    const at = `event ${i + 1}${e?.label ? ` ("${String(e.label).slice(0, 40)}")` : ''}`;
    if (!e || typeof e !== 'object') { out.push({ level: 'error', msg: `${at} is not a {year, label} item.` }); return; }
    if (!Number.isInteger(e.year)) out.push({ level: 'error', msg: `${at}: year must be a whole number (BCE as negative).` });
    const label = String(e.label || '').trim();
    if (!label) out.push({ level: 'error', msg: `${at}: no label.` });
    else {
      const words = label.split(/\s+/).length;
      if (label.length > 60 || words < 3 || words > 10) out.push({ level: 'warn', msg: `${at}: label should be 3-10 words, at most 60 characters.` });
      if (/\d{3,4}/.test(label)) out.push({ level: 'error', msg: `${at}: label contains a year, which gives the order puzzle away.` });
      if (/^(he|she|it|they|this|that|these|those|his|her|its|their)\b/i.test(label)) out.push({ level: 'warn', msg: `${at}: label starts with a pronoun, so it cannot stand alone.` });
      if (!standaloneLabel(label)) out.push({ level: 'warn', msg: `${at}: label may not read on its own on a puzzle card.` });
    }
    if (e.detail && String(e.detail).length > 160) out.push({ level: 'warn', msg: `${at}: detail over 160 characters.` });
    if (i > 0 && !e.why) out.push({ level: 'warn', msg: `${at}: no "why" (because …) line.` });
    if (e.why && !/^because\b/i.test(String(e.why).trim())) out.push({ level: 'warn', msg: `${at}: "why" should start with "because".` });
    if (e.why && String(e.why).length > 120) out.push({ level: 'warn', msg: `${at}: "why" over 120 characters.` });
    if (e.weight !== undefined && ![1, 2, 3].includes(Number(e.weight))) out.push({ level: 'warn', msg: `${at}: weight must be 1, 2 or 3.` });
    const k = `${e.year}|${label.toLowerCase()}`;
    if (seen.has(k)) out.push({ level: 'warn', msg: `${at}: duplicate event.` }); seen.add(k);
  });
  return out;
}

// ---------- card labels ----------
// A card in "put it in order" must make sense on its own and must not give away its year.
export const MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec';
export const DATE_RE = new RegExp(`\\b(?:(?:on|in|by|from|since|of|till|until|during|around|about|c\\.)\\s+)?(?:\\d{1,2}(?:st|nd|rd|th)?\\s+)?(?:(?:${MONTHS})\\.?,?\\s+)?(?:\\d{1,2}(?:st|nd|rd|th)?,?\\s+)?\\d{3,4}(?:\\s*[-–]\\s*\\d{2,4})?s?(?:\\s*(?:BCE|BC|CE|AD))?\\b`, 'gi');
const BAD_START = /^(why|how|what|whose|on|in|by|and|but|so|or|it|its|this|that|these|those|they|them|he|she|his|her|their|which|who|when|while|where|after|before|then|also|some|most|both|each|such|here|there|the rest|rest|others?|same|until|till|since|from|with|as|because|chosen|via|i\.e|e\.g|see|for example|note)\b/i;
const BAD_END = /\b(of|in|by|the|a|an|and|or|to|on|at|for|with|from|as|was|were|is|are|be|its|their|after|before|than|that|which)$/i;
export function standaloneLabel(label) {
  const x = String(label || '').trim();
  const words = x.split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length > 15 || x.length > 110) return false;
  if (!/^[A-Z0-9“"'(]/.test(x) || /^\d+[.)]\s/.test(x)) return false;
  if (BAD_START.test(x) || BAD_END.test(x)) return false;
  if (/\d{3,4}/.test(x)) return false; // would give the year away
  if (/\/\d|\+|≥|≤/.test(x) || x.split(/\s+/).filter(w => /[A-Za-z]{3,}/.test(w)).length < Math.min(2, words.length)) return false;
  if ((x.match(/\(/g) || []).length !== (x.match(/\)/g) || []).length) return false;
  if (new RegExp(`^(${MONTHS})\\b|\\b(${MONTHS})$`, 'i').test(x)) return false;
  if (/[(:]$|^\W|\b(see|above|below|this chapter)\b/i.test(x)) return false;
  if (words.length < 4 && !words.slice(1).some(w => /^[A-Z0-9]/.test(w))) return false; // too vague: "First clash"
  return true;
}
// On a history timeline a dated title like "Bindusara" or "Kalinga war" can stand alone.
export function eraNameOk(x) { return /^[A-Z]/.test(x) && !(/^\S+$/.test(x) && /(ian|ic|al|ese|ish)$/i.test(x)) && x.split(/\s+/).length <= 8 && !BAD_START.test(x) && !BAD_END.test(x) && !/\d{3,4}|:/.test(x) && !/^(causes?|results?|impact|background|significance|features?|meaning|consequences?|context|overview|summary|timeline|examples?|why|how|what)\b/i.test(x); }
export function tidyClause(c) {
  let x = c.replace(/\*\*/g, '').replace(/\([^)]*\d{3,4}[^)]*\)/g, ' ').replace(DATE_RE, ' ').replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').trim();
  x = x.replace(/^[\s,;:–-]+|[\s,;:–(-]+$/g, '').replace(/^(?:and|but|so|then|chosen because|because|when|while|which|as|after which)\s+/i, '').replace(/^(?:on|in|by|from|since)\s+(?=[A-Z])/, '').trim();
  x = x.replace(/\([^)]*\b(BCE|BC|CE|AD)\b[^)]*\)/g, ' ').replace(new RegExp(`\\s+(${MONTHS})$`, 'i'), '');
  if ((x.match(/\(/g) || []).length !== (x.match(/\)/g) || []).length) x = x.replace(/[()]/g, ' ');
  x = x.replace(/\s+/g, ' ').trim().replace(/[\s,;:=–-]+$/, '');
  x = x.replace(/\s+([,.;:])/g, '$1').replace(/[.]+$/, '');
  if (/^(the|a|an)\s/.test(x)) x = x[0].toUpperCase() + x.slice(1);
  return x;
}
