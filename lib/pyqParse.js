// Pure helpers shared by the browser reader and the server.
// Output matches the PYQ analysis format in 05_PYQ/data/<paper>.json.

export const PAGE_SEP = n => `=====PAGE p-${n}=====`;

// Guess exam/year/paper from a file path like papers/prelims/CSP_2026_GS1.pdf
export function guessMeta(rel) {
  const name = rel.split('/').pop().replace(/\.pdf$/i, '');
  const low = rel.toLowerCase();
  let exam = /(^|[_\-/ ])csm[_\- ]|mains/.test(low) ? 'mains' : 'prelims';
  if (/(^|[_\-/ ])csp[_\- ]|prelim/.test(low)) exam = 'prelims';
  const y = name.match(/(19|20)\d{2}/) || rel.match(/(19|20)\d{2}/);
  const p = name.match(/gs[\s_\-]?([1-4])|csat|essay|paper[\s_\-]?([1-9])/i);
  let paper = 'GS1';
  if (p) {
    const s = p[0].toLowerCase();
    if (s.includes('csat')) paper = 'CSAT';
    else if (s.includes('essay')) paper = 'Essay';
    else if (p[1]) paper = 'GS' + p[1];
    else if (p[2]) paper = exam === 'prelims' ? (p[2] === '2' ? 'CSAT' : 'GS1') : 'GS' + p[2];
  }
  return { exam, year: y ? +y[0] : null, paper, name };
}

const DEVANAGARI = /[\u0900-\u097F]/g;
const devaShare = s => ((s.match(DEVANAGARI) || []).length) / Math.max(1, s.replace(/\s/g, '').length);

// Drop Hindi lines (real Devanagari, or OCR junk from Hindi pages read as English).
export function englishLines(text) {
  return text.split(/\r?\n/).filter(l => {
    const t = l.trim();
    if (!t) return true;
    if (devaShare(t) > 0.2) return false;
    const letters = (t.match(/[A-Za-z]/g) || []).length;
    return letters / t.replace(/\s/g, '').length > 0.45 || /^\(?[a-d0-9]\)?[.)]?\s*$/.test(t) || /\d/.test(t);
  });
}

const pad3 = n => String(n).padStart(3, '0');

// Split English text into questions. Prelims: a new question may only start once the
// current one has reached option (d), so numbered statements inside a question
// ("1. ... 2. ...") are not mistaken for new questions.
export function parseQuestions(text, meta) {
  const lines = englishLines(text.replace(/=====PAGE p-\d+=====/g, '\n')).map(l => l.trim());
  const isPrelims = meta.exam === 'prelims';
  if (meta.paper === 'Essay') return [];
  const qs = [];
  let cur = null, expected = 1;
  const startRe = /^Q?\.?\s*(\d{1,3})\s*[.)]\s+(\S.*)$/;
  for (const line of lines) {
    if (!line) { if (cur) cur.raw.push(''); continue; }
    const m = line.match(startRe);
    if (m) {
      const n = +m[1];
      const curDone = !cur || !isPrelims || /\(\s*d\s*\)/i.test(cur.raw.join(' '));
      if (curDone && n >= expected && n <= expected + 2) {
        cur = { q_no: n, raw: [m[2]] }; qs.push(cur); expected = n + 1; continue;
      }
    }
    if (cur) cur.raw.push(line);
  }
  const code = `${isPrelims ? 'CSP' : 'CSM'}-${meta.year || 'XXXX'}-${meta.paper}`;
  return qs.map(q => toQuestion(q, code, isPrelims));
}

function toQuestion(q, code, isPrelims) {
  const body = q.raw.join('\n').replace(/\n{2,}/g, '\n').trim();
  const out = {
    id: `${code}-${pad3(q.q_no)}`, q_no: q.q_no, question: '', statements: [],
    options: isPrelims ? { a: '', b: '', c: '', d: '' } : null,
    word_limit: null, marks: null, subject: null, topic: null, qtype: null, depth: null, tags: [],
  };
  let stem = body;
  if (isPrelims) {
    const first = body.search(/\(\s*a\s*\)/i);
    if (first >= 0) {
      stem = body.slice(0, first);
      const optText = body.slice(first).replace(/\n/g, ' ');
      const parts = optText.split(/\(\s*([a-d])\s*\)/i);
      for (let i = 1; i < parts.length; i += 2) {
        const k = parts[i].toLowerCase();
        if (!out.options[k]) out.options[k] = parts[i + 1].replace(/\s+/g, ' ').trim();
      }
    }
    const stemLines = stem.split('\n');
    const main = [];
    for (const l of stemLines) {
      if (/^\s*[1-9]\s*[.)]\s+\S/.test(l)) out.statements.push(l.trim());
      else if (out.statements.length && !/^(which|how many|select|choose|consider|with reference)/i.test(l.trim()) && !/[?:]\s*$/.test(main.join(' '))) out.statements[out.statements.length - 1] += ' ' + l.trim();
      else main.push(l.trim());
    }
    out.question = main.join(' ').replace(/\s+/g, ' ').trim();
    if (/how many/i.test(out.question)) out.qtype = 'how-many';
    else if (out.statements.length) out.qtype = 'statement-based';
  } else {
    const wl = body.match(/(\d{2,3})\s*words/i);
    if (wl) out.word_limit = +wl[1];
    const mk = body.match(/\b(10|15|20|125)\s*$/);
    if (mk) out.marks = +mk[1];
    out.question = body.replace(/\(?\s*answer in \d+ words\s*\)?/i, '').replace(/\b(10|15|20|125)\s*$/, '').replace(/\s+/g, ' ').trim();
  }
  return out;
}
