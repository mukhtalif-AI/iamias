// Clean-text check for past questions read from OCR. The public site shows only questions
// that pass; the PC site shows everything (the owner can fix the JSON there).
export function pyqProblem(q) {
  const opts = Object.values(q.options || {}).map(String);
  const parts = [q.question || '', ...(q.statements || []), ...opts].map(String);
  const all = parts.join(' \n ');
  const stem = String(q.question || '').trim();
  if (q.needs_review) return 'flagged for review';
  if (/[|¦]/.test(all)) return 'table read as text';
  if (/\s:\s*[A-Z][a-z]+\s*$|\b(?:Column|List)[- ]?(?:I|1)\b/.test(stem) && !(q.statements || []).length && !/\?\s*$/.test(stem)) return 'table question without its table';
  if (/§|\b_\s|\s_\b|\w_\s|_[A-Za-z]+_/.test(all)) return 'OCR underscore or §';
  if (/\b[B-HJ-Z] [a-z]{3,}/.test(all)) return 'word split by OCR';
  if (/\b[A-Z][A-Z][a-z]{3,}/.test(all)) return 'capitals glued to a word';
  if (/\b[A-Z]' [a-z]|'[A-Z] [a-z]/.test(all)) return 'stray quote and letter';
  if ((all.match(/"/g) || []).length % 2) return 'unmatched quotes';
  if (/^[a-z]/.test(stem) || /^([A-Z])\1[”"]?\s+[A-Z]/.test(stem)) return 'stem starts with OCR junk';
  if (/(^|\s)l\.\s/.test(all)) return '"l." read for "1."';
  if (opts.some(o => /^[a-z]{2,}\s?[a-z]?$/.test(o.trim()) || /[|\]{}~]|[\u0900-\u097F]/.test(o))) return 'option is OCR junk';
  if (/[{}~]|\s[|\]]\s|[\u0900-\u097F]/.test(stem + ' ' + (q.statements || []).join(' '))) return 'OCR symbols in the question';
  if ((q.statements || []).some(s => /^[a-z]/.test(String(s).trim()))) return 'statement split wrongly';
  if (q.exam !== 'mains' && !/[?:.)]\s*$/.test(stem)) return 'stem cut off';
  return null;
}

// Safe automatic repairs: "l." read for "1." before a numbered statement.
export function fixPyq(q) {
  const fix = t => typeof t === 'string' ? t.replace(/(^|\s)l\.\s(?=[A-Z])/g, '$11. ') : t;
  return { ...q, question: fix(q.question), statements: Array.isArray(q.statements) ? q.statements.map(fix) : q.statements };
}
