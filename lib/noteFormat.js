'use client';
// The notepad edits formatted text (no Markdown symbols on screen) but files stay plain
// Markdown in UPSC_Calude/my-notes, so they open anywhere and export cleanly.
//   mdToHtml(md)    file -> what the editor shows
//   htmlToMd(root)  editor -> file
// Supported: paragraphs, ## / ### headings, **bold**, *italic*, bullet and numbered lists,
// "- [ ]" to-revise checkboxes, quote cards ("> text" + "> — [scene](link)"), links,
// colour highlights (<mark class="c-y|c-g|c-p|c-b">), #tags.
import { marked } from 'marked';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const COLORS = [['y', 'Yellow'], ['g', 'Green'], ['p', 'Pink'], ['b', 'Blue']];
export const TAG_RE = /(^|[\s(])#([A-Za-z][\w-]{1,30})/g;

export function mdToHtml(md) {
  if (!String(md || '').trim()) return '<p><br></p>';
  const tmp = document.createElement('div');
  tmp.innerHTML = marked.parse(md);
  // task list items -> to-revise checkboxes
  tmp.querySelectorAll('li').forEach(li => {
    const box = li.querySelector(':scope > input[type=checkbox], :scope > p > input[type=checkbox]');
    let done = null;
    if (box) { done = box.checked; box.remove(); }
    else { const m = li.firstChild?.nodeType === 3 && li.firstChild.data.match(/^\[( |x)\]\s?/i); if (m) { done = /x/i.test(m[1]); li.firstChild.data = li.firstChild.data.slice(m[0].length); } }
    if (done !== null) { li.className = 'todo'; li.dataset.done = done ? '1' : '0'; li.closest('ul')?.classList.add('todos'); }
  });
  // quote + "— [scene](link)" -> quote card
  tmp.querySelectorAll('blockquote').forEach(bq => {
    bq.classList.add('qcard');
    const last = bq.lastElementChild;
    if (last && /^\s*—/.test(last.textContent) && last.querySelector('a')) { last.className = 'qsrc'; last.contentEditable = 'false'; }
  });
  // #tags -> chips
  const walk = document.createTreeWalker(tmp, NodeFilter.SHOW_TEXT);
  const texts = []; for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentElement.closest('a, code')) texts.push(n);
  for (const n of texts) {
    if (!TAG_RE.test(n.data)) continue; TAG_RE.lastIndex = 0;
    const span = document.createElement('span');
    span.innerHTML = esc(n.data).replace(TAG_RE, (m, pre, t) => `${pre}<span class="ntag">#${t}</span>`);
    n.replaceWith(...span.childNodes);
  }
  return tmp.innerHTML;
}

function inline(node) {
  let out = '';
  for (const c of node.childNodes) {
    if (c.nodeType === 3) { out += c.data.replace(/\u00a0/g, ' '); continue; }
    if (c.nodeType !== 1) continue;
    const t = c.tagName, inner = inline(c);
    if (t === 'BR') out += '  \n';
    else if (t === 'STRONG' || t === 'B') out += inner.trim() ? `**${inner.trim()}**` : inner;
    else if (t === 'EM' || t === 'I') out += inner.trim() ? `*${inner.trim()}*` : inner;
    else if (t === 'MARK') { const k = (c.className.match(/c-([ygpb])/) || [, 'y'])[1]; out += inner.trim() ? `<mark class="c-${k}">${inner}</mark>` : inner; }
    else if (t === 'A') out += `[${inner || c.href}](${c.getAttribute('href') || ''})`;
    else if (t === 'CODE') out += '`' + inner + '`';
    else if (c.classList.contains('ntag')) out += inner;
    else out += inner;
  }
  return out;
}

function block(el, depth = 0) {
  const t = el.tagName;
  if (t === 'H1' || t === 'H2') return `## ${inline(el).trim()}`;
  if (t === 'H3' || t === 'H4') return `### ${inline(el).trim()}`;
  if (t === 'UL' || t === 'OL') {
    const pad = '  '.repeat(depth);
    return [...el.children].filter(li => li.tagName === 'LI').map((li, i) => {
      const lead = li.classList.contains('todo') ? `- [${li.dataset.done === '1' ? 'x' : ' '}] ` : t === 'OL' ? `${i + 1}. ` : '- ';
      const own = [...li.childNodes].filter(n => !(n.nodeType === 1 && (n.tagName === 'UL' || n.tagName === 'OL')));
      const wrap = document.createElement('span'); own.forEach(n => wrap.appendChild(n.cloneNode(true)));
      const sub = [...li.children].filter(n => n.tagName === 'UL' || n.tagName === 'OL').map(n => block(n, depth + 1)).join('\n');
      return pad + lead + inline(wrap).replace(/\s*\n\s*/g, ' ').trim() + (sub ? '\n' + sub : '');
    }).join('\n');
  }
  if (t === 'BLOCKQUOTE') {
    const parts = [...el.children].length ? [...el.children].map(c => (c.classList.contains('qsrc') ? '—' + inline(c).replace(/^\s*—/, '') : inline(c).trim())) : [inline(el).trim()];
    return parts.filter(Boolean).map(p => '> ' + p.trim()).join('\n>\n');
  }
  if (t === 'HR') return '---';
  if ((t === 'DIV' || t === 'P') && [...el.children].some(c => /^(P|UL|OL|H\d|BLOCKQUOTE|DIV)$/.test(c.tagName))) return [...el.childNodes].map(n => (n.nodeType === 1 ? block(n, depth) : n.data.trim())).filter(Boolean).join('\n\n');
  return inline(el).trim();
}

export function htmlToMd(root) {
  const out = [];
  for (const n of root.childNodes) {
    if (n.nodeType === 3) { if (n.data.trim()) out.push(n.data.trim()); continue; }
    if (n.nodeType !== 1) continue;
    const b = block(n);
    if (b.trim()) out.push(b);
  }
  return out.join('\n\n').replace(/\n{3,}/g, '\n\n').trim() + (out.length ? '\n' : '');
}

export function quoteCardHtml(text, name, href) {
  return `<blockquote class="qcard"><p>${esc(text)}</p><p class="qsrc" contenteditable="false">— <a href="${esc(href)}">${esc(name)}</a></p></blockquote><p><br></p>`;
}

// For the notes page: tags and open to-revise items found in a note's Markdown.
export function tagsIn(md) { const s = new Set(); for (const m of String(md || '').matchAll(TAG_RE)) s.add(m[2].toLowerCase()); return [...s]; }
export function todosIn(md) { return [...String(md || '').matchAll(/^\s*- \[( |x)\] (.+)$/gim)].map(m => ({ done: m[1].toLowerCase() === 'x', text: m[2].replace(/<[^>]+>/g, '').replace(/\*\*|\*/g, '').trim() })); }
