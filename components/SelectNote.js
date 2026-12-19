'use client';
// Select any text you're reading and a small bar appears:
//   🖍 Highlight      keeps a marker-pen highlight on this page (synced like the rest of your progress)
//   📝 Note this      drops the passage into this page's notepad as a quote, ready for your own words
//   ❓ Doubt          one tap: the passage goes on your doubts list for later (components/Doubts.js)
// Click a highlight to note it or remove it. Highlights are matched by their text, so they
// survive website updates as long as the sentence in the notes doesn't change.
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { saveDoubt, patchDoubt } from './Doubts';
import { Icon } from './Icon';

export const HL_KEY = 'upsc.highlights.v1';
const EVT = 'upsc-highlights-change';
export function readHighlights() { try { return JSON.parse(localStorage.getItem(HL_KEY) || '{}'); } catch { return {}; } }
function writeHighlights(all) { try { localStorage.setItem(HL_KEY, JSON.stringify(all)); } catch {} window.dispatchEvent(new Event(EVT)); }
const norm = s => s.replace(/\s+/g, ' ').trim();
const READ = '.md, .scenebody, .clozetext, .pyqcard, .lesson, article';

function sectionOf(node) {
  const el = node.nodeType === 1 ? node : node.parentElement;
  const sc = el?.closest('article.scene[id]');
  if (sc) return { id: sc.id, name: sc.querySelector('h3')?.textContent?.trim() || '' };
  const sec = el?.closest('section[id]');
  if (sec) return { id: sec.id, name: sec.querySelector('h2')?.textContent?.trim() || '' };
  return { id: '', name: '' };
}

// Wrap every occurrence-run of `quote` inside main's reading areas with <mark class="uhl">.
function paint(quotes) {
  const main = document.getElementById('content'); if (!main) return;
  main.querySelectorAll('mark.uhl').forEach(m => { const p = m.parentNode; while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); p.normalize(); });
  if (!quotes.length) return;
  const cmap = new Map(quotes.map(q => [q.t, q.c]));
  for (const area of main.querySelectorAll('.md, .scenebody')) {
    if (area.parentElement?.closest('.md, .scenebody')) continue;
    const nodes = []; let full = '';
    const walk = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) { nodes.push({ n, start: full.length }); full += n.data; }
    // compare on a whitespace-collapsed copy, mapping back to raw offsets
    const map = []; let flat = '';
    for (let i = 0; i < full.length; i++) { const c = /\s/.test(full[i]) ? ' ' : full[i]; if (c === ' ' && flat.endsWith(' ')) continue; map.push(i); flat += c; }
    const ranges = [];
    for (const q of quotes) {
      const nq = norm(q.t); if (nq.length < 3) continue;
      let at = flat.indexOf(nq);
      while (at >= 0) { ranges.push([map[at], map[at + nq.length - 1] + 1, q.t]); at = flat.indexOf(nq, at + nq.length); }
    }
    for (const [a, b, t] of ranges.sort((x, y) => y[0] - x[0])) {
      for (let k = nodes.length - 1; k >= 0; k--) {
        const { n, start } = nodes[k]; const end = start + n.data.length;
        if (end <= a || start >= b) continue;
        const s = Math.max(a, start) - start, e = Math.min(b, end) - start;
        if (e <= s || !n.parentNode) continue;
        const r = document.createRange(); r.setStart(n, s); r.setEnd(n, e);
        const m = document.createElement('mark'); m.className = 'uhl c-' + (cmap.get(t) || 'y'); m.dataset.q = t;
        try { r.surroundContents(m); } catch {}
      }
    }
  }
}

export default function SelectNote() {
  const path = usePathname() || '/';
  const [bar, setBar] = useState(null); // {x, y, text, mark?}
  const painting = useRef(false);
  const [toast, setToast] = useState('');
  const toastT = useRef(0);

  // paint saved highlights, and again whenever the page content changes
  useEffect(() => {
    let t = 0;
    let sig = '';
    const run = () => {
      // never repaint under a live selection (it would drop it), nor when nothing changed
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && document.getElementById('content')?.contains(sel.anchorNode)) { later(); return; }
      const qs = readHighlights()[path] || [];
      const main = document.getElementById('content');
      const now = JSON.stringify(qs) + '|' + (main ? main.querySelectorAll('.md, .scenebody').length : 0) + '|' + (main ? main.querySelectorAll('mark.uhl').length : 0);
      if (now === sig) return;
      painting.current = true;
      paint(qs);
      sig = JSON.stringify(qs) + '|' + (main ? main.querySelectorAll('.md, .scenebody').length : 0) + '|' + (main ? main.querySelectorAll('mark.uhl').length : 0);
      setTimeout(() => { painting.current = false; }, 0);
    };
    function later() { if (painting.current) return; clearTimeout(t); t = setTimeout(run, 350); }
    run(); const t0 = setTimeout(run, 900);
    const main = document.getElementById('content');
    const mo = new MutationObserver(muts => { if (muts.every(m => [...m.addedNodes, ...m.removedNodes].every(x => x.nodeName === 'MARK' || x.nodeType === 3))) return; later(); });
    if (main) mo.observe(main, { childList: true, subtree: true });
    window.addEventListener(EVT, run); window.addEventListener('upsc-synced', run);
    return () => { mo.disconnect(); clearTimeout(t); clearTimeout(t0); window.removeEventListener(EVT, run); window.removeEventListener('upsc-synced', run); };
  }, [path]);

  useEffect(() => {
    let t = 0;
    const show = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) { setBar(b => (b && !b.mark ? null : b)); return; }
      const text = norm(sel.toString());
      const r = sel.getRangeAt(0);
      const host = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
      if (text.length < 3 || text.length > 1200 || !host?.closest('#content') || !host.closest(READ) || host.closest('input, textarea, button, .np, .board')) { setBar(null); return; }
      const box = r.getBoundingClientRect();
      // on touch screens the phone's own copy menu sits above the selection, so go below it
      const touch = window.matchMedia('(pointer: coarse)').matches;
      setBar({ x: Math.min(window.innerWidth - 120, Math.max(120, box.left + box.width / 2)), y: touch ? box.bottom + 64 : box.top, text, sec: sectionOf(r.startContainer) });
    };
    const later = () => { clearTimeout(t); t = setTimeout(show, 220); };
    const click = e => {
      const m = e.target.closest?.('mark.uhl');
      if (m && window.getSelection()?.isCollapsed) { const b = m.getBoundingClientRect(); setBar({ x: Math.min(window.innerWidth - 120, Math.max(120, b.left + b.width / 2)), y: b.top, text: m.dataset.q, sec: sectionOf(m), mark: true }); }
      else if (!e.target.closest?.('.selbar')) later();
    };
    document.addEventListener('selectionchange', later);
    document.addEventListener('click', click);
    const hide = () => setBar(null);
    window.addEventListener('scroll', hide, { passive: true });
    return () => { document.removeEventListener('selectionchange', later); document.removeEventListener('click', click); window.removeEventListener('scroll', hide); clearTimeout(t); };
  }, []);
  useEffect(() => setBar(null), [path]);

  if (!bar) return toast ? <DoubtToast t={toast} hold={() => clearTimeout(toastT.current)} done={() => setToast('')} /> : null;
  const highlight = (c = 'y') => {
    const all = readHighlights(); const list = (all[path] || []).filter(h => h.t !== bar.text);
    list.push({ c, t: bar.text, s: bar.sec?.name || '', id: bar.sec?.id || '', at: Date.now(), title: document.querySelector('main h1')?.textContent?.trim() || document.title });
    all[path] = list; writeHighlights(all);
    window.getSelection()?.removeAllRanges(); setBar(null);
  };
  const unhighlight = () => {
    const all = readHighlights(); all[path] = (all[path] || []).filter(h => h.t !== bar.text);
    if (!all[path].length) delete all[path];
    writeHighlights(all); setBar(null);
  };
  const note = () => {
    const name = bar.sec?.name || document.querySelector('main h1')?.textContent?.trim() || 'this page';
    window.dispatchEvent(new CustomEvent('upsc-notes-append', { detail: { quote: bar.text, name, href: bar.sec?.id ? `${path}#${bar.sec.id}` : path } }));
    window.getSelection()?.removeAllRanges(); setBar(null);
  };
  // one tap: saves the passage to the doubts list and gets out of the way
  const doubt = async () => {
    const t = bar.text, sec = bar.sec;
    window.getSelection()?.removeAllRanges(); setBar(null);
    const r = await saveDoubt({ page: path, quote: t, scene: sec?.id || '', scene_title: sec?.name || '' });
    if (r.error) { setToast({ msg: 'Could not save the doubt' }); setTimeout(() => setToast(''), 2000); return; }
    setToast({ msg: 'Saved to your doubts list', id: r.id });
    clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 6000);
  };
  return (
    <div className="selbar" role="toolbar" aria-label="Selected text" style={{ left: bar.x, top: Math.max(70, bar.y - 52) }} onMouseDown={e => e.preventDefault()}>
      <span className="sb-colors" aria-label="Highlight">
        <span className="sb-lab"><Icon name="highlight" /></span>
        {[['y', 'Yellow'], ['g', 'Green'], ['p', 'Pink'], ['b', 'Blue']].map(([k, n]) => <button key={k} className={`sb-c c-${k}`} onClick={() => highlight(k)} aria-label={`${n} highlight`} title={`${n} highlight`} />)}
      </span>
      {bar.mark && <button onClick={unhighlight}>✕ Remove</button>}
      <button onClick={note}><Icon name="notes" /> Note this</button>
      <button onClick={doubt}><Icon name="doubt" /> Doubt</button>
    </div>
  );
}

// After a one-tap doubt: an optional one-line question, then it gets out of the way.
function DoubtToast({ t, hold, done }) {
  const [q, setQ] = useState('');
  const [ok, setOk] = useState(false);
  if (!t.id) return <div className="seltoast" role="status">{t.msg}</div>;
  return (
    <form className="seltoast dt" role="status" onFocus={hold} onSubmit={e => { e.preventDefault(); if (q.trim()) { patchDoubt({ id: t.id, question: q }); setOk(true); setTimeout(done, 900); } else done(); }}>
      <span>{ok ? '✓ Question added' : t.msg}</span>
      {!ok && <><input value={q} onChange={e => setQ(e.target.value)} placeholder="Add your question (optional)" aria-label="Add your question (optional)" />
      <button type="submit">{q.trim() ? 'Add' : 'Done'}</button></>}
    </form>
  );
}
