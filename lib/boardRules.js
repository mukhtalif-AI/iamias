// Pure rules for what the board engine can draw. Used by the note checker.
// Causation chain: 3+ steps; a "**Why:**" step should also say What and Led to.
export function validateChain(md) {
  const out = [];
  const items = String(md || '').split(/\r?\n/).filter(l => /^\s{0,3}(\d+[.)]|[-*+])\s+/.test(l) || /->|→/.test(l));
  if (!md || !String(md).trim()) return out;
  if (items.length < 3) out.push({ level: 'warn', msg: `Causation chain has ${items.length} step(s); the chain puzzle needs at least 3.` });
  const all = String(md);
  if (/\*\*Why:?\*\*/i.test(all) && !(/\*\*What:?\*\*/i.test(all) && /\*\*(Led to|Then):?\*\*/i.test(all))) out.push({ level: 'warn', msg: 'Chain has a "Why" step but no "What" or "Led to" step.' });
  return out;
}
// "**On the board:** a → b → c": 2-8 short boxes.
export function validateBoard(line) {
  const m = String(line).match(/^\s*\*\*On the board:?\*\*:?\s*(.+)$/i);
  if (!m) return [];
  const parts = m[1].split(/\s*(?:→|->|=>)\s*/).filter(Boolean);
  const out = [];
  if (parts.length < 2) out.push({ level: 'warn', msg: 'Board line needs at least 2 boxes joined by →.' });
  if (parts.length > 8) out.push({ level: 'warn', msg: `Board line has ${parts.length} boxes; only the first 8 are drawn.` });
  parts.forEach(p => { if (p.replace(/\*\*/g, '').length > 60) out.push({ level: 'warn', msg: `Board box too long to draw: "${p.slice(0, 50)}…"` }); });
  return out;
}
