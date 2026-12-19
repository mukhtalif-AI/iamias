// The question engine. Every generated question on the site goes through here:
// chapter quizzes, Practice, the Learn warm-up, lesson quick checks, weak-spot re-asks.
//
// Rules (fix or upgrade them here and every quiz changes with them):
//  1. A question is only made at a real fact: a **bold** span or a year inside one
//     complete sentence of that chapter, remembered with its scene.
//  2. "UPSC asked" callouts become real questions (their question, their bold answer).
//  3. Wrong options come from the same kind of fact (year with year, date with date,
//     person/place name with name, number with number, phrase with phrase), from the
//     same scene first, then the same chapter, then the same subject. Never from
//     another subject. An option that already sits in the sentence is never used.
//  4. Anything that fails a rule is dropped, never shown. audit() says why.
// Pure functions only, so the server and the browser share one copy.

export const ENGINE_VERSION = 2;

const YEAR = /\b(1[0-9]\d\d|20[0-3]\d)\b/;
const MONTH = '(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)';
const DATE_RE = new RegExp(`^(\\d{1,2}\\s+${MONTH}(\\s+\\d{4})?|${MONTH}\\s+\\d{1,2}(,\\s*\\d{4})?|${MONTH}\\s+\\d{4})$`, 'i');
const ABBR = /(?:\b[A-Z]|\b(?:Art|Arts|No|Nos|Dr|Mr|Mrs|Ms|St|Sec|Govt|vs|etc|approx|Rs|Co|Ltd|Jr|Sr|Prof|Gen|Lt|Col|Capt|Mt|Ft|Sh|Smt|Hon|Fig|cf|viz|ca|c|e\.g|i\.e))\.$/;
const STOP = /^(the|a|an|and|or|of|in|on|to|for|is|it|this|that|by|with|as|at|from)$/i;
const LABEL_WORDS = /\b(text|learn|order|note|notes|tip|trick|remember|hook|example|examples|answer|question|step|steps|read|see|above|below|exam|pyq|recall|memory|mnemonic|key facts?|summary|in short|why|how|what|meaning|definition|causes?|effects?|consequences?|features?|significance)\b/i;
const HARD_LABEL = /\b(learn|tips?|tricks?|hook|recall|mnemonic|see above|see below|in short|read this|note:|on the board|upsc asked)\b|^(text|summary|note|notes)$|\btext\s*\(/i;
const LEAD_LABEL = /^(why|what|led to|then|result|still evolving|consequence|so what|trap|exam trap|remember|key idea|in one line)$/i;

const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const lc = s => String(s).toLowerCase();
function hashStr(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); }

// Ethics, essay and CSAT chapters teach ways of thinking; a blank in them is asked only for a named thing.
const PRONOUN_START = /^(He|She|It|They|Their|Them|His|Her|Its|This|These|Those|That|Both|Each)\b/;
const SOFT_SUBJECTS = /^(gs4-ethics|ethics|essay|csat)$/;

// Same as noteReader's tidyMarks (kept here so this engine has no imports and runs in the browser too).
function tidyMarks(md) {
  return String(md || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*+|`+/g, '')
    .replace(/_{3,}/g, ' BLANKMARK ')
    .replace(/(^|[\s(])_{1,2}(?=\S)|(?<=\S)_{1,2}(?=[\s).,;:!?]|$)/g, '$1')
    .replace(/^\s*#+\s*|^\s*>\s?/gm, ' ').replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?)\]])/g, '$1').replace(/([(\[])\s+/g, '$1')
    .replace(/ ?BLANKMARK ?/g, ' ')
    .trim();
}
export function plainText(md) {
  return tidyMarks(String(md || '').replace(/<!--[\s\S]*?-->/g, '').replace(/```[\s\S]*?```/g, ' ')).replace(/\s+/g, ' ').trim();
}

// ---------- what kind of fact is this? ----------
// year | date | art | amend | num | name | phrase
const NUMW = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
const NUMW_RE = new RegExp('^(' + NUMW.join('|') + '|thirty|forty|fifty|hundred|twice|thrice|half|a dozen|dozen)\\b', 'i');
// "Four", "three times", "Two-thirds": a number written as a word.
export function wordNum(a) {
  const x = plainText(a).trim();
  const m = x.match(NUMW_RE);
  if (!m) return null;
  const rest = x.slice(m[0].length).trim();
  if (rest && !/^(-?thirds?|-?fourths?|per\s?cent|%|times|members?|seats?|states?|judges?|schedules?|parts?|articles?|lists?|years?|days?|months?|languages?|commissions?|committees?|plans?|sessions?|amendments?|categories|kinds|types|ways|levels|tiers?|stages?|pillars?|principles|rounds?|phases?|houses?|of them)$/i.test(rest)) return null;
  const i = NUMW.indexOf(m[0].toLowerCase());
  return { word: m[0], idx: i, rest };
}
export function kindOf(a) {
  const x = plainText(a);
  if (wordNum(x)) return 'num';
  if (/^\d{4}$/.test(x) && YEAR.test(x)) return 'year';
  if (/^(c\.\s*)?\d{3,4}\s*(BCE?|CE|AD)$/i.test(x) || /^\d{1,2}(st|th|nd|rd)\s+century/i.test(x)) return 'year';
  if (DATE_RE.test(x)) return 'date';
  if (/^(Arts?\.?|Articles?)\s*\d/i.test(x)) return 'art';
  if (/^\d+(st|nd|rd|th)\s+(Constitutional\s+)?Amendment/i.test(x)) return 'amend';
  if (/^(₹|Rs\.?\s*|\$|US\$)?\s*\d[\d,.]*\s*(%|per\s?cent|lakh|crore|million|billion|km|sq\s?km|members?|seats?|states?|schedules?|parts?|articles?|years?|days?|months?|hours?|times|x)?$/i.test(x)
    || /^(one|two|three|four|five|six|seven|eight|nine|ten|twelve|\d+)\s+(per|in|of|out of)\b/i.test(x)) return 'num';
  if (/^\d/.test(x) && x.split(/\s+/).length <= 4) return 'num';
  if (YEAR.test(x)) return 'dated'; // "Swaraj Bill of 1895": a named thing with its year
  const words = x.split(/\s+/);
  const content = words.filter(w => !STOP.test(w));
  if (content.length && content.every(w => /^[A-Z0-9(]/.test(w) || /^[A-Z]\./.test(w))) {
    if (ORG.test(x)) return 'org';
    if (PERSON.test(x)) return 'person';
    return 'name';
  }
  if (/\d/.test(x)) return 'numphrase';
  return 'phrase';
}
const ORG = /\b(Committee|Commission|Act|Acts|Plan|Report|Bill|Resolution|Assembly|Party|Council|Court|Courts|Schedule|Movement|Mission|Treaty|Pact|Conference|Session|Day|Offer|Bank|Fund|Scheme|Policy|Yojana|Organisation|Organization|Board|Authority|Agency|Programme|Program|Convention|Protocol|Agreement|Accord|Declaration|Charter|Code|League|Congress|Samaj|Sabha|Sangh|Society|Association|Company|Corporation|Institute|University|Union|Federation|Alliance|Forum|Group|Tribunal|Office|Ministry|Department|Index|Rate|Ratio|Account|Market|Exchange|Order|System|Doctrine|Rule|Law|Amendment|Article|Part|List|Temple|Fort|Mosque|Stupa|Cave|Caves|Gate|Mahal|Masjid|Minar|Dynasty|Empire|Sultanate|Kingdom|Battle|War|Revolt|Rebellion|Satyagraha|Andolan)\b/;
const PERSON = /(^|\s)(Dr|Sardar|Mahatma|Lord|Sir|Raja|Rani|Maharaja|Emperor|King|Queen|Sultan|Shah|Pandit|Swami|Guru|Acharya|Saint|Begum|Nawab|Justice|Chief Justice|General|Gen|Lt|Col|Captain|Capt|Mr|Mrs|Ms|Smt|Shri)\.?\s|\b[A-Z]\.\s?[A-Z]?\.?\s?[A-Z][a-z]+/;

// Is this span worth asking about at all?
export function goodAnswer(a) {
  const x = plainText(a);
  if (x.length < 2 || x.length > 60) return 'too short or long';
  const words = x.split(/\s+/);
  if (words.length > 7) return 'too many words';
  if (!/^[\p{L}\p{N}₹$(]/u.test(x)) return 'starts with punctuation';
  if (/^\d+[.)]\s/.test(x)) return 'is a numbered heading';
  if (/[,;:]$|[-–]$/.test(x)) return 'ends mid-phrase';
  if (/[?!]$|[[\]{}→=]|["“”]|\*/.test(x)) return 'has stray symbols';
  if ((x.match(/\(/g) || []).length !== (x.match(/\)/g) || []).length) return 'unbalanced brackets';
  if (/\(([^)]*)\)/.test(x) && LABEL_WORDS.test(x.match(/\(([^)]*)\)/)[1])) return 'is a label';
  if (HARD_LABEL.test(x) || LEAD_LABEL.test(x)) return 'is a label';
  if (!words.some(w => !LABEL_WORDS.test(w) && !STOP.test(w))) return 'only filler words';
  if (/^(1[5-9]\d\d|20[0-3]\d)\s+[A-Za-z]/.test(x) && !DATE_RE.test(x) && !/^\d{3,4}\s*(BCE?|CE|AD)$/i.test(x)) return 'year glued to a name';
  if (/^(the|a|an|and|or|but|so|of|in|on|by|to|for|with)\b/i.test(x) && words.length <= 2) return 'starts with a filler word';
  if (/\b(and|or|of|in|on|by|to|for|with|the|a|an)$/i.test(x)) return 'ends mid-phrase';
  if (/^(first|second|third|then|also|only|both|all|not|no|yes|more|less|same)$/i.test(x)) return 'too vague';
  if (words.length === 1 && /^[a-z]/.test(x) && (x.length < 8 || /(er|ed|ing|ly)$/.test(x))) return 'single loose word';
  if ((x.match(/,/g) || []).length >= 2) return 'is a list';
  if (/^(\p{L}{1,2}-){2,}\p{L}{1,2}$/u.test(x)) return 'is a mnemonic';
  return '';
}

// ---------- reading a chapter into sentences ----------
// Bold spans are kept whole: a sentence never ends inside **…**, after an initial
// (M.N. Roy) or after an abbreviation (Art. 21).
function splitSentences(t) {
  const raw = t.split(/(?<=[.;!?])\s+(?=[A-Z0-9*"“(₹])/);
  const out = [];
  for (const piece of raw) {
    const prev = out[out.length - 1];
    if (prev !== undefined && (((prev.match(/\*\*/g) || []).length % 2 === 1) || ABBR.test(prev.replace(/\*+$/, '')))) out[out.length - 1] = prev + ' ' + piece;
    else out.push(piece);
  }
  return out;
}

// md -> [{ text (markdown sentence), scene, callout? }]
export function readUnits(md) {
  const units = [];
  let scene = '';
  let tableRow = 0;
  for (const raw of String(md || '').replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    const l = raw.trim();
    if (!l) { tableRow = 0; continue; }
    const h = l.match(/^#{2,6}\s+(.*)$/);
    if (h) { scene = h[1].replace(/[*_`]/g, '').replace(/^scene\s+\d+\s*[·:.\-–]\s*/i, '').trim(); continue; }
    if (/^\|/.test(l)) {
      tableRow++;
      if (tableRow === 1 || /^\|[\s:\-|]+\|?$/.test(l)) continue;
      const cells = l.replace(/^\||\|$/g, '').split('|').map(c => c.trim()).filter(Boolean);
      if (cells.length >= 2) units.push({ text: cells.join(' · '), scene, row: true });
      continue;
    }
    tableRow = 0;
    if (/^\*\*On the board:?\*\*/i.test(l)) continue; // a diagram, not a sentence
    if (/^(```|---|\{|- \{)/.test(l)) continue;
    // "> **UPSC asked (2024):** question? **answer**."
    const call = l.match(/^>\s*\*\*UPSC asked[^*]*\*\*:?\s*(.+)$/i);
    if (call) { units.push({ text: call[1], scene, callout: true, year: (l.match(YEAR) || [])[0] }); continue; }
    let t = l.replace(/^>\s*/, '').replace(/^([-*+]|\d+[.)])\s+/, '').replace(/\*\*\((19|20)\d\d\):\*\*\s*/g, '');
    // "**Why:** …" style lead-ins are labels, not facts
    t = t.replace(/^\*\*([^*]{1,30}?):?\*\*:?\s*(?=\S)/, (m, lab) => (LEAD_LABEL.test(lab.replace(/:$/, '').trim()) || /:\s*$/.test(m) ? '' : m));
    for (const s of splitSentences(t)) {
      // "Crush. Tilak gets …": a one-word lead-in left over from a list is not part of the sentence.
      const st = s.trim().replace(/^\*{0,2}[A-Z][a-z]{2,}\*{0,2}\.\s+(?=\S)/, '');
      if (st.length > 25 && (st.match(/\*\*/g) || []).length % 2 === 0) units.push({ text: st, scene });
    }
  }
  return units;
}

// A list line like "On 26 October 1962 (the China war), lasting till January 1968." has no main verb:
// read alone it is not a sentence. Only lines that open with a time/place phrase are tested, and any
// helper verb, -ed/-es/-s verb form or common irregular past counts as a verb (lenient on purpose).
const OPENER = /^(On|In|By|From|After|Before|With|Since|During|Till|Until|Under|Between|Around|Later|Then)\b/;
const VERBISH = /\b(is|are|was|were|be|been|being|has|have|had|do|does|did|can|could|will|would|shall|should|may|might|must|began|became|came|went|made|gave|took|got|led|left|won|lost|fell|rose|chose|wrote|held|kept|met|saw|set|put|cut|ran|sent|spent|built|brought|bought|fought|thought|told|found|stood|struck|split|let|says|said|overthrew|threw|grew|drew|knew|flew|withdrew|beat|sold|fled|wore|bore|broke|spoke|rode|shook|sang|sought|taught|caught|meant|felt|dealt|lay|laid|paid|read|hit|sat|swore|forbade|arose|rebuilt|undertook|overtook|foresaw|buy|buys|eat|eats|fall|falls|make|makes|take|takes|give|gives|get|gets|go|goes|need|needs|lead|leads|use|uses|keep|keeps|come|comes|become|becomes|stand|stands|rise|rises|grow|grows|pay|pays|hold|holds|show|shows|allow|allows|require|requires|mean|means|remain|remains|stay|stays|lose|loses|win|wins|turn|turns|work|works|start|starts|end|ends|cover|covers|apply|applies|move|moves|carry|carries|bring|brings|form|forms|lie|lies|flow|flows|earn|earns|spend|spends|lend|lends|sell|sells|send|sends|sets|cuts|join|joins|rules|fight|fights|face|faces|acts|meet|meets|reach|reaches|lets|look|looks|feel|feels|interlock|interlocks)\b|\b(they|we|he|she|it|you)\s+[a-z]+|\b[a-z]{3,}(ed|es)\b/;
function verbless(sentence, ans) {
  const t = sentence.replace(/\([^)]*\)/g, ' ');
  return OPENER.test(sentence.trim()) && !VERBISH.test(t);
}
// "_____ (the China war, …)" is fine as a clue, but a bracket that repeats the answer is not.
function bracketGives(text, ans) {
  // an abbreviation anywhere in the stem that spells the answer's initials: "the _____ (CCI)", "(IUCN)"
  const ini = plainText(ans).split(/[\s-]+/).filter(w => w && !STOP.test(w)).map(w => w[0].toUpperCase()).join('');
  if (ini.length >= 2) for (const a of text.matchAll(/\(([A-Z]{2,7})\)/g)) if (a[1] === ini || (a[1].length >= 3 && (ini.startsWith(a[1]) || a[1].startsWith(ini)))) return true;
  const m = text.match(/_____\s*\(([^)]*)\)|\(([^)]*)\)\s*_____/);
  if (!m) return false;
  const raw = (m[1] || m[2] || '').trim();
  const br = lc(raw);
  if (br.includes(lc(ans))) return true;
  // "_____ (TFR)": the bracket is the answer's acronym
  if (/^[A-Z]{2,7}$/.test(raw)) {
    const ini = plainText(ans).split(/[\s-]+/).filter(w => w && !STOP.test(w)).map(w => w[0].toUpperCase()).join('');
    if (ini === raw || ini.startsWith(raw) || raw.startsWith(ini)) return true;
  }
  const words = lc(ans).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !STOP.test(w));
  if (!words.length) return false;
  const hit = words.filter(w => new RegExp(`\\b${w}\\b`).test(br)).length;
  return hit / words.length >= 0.6;
}

// ---------- facts -> fill-the-blank questions ----------
// ctx: { subject, subjectName, topic, topicId, href, section? }
// Returns { items, rejected:[{answer, text, reason}] }
export function extract(md, ctx = {}) {
  const items = [], rejected = [];
  const seenText = new Set();
  const soft = SOFT_SUBJECTS.test(ctx.subject || '');
  for (const u of readUnits(md)) {
    if (u.callout && /\?/.test(u.text)) { const q = fromCallout(u, ctx, rejected); if (q) items.push(q); continue; }
    // other "UPSC asked" callouts quote past-paper options, some of them wrong: never blank a fact in them
    if (u.callout) { rejected.push({ answer: '', text: plainText(u.text).slice(0, 160), reason: 'callout without one question: not quizzed' }); continue; }
    // A table row joined with " · " is not a sentence; arrows and "(see …)" are cross-references.
    if (u.row) { rejected.push({ answer: '', text: u.text.slice(0, 160), reason: 'table row, not a sentence' }); continue; }
    if (/→|->|\(see\b/i.test(u.text)) { rejected.push({ answer: '', text: u.text.slice(0, 160), reason: 'cross-reference line' }); continue; }
    const bolds = [...u.text.matchAll(/\*\*([^*]+?)\*\*/g)].map(m => m[1].trim());
    const flat = u.text.replace(/\*\*([^*]+?)\*\*/g, '$1');
    const plainFlat = plainText(flat);
    const cands = [];
    for (const b of bolds) {
      let clean = b.replace(/[:,;]+$/, '').trim();
      // "Nehru Report (1928)": ask the name; the year stays printed as a clue
      const yp = clean.match(/^(.*\S)\s*\([^()]+\)$/);
      if (yp && !goodAnswer(yp[1])) clean = yp[1];
      cands.push(clean);
    }
    // An unbolded year is asked only when it sits in brackets right after a bold name,
    // and never in a sentence that names three or more years.
    const yearsHere = new Set(plainFlat.match(new RegExp(YEAR.source, 'g')) || []);
    if (yearsHere.size < 3) for (const y of yearsHere) {
      if (cands.some(c => c.includes(y))) continue;
      if (new RegExp(`\\*\\*[^*]+\\*\\*\\s*\\(${y}\\)`).test(u.text)) cands.push(y);
    }
    const seen = new Set();
    for (const ans0 of cands) {
      const ans = plainText(ans0);
      if (!ans || seen.has(lc(ans))) continue;
      seen.add(lc(ans));
      const bad = goodAnswer(ans);
      if (bad) { rejected.push({ answer: ans, text: plainFlat.slice(0, 160), reason: bad }); continue; }
      const idx = plainFlat.indexOf(ans);
      if (idx < 0) { rejected.push({ answer: ans, text: plainFlat.slice(0, 160), reason: 'not found in sentence' }); continue; }
      const before = plainFlat.slice(0, idx), after = plainFlat.slice(idx + ans.length);
      if (lc(before + ' ' + after).includes(lc(ans))) { rejected.push({ answer: ans, text: plainFlat.slice(0, 160), reason: 'answer repeated in the sentence' }); continue; }
      if (/^[\p{L}\p{N}]/u.test(after) || /[\p{L}\p{N}]$/u.test(before)) { rejected.push({ answer: ans, text: plainFlat.slice(0, 160), reason: 'cuts a word in half' }); continue; }
      const text = (before + ' _____ ' + after).replace(/\(\s*_____\s*\)/g, '(_____)').replace(/"\s*_____\s*"/g, '"_____"').replace(/\(\s+/g, '(').replace(/\s+([,.;:)])/g, '$1').replace(/\s+/g, ' ').trim();
      const rest = text.replace('_____', '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(w => w && !STOP.test(w));
      if (rest.length < 4) { rejected.push({ answer: ans, text: plainFlat.slice(0, 160), reason: 'too little context around the blank' }); continue; }
      if (text.length > 300) { rejected.push({ answer: ans, text: plainFlat.slice(0, 160), reason: 'sentence too long' }); continue; }
      const why = text.length < 50 ? 'fragment: too short'
        : PRONOUN_START.test(text) ? 'starts with a pronoun: who is meant is not in the question'
        : /\b(questions?|asked)\b/i.test(ans) || /\bmost[- ]asked\b|\bUPSC (asks|asked)\b/i.test(text) ? 'about the exam, not the subject'
        : /'s$|’s$/.test(ans) ? 'possessive answer'
        : /\basked\s*$/i.test(before) ? 'about the exam, not the subject'
        : /\.$/.test(ans) ? 'answer is a lead-in sentence'
        : /^_____\s*[;,]|:$/.test(text) ? 'fragment: list piece'
        : /\bAlso (19|20)\d\d:/.test(text) ? 'exam recap, not a fact'
        : kindOf(ans) === 'year' && /(helpline|number|toll-free|dial)\s*$/i.test(before) ? 'a number, not a year'
        : /^(Para|Clause|Section|Schedule)\s+\w+$/i.test(ans) && /\(_____\)/.test(text) ? 'bracketed reference'
        : kindOf(ans) === 'dated' && /^[₹$\d]/.test(ans) ? 'number glued to a name'
        : /^_____\s*[:(.]/.test(text) ? 'blank is the line\'s label'
        : /^[a-z]/.test(text) || /^_____\s+[a-z]/.test(text) && /^[a-z]/.test(plainFlat) ? 'fragment: starts mid-sentence'
        : /_____\s*[-–]\s*\d|\d\s*[-–]\s*_____/.test(text) ? 'blank inside a range'
        : verbless(plainFlat, ans) ? 'fragment: no verb, so the sentence does not stand alone'
        : bracketGives(text, ans) ? 'the bracket next to the blank gives the answer away'
        : '';
      if (why) { rejected.push({ answer: ans, text: plainFlat.slice(0, 160), reason: why }); continue; }
      if (seenText.has(text)) continue; seenText.add(text);
      const kind = kindOf(ans);
      if (soft && !['person', 'org', 'name', 'art', 'amend', 'dated'].includes(kind)) { rejected.push({ answer: ans, text: plainFlat.slice(0, 160), reason: 'ethics/essay/CSAT: only names are asked' }); continue; }
      items.push({
        id: `${ctx.subject}/${ctx.topicId}#c-${hashStr(text + ans)}`,
        kind: kind === 'year' ? 'year' : 'term', fact: kind, answer: ans, text, scene: u.scene || '', ...ctx,
      });
    }
  }
  return { items, rejected };
}

function fromCallout(u, ctx, rejected) {
  const bolds = [...u.text.matchAll(/\*\*([^*]+?)\*\*/g)].map(m => m[1].trim());
  const flat = plainText(u.text.replace(/\*\*([^*]+?)\*\*/g, '$1'));
  const q = u.text.match(/^(.*?\?)\s*(.*)$/);
  if (!q) { rejected.push({ answer: bolds[0] || '', text: flat.slice(0, 160), reason: 'callout has no question and bold answer' }); return null; }
  const prompt = plainText(q[1]).replace(/^./, c => c.toUpperCase());
  const tailBold = [...q[2].matchAll(/\*\*([^*]+?)\*\*/g)].map(m => plainText(m[1]).replace(/[.,;]+$/, ''));
  let ans = tailBold[0];
  if (!ans) { // "Who deciphered Ashoka's edicts? James Prinsep."
    const t = plainText(q[2]).split(/[.;(]|,\s|\s[-–]\s/)[0].trim();
    if (t && t.split(/\s+/).length <= 6 && !/^(yes|no)\b/i.test(t)) ans = t;
  }
  if (!ans) { rejected.push({ answer: '', text: flat.slice(0, 160), reason: 'callout answer not bold' }); return null; }
  const bad = goodAnswer(ans);
  if (bad) { rejected.push({ answer: ans, text: flat.slice(0, 160), reason: 'callout: ' + bad }); return null; }
  const kind = kindOf(ans);
  return {
    id: `${ctx.subject}/${ctx.topicId}#u-${hashStr(prompt + ans)}`, kind: kind === 'year' ? 'year' : 'term', fact: kind, answer: ans,
    text: prompt, prompt: true, upsc: u.year || '', explain: plainText(q[2]), scene: u.scene || '', ...ctx,
  };
}

// ---------- wrong options ----------
const factOf = it => it.fact || kindOf(it.answer);
const nWords = s => s.split(/\s+/).length;
const yearOf = s => +((String(s).match(/\d{3,4}/) || [])[0] || NaN);
function sameFamily(a, b) {
  const ka = kindOf(a), kb = kindOf(b);
  if (ka !== kb) return false;
  if (ka === 'phrase') return Math.abs(nWords(a) - nWords(b)) <= Math.max(1, Math.round(Math.max(nWords(a), nWords(b)) / 2));
  if (ka === 'name' || ka === 'person' || ka === 'org') return Math.abs(nWords(a) - nWords(b)) <= 1 && (plainText(b).length >= 3 || plainText(a).length < 3);
  if (ka === 'dated') return Math.abs(nWords(a) - nWords(b)) <= 3;
  if (ka === 'num') { // "7 members" with "9 members", "389" with "299", "Four" with "Six"
    const wa = wordNum(a), wb = wordNum(b);
    if (!!wa !== !!wb) return false; // a word number gets word numbers
    if (wa) return lc(wa.rest) === lc(wb.rest);
    const ua = plainText(a).replace(/[\d,.\s₹$]/g, '').toLowerCase(), ub = plainText(b).replace(/[\d,.\s₹$]/g, '').toLowerCase();
    if (ua !== ub) return false;
    const na = parseFloat(plainText(a).replace(/[^\d.]/g, '')), nb = parseFloat(plainText(b).replace(/[^\d.]/g, ''));
    if (!(na > 0 && nb > 0)) return true;
    if (Math.max(na, nb) > 20 && Math.abs(na - nb) / Math.max(na, nb) < 0.1) return false; // 100 vs 104 km: too close to be fair
    return nb / na <= 4 && na / nb <= 4; // same order of size
  }
  return true;
}
// A distractor must be the same kind of fact and must not give itself away.
export function okDistractor(item, d) {
  const x = plainText(d);
  if (!x || lc(x) === lc(item.answer)) return false;
  if (goodAnswer(x)) return false;
  if (lc(item.answer).includes(lc(x)) || lc(x).includes(lc(item.answer))) return false;
  if (lc(item.text).includes(lc(x))) return false; // already printed in the question
  const core = v => plainText(v).replace(/\s*\(?\b\d{4}\)?\s*$/, '').replace(/,\s*$/, '').trim().toLowerCase();
  if (core(x) && core(x) === core(item.answer)) return false; // "24th Amendment 1971" vs "24th Amendment"
  const k = factOf(item);
  if ((k === 'amend' || k === 'art') && /\b\d{4}\b/.test(item.answer) !== /\b\d{4}\b/.test(x)) return false; // same format
  if (k === 'year' && /century/i.test(item.answer) !== /century/i.test(x)) return false; // a century gets centuries
  if (k === 'art') { // "Article 360" gets "Article 352", not "Art. 61" or "Article 16 emergency powers"
    const shape = v => plainText(v).replace(/\d+[A-Z]?(-[A-Z])?/g, '#');
    if (shape(x) !== shape(item.answer)) return false;
  }
  if (k === 'date') { // a date gets dates of the same form and era
    const ya = yearOf(item.answer), yb = yearOf(x);
    if (isNaN(ya) !== isNaN(yb)) return false;
    if (!isNaN(ya) && Math.abs(ya - yb) > 30) return false;
    if (/^\d/.test(plainText(item.answer)) !== /^\d/.test(x)) return false;
  }
  if (k === 'dated') { // "FRBM Act 2003" gets other dated Acts, not "Budget 2025"
    const rest = v => plainText(v).replace(/\b(in|of|since|from)?\s*\(?\d{4}\)?/g, ' ').replace(/[,\s]+$/, '').trim();
    const ra = rest(item.answer), rb = rest(x);
    if (!ra || !rb || kindOf(ra) !== kindOf(rb)) return false;
    const head = v => (v.match(/(\w+)\W*$/) || ['', ''])[1].toLowerCase();
    if (kindOf(ra) === 'org' && head(ra) !== head(rb)) return false;
  }
  if (factOf(item) === 'year') {
    const sfx = v => (String(v).match(/(BCE?|CE|AD)$/i) || [''])[0].toUpperCase().replace('BC', 'BCE').replace('BCEE', 'BCE');
    return (/^\d{3,4}$/.test(x) || kindOf(x) === 'year') && sfx(x) === sfx(item.answer);
  }
  return sameFamily(item.answer, x);
}

function made(item, n) { // generated near-misses for years, dates, numbers, articles
  const out = [];
  const k = factOf(item);
  const era = item.answer.match(/^(c\.\s*)?(\d{3,4})\s*(BCE?|CE|AD)$/i);
  if (k === 'year' && era) {
    const y = +era[2];
    const st = y >= 1000 ? [-300, -200, -100, 100, 200, 400] : [-150, -100, -50, 50, 100, 200];
    for (const d of shuffle(st)) if (y + d > 0) out.push(`${era[1] || ''}${y + d} ${era[3]}`);
  } else if (k === 'year' && /^\d{4}$/.test(item.answer)) {
    const y = +item.answer;
    for (const d of shuffle([-12, -7, -5, -3, -2, 2, 3, 5, 7, 11])) { const v = String(y + d); if (+v <= Math.max(y, new Date().getFullYear())) out.push(v); }
  } else if (k === 'date') {
    const y = item.answer.match(/\d{4}/);
    const dm = item.answer.match(/^(\d{1,2})\s+(\S+)/);
    if (dm) for (const d of shuffle([-6, -4, 3, 5, 9, 12])) { const v = +dm[1] + d; if (v >= 1 && v <= 28) out.push(`${v} ${dm[2]}${y ? ' ' + y[0] : ''}`); }
  } else if (k === 'num' && wordNum(item.answer)) {
    const w = wordNum(item.answer);
    if (w.idx >= 0 && !/^-?(thirds?|fourths?)/i.test(w.rest)) {
      const cap = /^[A-Z]/.test(w.word) ? (t => t[0].toUpperCase() + t.slice(1)) : (t => t);
      for (const d of shuffle([-2, -1, 1, 2, 3])) { const v = w.idx + d; if (v >= 1 && v < NUMW.length) out.push(cap(NUMW[v]) + item.answer.slice(w.word.length)); }
    }
  } else if (k === 'art' || k === 'num' || k === 'amend') {
    const m = item.answer.match(/\d+/);
    if (m && !/[,×x.\-–/]/.test(item.answer.replace(/^Arts?\.\s*/i, '')) && !YEAR.test(item.answer)) {
      const v = +m[0];
      // near-misses must be clearly different: about a quarter to double apart for big numbers
      const nice = x => x >= 100 ? Math.round(x / 10) * 10 : Math.round(x);
      const steps = k !== 'num' ? (v > 100 ? [-90, -40, 60, 110, 25] : v > 20 ? [-10, -5, 4, 8, 12] : [-2, -1, 1, 2, 3])
        : v > 20 ? [0.5, 0.75, 1.25, 1.5, 2].map(f => nice(v * f) - v).filter(d => d !== 0) : [-2, -1, 1, 2, 3];
      for (const d of shuffle(steps)) if (v + d > 0 && (k !== 'art' || v + d <= 395) && (k !== 'amend' || v + d <= 106)) out.push(item.answer.replace(/\d+/, String(v + d)).replace(/(\d+)(st|nd|rd|th)\b/, (_, nn) => nn + ord(+nn)));
    }
  }
  return out.filter(v => okDistractor(item, v)).slice(0, n);
}
function ord(n) { const s = n % 100; if (s >= 11 && s <= 13) return 'th'; return ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th'; }

// pool: other items (any source). Same scene > same chapter > same subject. Never other subjects.
export function distractorsFor(item, pool, n = 3) {
  if (item.bank) return item.options.filter(o => o !== item.answer);
  pool = (pool || []).filter(p => !p.bank);
  const out = [];
  const push = v => { const x = plainText(v); if (out.length < n && !out.some(o => lc(o) === lc(x)) && okDistractor(item, x)) out.push(x); };
  const sameCh = p => p.subject === item.subject && p.topicId === item.topicId;
  const tiers = [
    pool.filter(p => sameCh(p) && p.scene && p.scene === item.scene),
    pool.filter(p => sameCh(p) && !(p.scene && p.scene === item.scene)),
    pool.filter(p => p.subject === item.subject && !sameCh(p)),
  ];
  if (factOf(item) === 'year' && /^\d{4}$/.test(item.answer)) {
    const y = +item.answer;
    // a past event never gets a future year as an option
    const NOW = new Date().getFullYear();
    const win = y >= 1990 ? 12 : y >= 1900 ? 25 : 40; // recent events get close years, not 1985 for 2025
    const fair = v => Math.abs(v - y) <= win && Math.abs(v - y) >= 1 && (y > NOW || v <= NOW);
    for (const t of tiers) for (const p of shuffle(t)) if (fair(yearOf(p.answer))) push(p.answer);
    for (const v of made(item, n)) push(v);
    return out;
  }
  // Bodies and acts: first offer the same sort of thing (an Act for an Act, a Mission for a Mission).
  if (factOf(item) === 'org') {
    const head = v => (plainText(v).replace(/\s*\([^)]*\)\s*$/, '').match(/(\w+)$/) || ['', ''])[1].toLowerCase();
    const h = head(item.answer);
    for (const t of tiers) for (const p of shuffle(t)) if (head(p.answer) === h) push(p.answer);
  }
  for (const t of tiers) for (const p of shuffle(t)) push(p.answer);
  if (out.length < n) for (const v of made(item, n)) push(v);
  return out;
}

// A finished multiple-choice question, or null (then it is not asked).
// Generated cards are only asked about facts whose wrong options are fair and of the same type.
const STRICT_KINDS = new Set(['year', 'date', 'person', 'org', 'art', 'amend', 'num']);
// Options made only of statement numbers or codes ("1 and 3 only", "I, II and III", "A-2, B-1, C-3") keep their order.
const CODE_OPT = /^[\dIVXA-D\s,\-–&]*(and|only|Both|Neither|nor|All|None|of|the|above|\s|[\dIVXA-D,\-–&])*$/;
// Bank questions keep their hand-written options; real UPSC papers (kind "pyq") keep UPSC's order too.
function fromBank(item) {
  const keep = item.qkind === 'pyq' || item.statements || item.options.every(o => CODE_OPT.test(String(o).trim()));
  const opts = keep ? [...item.options] : shuffle(item.options);
  return { ...item, options: opts };
}
// Strict check for a generated card: one clean sentence about one fact, never a list or a phrase blank.
export function strictProblem(item) {
  if (item.bank) return null;
  const raw = String(item.text || '');
  if (!item.prompt && (raw.match(/_____/g) || []).length !== 1) return 'not one blank';
  const t = plainText(raw.replace(/_____/g, 'BLANK'));
  const k = factOf(item);
  if (!STRICT_KINDS.has(k)) return 'loose kind of answer (' + k + ')';
  if (/\b(was|is|are|were) (wrong|incorrect|not correct)\b|\bwrong option\b/i.test(t)) return 'reports a wrong past-paper option';
  if (/\bScene \d/.test(t)) return 'refers to a scene';
  if (/_____\s+['’]/.test(raw)) return 'blank glued to an apostrophe';
  if (/^[A-Z][\w-]*( [a-z][\w-]*)?\.\s/.test(t) && !/^(Dr|St|Mr|Mrs|Ms|Art|Arts|Sec|No|Lt|Gen|Col|Capt)\./.test(t)) return 'starts with a label';
  if (!item.prompt && !VERBISH.test(t.replace(/\([^)]*\)/g, ' '))) return 'fragment: no verb';
  { const lead = t.match(/^([^.?!]{2,40})\.\s+[A-Z]/); if (lead && !VERBISH.test(lead[1])) return 'starts with a label'; }
  if (/\b(it|they|them)\b/.test(t)) return 'a pronoun with nothing to point to';
  if (/^(It|They|Its|Their|This|These|Those|He|She|His|Her)\b/.test(t)) return 'starts with a pronoun: who is it?';
  if (/^\d{4}\s*[-–]\s*\d{2,4}$/.test(plainText(item.answer))) return 'year span answer';
  if (item.prompt) { // a real past question: one question, asked so that one named fact answers it
    if ((t.match(/\?/g) || []).length !== 1 || !/\?\s*$/.test(t)) return 'not exactly one question';
    if (/[.!;]\s+\S[^?]*\?\s*$/.test(t) && /[.!;]\s/.test(t.replace(/\b(Dr|St|Mr|Art|Sec|No|i\.e|e\.g|vs)\.\s/g, ''))) return 'two things glued together';
    if (/^(Why|How)\b(?! (many|much|long))/i.test(t) || /\b(earliest|latest|chronological|correct order|arrange|how effective)\b/i.test(t)) return 'asks why/how or for an order: one term cannot answer it';
    const want = /^(Who|By whom)\b/i.test(t) ? ['person', 'org'] : /\b(How many|How much)\b/i.test(t) ? ['num'] : /\bWhich Articles?\b/i.test(t) ? ['art'] : /\b(Which|What) amendment\b/i.test(t) ? ['amend'] : /^(When|In which year)\b/i.test(t) ? ['year', 'date'] : null;
    if (want && !want.includes(k)) return 'answer is not what the question word asks for';
  } else if (!/[.!?)"”’]\s*$/.test(t)) return 'does not end like a sentence';
  const open = (raw.match(/\(/g) || []).length, close = (raw.match(/\)/g) || []).length;
  if (open !== close) return 'broken bracket: a fragment';
  if ((t.match(/;/g) || []).length >= 2) return 'list: semicolons';
  if ((t.match(/,/g) || []).length >= 3) return 'list: too many commas';
  if ((t.match(/;/g) || []).length >= 1 && (t.match(/,/g) || []).length >= 2) return 'list: semicolons and commas';
  if (/^[^.?!]{2,70}:\s/.test(t) && /,/.test(t.split(':').slice(1).join(':'))) return 'list after a label';
  if (/^\s*[a-z(]/.test(t)) return 'starts mid-sentence';
  if (t.length < 50 || t.length > 260) return 'too short or long';
  return null;
}
export function buildQuestion(item, pool, n = 3) {
  if (!item) return null;
  if (item.bank) return fromBank(item);
  if (goodAnswer(item.answer) || strictProblem(item)) return null;
  // A real past question whose answer is a loose phrase has no fair wrong options: show it in the notes, don't quiz it.
  if (item.prompt && (item.fact === 'phrase' || item.fact === 'numphrase')) return null;
  const wrong = distractorsFor(item, pool || [], n);
  if (wrong.length < n) return null; // never pad with options of another kind
  return { ...item, options: shuffle([item.answer, ...wrong]) };
}

// Weak-spot re-ask: keep only stored options that still pass, add fresh ones from the pool.
export function reask(item, stored = [], pool = [], n = 3) {
  if (item.bank) return fromBank(item);
  const keep = shuffle(stored.filter(d => okDistractor(item, d)));
  const fresh = distractorsFor(item, pool, n + 2).filter(d => !keep.some(k => lc(k) === lc(d)));
  const mix = shuffle([...keep.slice(0, 2), ...fresh]).slice(0, n);
  if (mix.length < n) return null;
  return { ...item, options: shuffle([item.answer, ...mix]) };
}

// Lesson "quick check": the best question in one lesson card.
export function pickCheck(items, pool) {
  const ranked = [...items.filter(i => i.prompt), ...items.filter(i => !i.prompt && i.fact === 'name'), ...items.filter(i => !i.prompt && i.fact !== 'name')]
    .filter(c => c.answer.length <= 45 && c.text.length <= 260);
  for (const c of ranked) { const q = buildQuestion(c, pool, 2); if (q) return q; }
  return null;
}

// Key points of a passage (judging a typed answer, "what are the key points" re-asks).
export function keyFacts(md, max = 14) {
  const out = [];
  const seen = new Set();
  for (const u of readUnits(md)) {
    for (const m of u.text.matchAll(/\*\*([^*]+?)\*\*/g)) {
      let t = plainText(m[1]).replace(/[:(,.;]+$/, '').replace(/\s*\([^)]*\)\s*/g, ' ').trim();
      if (goodAnswer(t)) continue;
      const k = lc(t);
      if (seen.has(k)) continue;
      seen.add(k); out.push(t);
      if (out.length >= max) return out;
    }
  }
  return out;
}

// For the sweep: every rejected candidate with its reason.
export function audit(md, ctx = {}) {
  const { items, rejected } = extract(md, ctx);
  const noOptions = items.filter(i => !buildQuestion(i, items, 3) && !buildQuestion(i, items, 2)).map(i => ({ answer: i.answer, text: i.text.slice(0, 160), reason: 'no same-kind options in this chapter' }));
  return { kept: items.length - noOptions.length, items, rejected: [...rejected, ...noOptions] };
}

// Distractor pool sent to the browser: only what distractorsFor reads, one per answer per chapter.
// (Sending whole cloze items made every chapter page over 1 MB.)
export function slimPool(list) {
  const seen = new Set(), out = [];
  for (const c of list) { if (c.bank) continue; const k = c.answer + '|' + c.topicId; if (seen.has(k)) continue; seen.add(k); out.push({ answer: c.answer, scene: c.scene || '', subject: c.subject, topicId: c.topicId }); }
  return out;
}

// Page weight: the distractor pool repeats subject / chapter / scene on every answer (~200 KB on a
// chapter page). packPool groups answers by chapter and scene; unpackPool restores the flat list.
// Arrays pass through unpackPool unchanged, so older callers keep working.
export function packPool(list) {
  const t = {};
  let subject = '';
  for (const c of list || []) {
    subject = subject || c.subject;
    const ch = (t[c.topicId] ||= {});
    (ch[c.scene || ''] ||= []).push(c.answer);
  }
  return { packed: 1, subject, t };
}
export function unpackPool(pool) {
  if (!pool || !pool.packed) return pool || [];
  const out = [];
  for (const [topicId, scenes] of Object.entries(pool.t)) for (const [scene, answers] of Object.entries(scenes)) for (const answer of answers) out.push({ answer, scene, subject: pool.subject, topicId });
  return out;
}

// A round of questions where no question gives away another: no repeated answer or sentence,
// and no answer printed in another question's stem.
export function roundOf(built, size) {
  const out = [];
  const low = x => plainText(x).toLowerCase();
  for (const q of built) {
    if (out.length >= size) break;
    if (q.bank) { if (!out.some(o => o.id === q.id)) out.push(q); continue; } // hand-written: checked as a set already
    const a = low(q.answer), t = low(q.text);
    const src = x => low(String(x.text).replace('_____', x.answer)); // the sentence the card came from
    if (out.some(o => !o.bank && (low(o.answer) === a || low(o.text) === t || src(o) === src(q) || (a.length > 3 && low(o.text).includes(a)) || (low(o.answer).length > 3 && t.includes(low(o.answer)))))) continue;
    out.push(q);
  }
  return out;
}
