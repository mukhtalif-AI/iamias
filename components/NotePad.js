'use client';
// Your own notepad on every page (button on the right edge, or the N key).
// You write formatted text (no Markdown symbols on screen); it is saved as a Markdown file in
// UPSC_Calude/my-notes/<subject>/<page>.md, so it survives website updates and clearing the browser.
// Select text while reading -> "Note this" drops it here as a quote card linked to its scene.
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { readHighlights } from './SelectNote';
import { downloadFile } from '../lib/exportNotes';
import { mdToHtml, htmlToMd, quoteCardHtml, COLORS } from '../lib/noteFormat';
import { IS_PUBLIC } from '../lib/siteMode';
import { Icon } from './Icon';

const LOCAL = 'upsc.mynotes.pending';

function pageTitle() {
  const h = document.querySelector('main h1');
  return (h?.textContent || document.title || location.pathname).trim().slice(0, 160);
}

export default function NotePad() {
  const path = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [where, setWhere] = useState(null);
  const [status, setStatus] = useState('');
  const [has, setHas] = useState(false);
  const [hls, setHls] = useState([]);
  const [empty, setEmpty] = useState(true);
  const timer = useRef(null);
  const ed = useRef(null);
  const mdRef = useRef('');
  const skip = path === '/notes';

  useEffect(() => {
    const on = () => setHls(readHighlights()[path] || []);
    on(); window.addEventListener('upsc-highlights-change', on); window.addEventListener('upsc-synced', on);
    return () => { window.removeEventListener('upsc-highlights-change', on); window.removeEventListener('upsc-synced', on); };
  }, [path]);

  function save(md) {
    setStatus('Saving…');
    const body = { page: path, title: pageTitle(), text: md };
    fetch('/api/mynotes', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(r => r.json()).then(d => {
        if (d.error) throw new Error(d.error);
        try { const all = JSON.parse(localStorage.getItem(LOCAL) || '{}'); delete all[path]; localStorage.setItem(LOCAL, JSON.stringify(all)); } catch {}
        setStatus(d.removed ? 'Empty: nothing saved' : 'Saved ✓'); setHas(!d.removed);
      })
      .catch(() => {
        try { const all = JSON.parse(localStorage.getItem(LOCAL) || '{}'); all[path] = { text: md, at: Date.now() }; localStorage.setItem(LOCAL, JSON.stringify(all)); } catch {}
        setStatus('Could not reach the notes folder. Kept in this browser; will retry.');
      });
  }
  // after every edit: editor -> Markdown -> file (debounced)
  const changed = () => {
    if (!ed.current) return;
    const md = htmlToMd(ed.current);
    setEmpty(!ed.current.textContent.trim() && !ed.current.querySelector('li, blockquote'));
    if (md === mdRef.current) return;
    mdRef.current = md; setStatus('…');
    clearTimeout(timer.current); timer.current = setTimeout(() => save(md), 700);
  };
  const load = md => { mdRef.current = md; if (ed.current) ed.current.innerHTML = mdToHtml(md); setEmpty(!md.trim()); };

  // load this page's note
  useEffect(() => {
    if (skip) return;
    let live = true;
    load(''); setStatus('');
    fetch(`/api/mynotes?page=${encodeURIComponent(path)}`).then(r => r.json()).then(d => {
      if (!live) return;
      let t = d.text || '', pending = false;
      try { const p = JSON.parse(localStorage.getItem(LOCAL) || '{}')[path]; if (p && p.text !== t) { t = p.text; pending = true; } } catch {}
      load(t); setHas(!!t.trim()); setWhere(IS_PUBLIC ? null : `my-notes/${d.folder}/${d.file}`);
      if (pending) save(t);
    }).catch(() => {});
    return () => { live = false; };
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Note this": a quote card at the end, caret on a fresh line under it
  useEffect(() => {
    if (skip) return;
    const add = e => {
      setOpen(true);
      const d = e.detail || {};
      setTimeout(() => {
        const el = ed.current; if (!el) return;
        if (!el.textContent.trim() && !el.querySelector('blockquote, li')) el.innerHTML = '';
        el.insertAdjacentHTML('beforeend', quoteCardHtml(d.quote || '', d.name || 'this page', d.href || path));
        const last = el.lastElementChild;
        el.focus();
        const r = document.createRange(); r.selectNodeContents(last); r.collapse(true);
        const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        last.scrollIntoView({ block: 'nearest' });
        changed();
      }, 120);
    };
    window.addEventListener('upsc-notes-append', add);
    return () => window.removeEventListener('upsc-notes-append', add);
  }, [skip, path]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (skip) return;
    const k = e => {
      const typing = /input|textarea|select/i.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
      if (e.key === 'Escape' && open) { setOpen(false); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); setOpen(o => !o); }
    };
    const o = () => setOpen(true);
    window.addEventListener('keydown', k); window.addEventListener('upsc-open-notes', o);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('upsc-open-notes', o); };
  }, [open, skip]);
  useEffect(() => { if (open) setTimeout(() => ed.current?.focus(), 200); }, [open]);
  // PC: the open notepad sits beside the page instead of covering it
  useEffect(() => { document.body.classList.toggle('np-docked', open); return () => document.body.classList.remove('np-docked'); }, [open]);

  // ---- editing commands ----
  const keepFocus = e => e.preventDefault();
  const cmd = (c, v) => { ed.current?.focus(); document.execCommand(c, false, v); changed(); };
  const block = tag => {
    const cur = document.queryCommandValue('formatBlock').toLowerCase();
    cmd('formatBlock', cur === tag ? 'p' : tag);
  };
  const todo = () => {
    ed.current?.focus();
    const s = window.getSelection(); const li = s?.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement)?.closest('li');
    if (li && li.closest('ul')) { const on = !li.classList.contains('todo'); li.closest('ul').querySelectorAll(':scope > li').forEach(x => { x.classList.toggle('todo', on); if (on && !x.dataset.done) x.dataset.done = '0'; }); li.closest('ul').classList.toggle('todos', on); changed(); return; }
    document.execCommand('insertUnorderedList');
    const n = window.getSelection()?.anchorNode; const l2 = n && (n.nodeType === 1 ? n : n.parentElement)?.closest('li');
    if (l2) { l2.closest('ul').classList.add('todos'); l2.closest('ul').querySelectorAll(':scope > li').forEach(x => { x.classList.add('todo'); x.dataset.done = x.dataset.done || '0'; }); }
    changed();
  };
  const color = k => {
    const s = window.getSelection(); if (!s || s.isCollapsed || !ed.current?.contains(s.anchorNode)) return;
    const r = s.getRangeAt(0);
    const inMark = (r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement).closest('mark');
    if (inMark) { if (inMark.className === 'c-' + k) { inMark.replaceWith(...inMark.childNodes); } else inMark.className = 'c-' + k; changed(); return; }
    const m = document.createElement('mark'); m.className = 'c-' + k;
    m.appendChild(r.extractContents()); r.insertNode(m);
    s.removeAllRanges(); changed();
  };
  // click a to-revise box (its left edge) to tick it
  const click = e => {
    const li = e.target.closest?.('li.todo');
    if (li && e.clientX - li.getBoundingClientRect().left < 26) { e.preventDefault(); li.dataset.done = li.dataset.done === '1' ? '0' : '1'; changed(); return; }
    const a = e.target.closest?.('a');
    if (a && (e.ctrlKey || e.metaKey || a.closest('.qsrc'))) { e.preventDefault(); setOpen(false); location.href = a.getAttribute('href'); }
  };
  // typing "- " or "[] " at the start of a line starts a list / checkbox list; "## " a heading
  const keyup = e => {
    if (e.key !== ' ') return;
    const s = window.getSelection(); const n = s?.anchorNode; if (!n || n.nodeType !== 3) return;
    const t = n.data.slice(0, s.anchorOffset).replace(/\u00a0/g, ' ');
    const blockEl = n.parentElement.closest('p, div:not(.np-edit)');
    if (!blockEl || blockEl.textContent.replace(/\u00a0/g, ' ').indexOf(t) !== 0) return;
    const go = (len, fn) => { n.data = n.data.slice(len); fn(); };
    if (t === '- ' || t === '* ') go(2, () => cmd('insertUnorderedList'));
    else if (t === '1. ') go(3, () => cmd('insertOrderedList'));
    else if (t === '[] ' || t === '[ ] ') go(t.length, todo);
    else if (t === '## ') go(3, () => cmd('formatBlock', 'h3'));
    else if (t === '> ') go(2, () => cmd('formatBlock', 'blockquote'));
  };
  const paste = e => { e.preventDefault(); const t = e.clipboardData.getData('text/plain'); document.execCommand('insertText', false, t); changed(); };

  const exportThis = () => {
    const title = pageTitle();
    const hl = hls.length ? '\n\n## Highlights\n\n' + hls.map(h => `- ${h.t}${h.s ? ` _(${h.s})_` : ''}`).join('\n') : '';
    downloadFile(`${title.replace(/[^\w\- ]+/g, '').trim().slice(0, 60) || 'note'}.md`, `# ${title}\n\nPage: ${location.origin}${path}\n\n${mdRef.current.trim()}${hl}\n`, 'text/markdown');
  };
  if (skip) return null;
  return (
    <>
      <button className={`np-tab ${has ? 'has' : ''} ${open ? 'hide' : ''}`} onClick={() => setOpen(true)} title="My notes for this page (N)"><Icon name="notes" /> <span>My notes</span>{has && <i aria-label="has notes" />}</button>
      <aside className={`np ${open ? 'open' : ''}`} aria-hidden={!open} aria-label="My notes for this page">
        <header className="np-head">
          <b><Icon name="notes" /> My notes</b>
          <span className="spacer" />
          <Link className="small" href="/notes" onClick={() => setOpen(false)}>All my notes</Link>
          <button className="iconbtn" onClick={() => setOpen(false)} aria-label="Close (Esc)">✕</button>
        </header>
        <div className="np-tools" role="toolbar" aria-label="Formatting" onMouseDown={keepFocus}>
          <button onClick={() => cmd('bold')} title="Bold (Ctrl+B)" aria-label="Bold"><b>B</b></button>
          <button onClick={() => cmd('italic')} title="Italic (Ctrl+I)" aria-label="Italic"><i>I</i></button>
          <button onClick={() => block('h3')} title="Heading" aria-label="Heading">H</button>
          <button onClick={() => cmd('insertUnorderedList')} title="Bullet list" aria-label="Bullet list">•≡</button>
          <button onClick={() => cmd('insertOrderedList')} title="Numbered list" aria-label="Numbered list">1≡</button>
          <button onClick={todo} title="To revise: a checkbox list" aria-label="To-revise checkbox list"><Icon name="syllabus" /> Revise</button>
          <span className="np-colors" aria-label="Highlight colour">
            {COLORS.map(([k, name]) => <button key={k} className={`np-c c-${k}`} onClick={() => color(k)} title={`${name} highlight (select text first)`} aria-label={`${name} highlight`} />)}
          </span>
        </div>
        <div className="np-editwrap">
          {empty && <p className="np-ph">Write in your own words: doubts, tricks, links you noticed. Type #tag to tag a note. Tip: select a sentence on the page and press Note this.</p>}
          <div ref={ed} className="np-edit" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Your notes"
            onInput={changed} onClick={click} onKeyUp={keyup} onPaste={paste} spellCheck />
        </div>
        {hls.length > 0 && (
          <details className="np-hls">
            <summary><Icon name="highlight" /> {hls.length} highlight{hls.length === 1 ? '' : 's'} on this page</summary>
            <ul>{hls.map(h => <li key={h.t}><a href={h.id ? '#' + h.id : '#'} onClick={() => setOpen(false)} className={`c-${h.c || 'y'}`}>{h.t.length > 140 ? h.t.slice(0, 140) + '…' : h.t}</a></li>)}</ul>
          </details>
        )}
        <footer className="np-foot">
          <span className="small muted">{where ? <>Saved in <code>{where}</code></> : null}</span>
          <span className="spacer" />
          <span className="small muted">{status}</span>
          <button className="sm" onClick={exportThis} disabled={empty && !hls.length} title="Download this page's note">⬇</button>
        </footer>
      </aside>
    </>
  );
}
