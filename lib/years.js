// Finding and showing years in the notes, for every era.
// BCE years are negative numbers (326 BCE = -326). CE years below 1000 show "CE".
// Recognised: "326 BCE", "c. 2600-1900 BCE", "606-647 CE", "6th century BCE",
// plain 1000-2039, and plain 3-digit years only as "(712)" or "in 712".
const UNIT = String.raw`(?!\s*(?:crore|cr\b|lakh|km|kms|sq|million|billion|mm|cm|m\b|metres|meters|kg|tonnes?|mw|gw|kw|hectares?|ha\b|species|people|persons|villages|years|yrs|days|feet|ft|%|°))`;
const PATTERNS = [
  // ranges and single years with an era word
  new RegExp(String.raw`(?<![\w.,₹$])(?:c\.\s*)?(\d{1,5})(?:\s*[–-]\s*(\d{1,5}))?\s*(BCE|BC|CE|AD)\b`, 'g'),
  // centuries
  new RegExp(String.raw`\b(\d{1,2})(?:st|nd|rd|th)?(?:\s*(?:[–-]|to|and)\s*\d{1,2}(?:st|nd|rd|th))?[\s-]centur(?:y|ies)(?:\s+(BCE|BC|CE|AD)\b)?`, 'gi'),
  // plain 4-digit years
  new RegExp(String.raw`(?<![\w.,₹$/:-])(1\d\d\d|20[0-3]\d)(?![\w%])${UNIT}`, 'g'),
  // plain 3-digit years, only "(712" or "in 712"
  new RegExp(String.raw`(?<=\(|\bin )([5-9]\d\d)(?=[),;]|\s*[–-]\s*\d)`, 'g'),
];

export function findYears(text) {
  const hits = [];
  const taken = [];
  const free = (s, e) => !taken.some(([a, b]) => s < b && e > a);
  PATTERNS.forEach((re, kind) => {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      const s = m.index, e = s + m[0].length;
      if (!free(s, e)) continue;
      let year;
      if (kind === 0) { const n = +m[1]; year = /^B/i.test(m[3]) ? -n : n; }
      else if (kind === 1) { const c = +m[1]; year = m[2] && /^B/i.test(m[2]) ? -(c * 100 - 50) : (c - 1) * 100 + 50; }
      else year = +m[1];
      if (!year) continue;
      taken.push([s, e]);
      hits.push({ year, start: s, end: e, text: m[0] });
    }
  });
  return hits.sort((a, b) => a.start - b.start);
}

export function fmtYear(y) {
  if (y == null) return '';
  if (y < 0) return `${-y} BCE`;
  if (y < 1000) return `${y} CE`;
  return String(y);
}
export function fmtRange(a, b) {
  if (a < 0 && b < 0) return `${-a}–${-b} BCE`;
  if (a < 0) return `${-a} BCE–${fmtYear(b)}`;
  if (b < 1000) return `${a}–${b} CE`;
  return `${fmtYear(a)}–${b}`;
}
// Wrap every year in rendered HTML text (not inside tags) with <span class="yr" data-y>.
export function markYearsHtml(html) {
  return html.replace(/>([^<]+)/g, (m, txt) => {
    const hits = findYears(txt);
    if (!hits.length) return m;
    let out = '', i = 0;
    for (const h of hits) { out += txt.slice(i, h.start) + `<span class="yr" data-y="${h.year}">${h.text}</span>`; i = h.end; }
    return '>' + out + txt.slice(i);
  });
}
