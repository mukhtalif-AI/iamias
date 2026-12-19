'use client';
// Doubts: a to-clear-later list. While reading, one tap saves the line (no searching, no leaving
// the page). Later, on /doubts, you clear each one yourself with a framed Google/YouTube search
// and mark it cleared, with an optional note of what you found. Saved in UPSC_Calude/_data/doubts.json.
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Icon } from './Icon';

const EVT = 'upsc-doubts-change';
const pageKey = p => (String(p || '/').split('#')[0].replace(/^\/learn\//, '/topic/').replace(/\/+$/, '') || '/');
// Turn a doubt into a search query, no AI: your words minus filler, plus the chapter's own terms.
const FILLER = new Set('i me my mine we our you your u the a an this that these those it its is am are was were be been being do does did so then also just really very please can could would should will shall line lines makes make made me doubt doubts confused confusing understand understood dont don\'t didnt didn\'t not sure here there about some any like kind sort thing things one first place in on at to for of and or but with as by from into'.split(' '));
const KEEP = new Set(['how', 'why', 'what', 'where', 'when', 'who', 'which', 'difference', 'vs', 'not']);
export function frameQuery({ question = '', quote = '', chapter = '', terms = [] }) {
  const src = (question.trim() || quote.trim()).replace(/[“”"'‘’()?!.,;:–—-]/g, ' ');
  const words = src.split(/\s+/).filter(Boolean);
  const keep = ws => ws.filter(w => KEEP.has(w.toLowerCase()) || !FILLER.has(w.toLowerCase()));
  // A long doubt usually ends in the real question ("... how did the villager get dollars?"):
  // keep that part whole, and only the weightiest words of the set-up before it.
  const wh = words.map(w => w.toLowerCase()).reduce((at, w, i) => (['how', 'why', 'what', 'where', 'when', 'who', 'which'].includes(w) && i > 0 ? i : at), -1);
  let kept;
  if (wh > 0 && words.length > 12) {
    const ask = keep(words.slice(wh)).slice(0, 8), pre = keep(words.slice(0, wh));
    const big = new Set([...pre].sort((a, b) => b.length - a.length).slice(0, Math.max(2, 11 - ask.length)));
    kept = [...pre.filter(w => big.has(w)), ...ask];
  } else kept = keep(words).slice(0, 12);
  const lowSrc = src.toLowerCase();
  const extra = [];
  for (const t of terms) { const c = t.replace(/[()]/g, '').trim(); if (c.length < 3 || c.length > 40 || lowSrc.includes(c.toLowerCase()) || /^\d+$/.test(c)) continue; extra.push(c.includes(' ') ? `"${c}"` : c); if (extra.length >= 2) break; }
  const topic = chapter.replace(/^(ch(apter)?\s*)?\d+[\s.:·-]*/i, '').replace(/[·|].*$/, '').replace(/,/g, '').trim();
  const parts = ['UPSC', ...kept, ...extra];
  if (topic && kept.length + extra.length < 9 && !lowSrc.includes(topic.toLowerCase())) parts.push(topic);
  return [...new Set(parts.filter(Boolean))].join(' ').replace(/\s+/g, ' ').trim();
}
function termsFor(scene, quote) {
  const scEl = scene ? document.getElementById(scene) : null;
  const t = scEl ? [...scEl.querySelectorAll('.scenebody strong')].map(x => x.textContent.trim()) : [];
  if (quote) t.unshift(...[...document.querySelectorAll('#content strong')].map(x => x.textContent.trim()).filter(x => x.length > 3 && /[A-Z ]/.test(x) && quote.includes(x)));
  return [...new Set(t)].slice(0, 8);
}
// Save without leaving the page. Returns the saved doubt or {error}.
export async function saveDoubt({ page, scene = '', scene_title = '', quote = '', question = '' }) {
  const r = await fetch('/api/doubts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ page, scene, scene_title, quote, question, terms: termsFor(scene, quote), chapter_title: document.querySelector('main h1')?.textContent?.trim() || document.title }) }).then(x => x.json()).catch(() => ({ error: 'Could not reach the site' }));
  if (!r.error) window.dispatchEvent(new Event(EVT));
  return r;
}
export const openDoubt = detail => window.dispatchEvent(new CustomEvent('upsc-doubt-open', { detail }));

export function useDoubts(page) {
  const [list, setList] = useState(null);
  const load = useCallback(() => {
    fetch(page ? `/api/doubts?page=${encodeURIComponent(pageKey(page))}` : '/api/doubts').then(r => r.json()).then(d => setList(d.doubts || [])).catch(() => setList([]));
  }, [page]);
  useEffect(() => { load(); window.addEventListener(EVT, load); return () => window.removeEventListener(EVT, load); }, [load]);
  return list;
}
const patch = body => fetch('/api/doubts', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(() => window.dispatchEvent(new Event(EVT)));
const when = iso => { try { return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); } catch { return ''; } };

// The question, or (when none was typed) a plain note of what you'll get, with a way to add one.
function DoubtQuestion({ d }) {
  const [edit, setEdit] = useState(false);
  const [q, setQ] = useState(d.question || '');
  if (edit) return (
    <form className="doubt-edit" onSubmit={e => { e.preventDefault(); patch({ id: d.id, question: q }); setEdit(false); }}>
      <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="What exactly is unclear?" aria-label="Your question" />
      <button className="primary sm" type="submit">Save</button><button type="button" className="sm" onClick={() => setEdit(false)}>Cancel</button>
    </form>
  );
  // No typed question: nothing but a link to add one. A typed question: tap it to change it.
  if (!d.question) return d.status === 'open' ? <button className="doubt-add" onClick={() => setEdit(true)}>+ Add your question</button> : null;
  return (
    <div className="doubt-ask">
      <span className="doubt-k">Your question</span>
      {d.status === 'open'
        ? <button className="doubt-qbtn" onClick={() => setEdit(true)} aria-label="Edit your question"><span>{d.question}</span><span className="doubt-qhint"><Icon name="pen" /> Edit</span></button>
        : <p className="doubt-qtext">{d.question}</p>}
    </div>
  );
}

export { patch as patchDoubt };

export function DoubtItem({ d, showWhere = false }) {
  const [closing, setClosing] = useState(false);
  const [note, setNote] = useState(d.my_note || '');
  const open = d.status === 'open';
  return (
    <li className={`doubt ${d.status}`}>
      {showWhere && <a className="doubt-where" href={d.href}>{[d.chapter_title, d.scene_title].filter(Boolean).join(' · ') || d.page}</a>}
      {d.quote && <blockquote className="doubt-q">{d.quote}</blockquote>}
      <DoubtQuestion d={d} />
      {!open && <div className="doubt-done"><span className="doubt-k">✓ Cleared{d.cleared_at ? ` · ${when(d.cleared_at)}` : ''}</span>{d.my_note && <p className="doubt-note">{d.my_note}</p>}</div>}
      {closing ? (
        <form className="doubt-edit col" onSubmit={e => { e.preventDefault(); patch({ id: d.id, status: 'cleared', my_note: note }); setClosing(false); }}>
          <textarea autoFocus rows={2} value={note} onChange={e => setNote(e.target.value)} placeholder="What I found (optional)" aria-label="What I found (optional)" />
          <div className="row"><button className="primary sm" type="submit">✓ Mark cleared</button><button type="button" className="sm" onClick={() => setClosing(false)}>Cancel</button></div>
        </form>
      ) : (
        <div className="doubt-acts">
          {open ? <>
            <button className="doubt-act main" onClick={() => setClosing(true)}>✓ Mark cleared</button>
            <button className="doubt-act" onClick={() => patch({ id: d.id, status: 'withdrawn' })}>✕ Remove</button>
          </> : <button className="doubt-act" onClick={() => patch({ id: d.id, status: 'open' })}>↺ Reopen</button>}
        </div>
      )}
      {showWhere && open && <DoubtSearch d={d} />}
    </li>
  );
}

// Only on the doubts list (never while reading): a framed search you can edit, then Google or YouTube.
function DoubtSearch({ d }) {
  const auto = frameQuery({ question: d.question, quote: d.quote, chapter: d.chapter_title, terms: d.terms || [] });
  const [q, setQ] = useState(auto);
  return (
    <div className="doubt-search">
      <input aria-label="Search words" value={q} onChange={e => setQ(e.target.value)} />
      <a className="btn sm" href={`https://www.google.com/search?q=${encodeURIComponent(q)}`} target="_blank" rel="noopener noreferrer"><Icon name="search" /> Google</a>
      <a className="btn sm" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`} target="_blank" rel="noopener noreferrer"><Icon name="play" /> YouTube</a>
    </div>
  );
}

// Under each story scene: a quiet "Ask a doubt" link, and any doubts already asked here.
export function SceneDoubts({ list, scene, sceneTitle }) {
  const mine = (list || []).filter(d => d.scene === scene && d.status === 'open');
  return (
    <div className="scene-doubts">
      {mine.length > 0 && <ul className="doubt-list">{mine.map(d => <DoubtItem key={d.id} d={d} />)}</ul>}
      <button className="doubt-btn" onClick={() => openDoubt({ scene, scene_title: sceneTitle })}><Icon name="doubt" /> Ask a doubt about this part</button>
    </div>
  );
}

// The box that takes the doubt (opened from the selection bar or a scene). Mounted once in the layout.
export function DoubtBox() {
  const path = usePathname() || '/';
  const [d, setD] = useState(null); // {quote, scene, scene_title}
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const ta = useRef(null);
  useEffect(() => {
    const on = e => { setD(e.detail || {}); setQ(''); setState(''); setTimeout(() => ta.current?.focus(), 50); };
    window.addEventListener('upsc-doubt-open', on); return () => window.removeEventListener('upsc-doubt-open', on);
  }, []);
  useEffect(() => { const k = e => { if (e.key === 'Escape') setD(null); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  if (!d) return null;
  const send = async () => {
    setState('saving');
    const r = await saveDoubt({ page: path, scene: d.scene, scene_title: d.scene_title, quote: d.quote, question: q });
    if (r.error) { setState('error:' + r.error); return; }
    setState('saved'); setTimeout(() => setD(null), 1100);
  };
  return (
    <div className="doubtbox-wrap" onClick={() => setD(null)}>
      <div className="doubtbox" role="dialog" aria-label="Ask a doubt" onClick={e => e.stopPropagation()}>
        <h3><Icon name="doubt" /> Ask a doubt</h3>
        {d.quote && <blockquote className="doubt-q">{d.quote}</blockquote>}
        {!d.quote && d.scene_title && <p className="small muted">About: {d.scene_title}</p>}
        {state === 'saved' ? <>
          <p>✓ Saved for later. Keep reading; clear your <a href="/doubts">doubts list</a> after the chapter.</p>
        </> : <>
          <textarea ref={ta} rows={2} value={q} onChange={e => setQ(e.target.value)} placeholder="What doesn't add up? e.g. Where does the village get dollars from in the first place?" onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && q.trim()) { e.preventDefault(); send(); } }} />
          {state.startsWith('error:') && <p className="small" role="alert">{state.slice(6)}</p>}
          <div className="row"><button className="primary" disabled={(!q.trim() && !d.quote) || state === 'saving'} onClick={send}>Save for later</button><button onClick={() => setD(null)}>Cancel</button></div>
          <p className="small muted">Jot it down and keep reading. Clear your doubts list after the chapter.</p>
        </>}
      </div>
    </div>
  );
}

// Doubts on a chapter page that aren't tied to a story scene (older-format chapters, selections outside scenes).
export function PageDoubts() {
  const path = usePathname() || '/';
  const on = /^\/(topic|learn)\//.test(path);
  const list = useDoubts(on ? path : null);
  if (!on || !list) return null;
  const rest = list.filter(d => d.status === 'open').filter(d => !d.scene || !document.getElementById(d.scene)?.classList.contains('scene'));
  if (!rest.length) return null;
  return <section className="page-doubts"><h2>Your doubts on this page</h2><ul className="doubt-list">{rest.map(d => <DoubtItem key={d.id} d={d} />)}</ul></section>;
}

// End of a chapter: a gentle count, never a pop-up.
export function DoubtNudge({ list }) {
  const n = (list || []).filter(d => d.status === 'open').length;
  if (!n) return null;
  return <p className="doubt-nudge">You saved {n} doubt{n === 1 ? '' : 's'} in this chapter. <a href="/doubts">Clear them now →</a></p>;
}
