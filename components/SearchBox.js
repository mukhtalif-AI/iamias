'use client';
import { BIG } from '../lib/bigPicture';
// Quick jump: type a few letters to go straight to any topic, timeline or page.
// Press / or Ctrl+K from anywhere. Enter with nothing picked runs a full search.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IS_PUBLIC, isPcOnlyPage } from '../lib/siteMode';
import { SubjectIcon, Icon } from './Icon';

const PAGES = [
  ['Dashboard', '/'], ["Today's plan", '/learn'], ['Practice', '/practice'], ['Connections', '/map'], ['Atlas (maps and photos)', '/atlas'],
  ['Past questions: papers', '/pyq'], ['Past questions: browse all', '/pyq/questions'], ['Library', '/library'], ['Syllabus tracker', '/syllabus'], ['My weak spots', '/weak'], ['My notes', '/notes'], ['My doubts', '/doubts'], ['Placement test: find your level', '/placement'], ['Note checker', '/checker'], ['Settings and backup', '/settings'],
];
if (IS_PUBLIC) for (let i = PAGES.length - 1; i >= 0; i--) if (isPcOnlyPage(PAGES[i][1])) PAGES.splice(i, 1);
if (IS_PUBLIC) PAGES.push(['Account and sync', '/account'], ['Privacy', '/privacy']);

export default function SearchBox({ nav = [] }) {
  const ref = useRef(null);
  const router = useRouter();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [k, setK] = useState(0);
  useEffect(() => {
    const onKey = e => {
      const typing = /input|textarea|select/i.test(document.activeElement?.tagName || '');
      if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); ref.current?.focus(); setOpen(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const items = useMemo(() => {
    const all = [
      ...PAGES.map(([t, h]) => ({ t, h, kind: 'Page' })),
      ...nav.flatMap(s => [
        { t: s.name, h: `/subject/${s.slug}`, kind: 'Subject', e: <SubjectIcon slug={s.slug} size={18} /> },
        ...(s.era ? [{ t: `${s.name}: timeline`, h: `/era/${s.slug}`, kind: 'Timeline', e: <Icon name="timeline" size={18} /> }] : []),
        ...(BIG[s.slug] ? [{ t: BIG[s.slug].title, h: `/structure/${s.slug}`, kind: 'Map', e: <Icon name={BIG[s.slug].icon} size={18} /> }] : []),
        ...s.topics.map(t => ({ t: t.title, h: `/topic/${s.slug}/${t.id}`, kind: s.name, e: <SubjectIcon slug={s.slug} size={18} />, dim: !t.written })),
      ]),
    ];
    const ql = q.trim().toLowerCase();
    if (!ql) return all.filter(x => x.kind === 'Page' || x.kind === 'Timeline' || x.kind === 'Map').slice(0, 9);
    const words = ql.split(/\s+/);
    return all.map(x => {
      const t = (x.t + ' ' + x.kind).toLowerCase();
      if (!words.every(w => t.includes(w))) return null;
      return { ...x, score: (x.t.toLowerCase().startsWith(ql) ? 3 : 0) + (x.kind === 'Subject' ? 1 : 0) - (x.dim ? 2 : 0) };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 10);
  }, [q, nav]);
  const formRef = useRef(null);
  // close on any outside tap or Esc anywhere (QA: the list stayed on screen after the phone search box collapsed)
  useEffect(() => {
    if (!open) return;
    const down = e => { if (formRef.current && !formRef.current.contains(e.target)) setOpen(false); };
    const key = e => { if (e.key === 'Escape') { setOpen(false); ref.current?.blur(); } };
    document.addEventListener('pointerdown', down, true); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('keydown', key); };
  }, [open]);
  const go = h => { setOpen(false); setQ(''); ref.current?.blur(); router.push(h); };
  return (
    <form ref={formRef} className="searchbox qj" onSubmit={e => { e.preventDefault(); if (items[k] && q.trim() && open) go(items[k].h); else if (q.trim()) go('/search?q=' + encodeURIComponent(q.trim())); }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <label htmlFor="qj-input" className="sr-only">Jump to a topic or page</label>
      <input id="qj-input" ref={ref} type="search" aria-label="Jump to a topic or page" placeholder="Jump to…  ( / or Ctrl+K )" autoComplete="off" value={q}
        onFocus={() => setOpen(true)} onChange={e => { setQ(e.target.value); setK(0); if (document.activeElement === e.target) setOpen(true); }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setK(x => Math.min(items.length - 1, x + 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setK(x => Math.max(0, x - 1)); }
          if (e.key === 'Escape') { e.preventDefault(); setOpen(false); ref.current?.blur(); } // preventDefault: a search input clears itself on Esc, which re-opened the list
        }} aria-label="Jump to a topic or page" />
      {open && (
        <div className="qj-drop" role="listbox">
          {items.map((x, i) => (
            <button type="button" key={x.h} role="option" aria-selected={i === k} className={`${i === k ? 'on' : ''} ${x.dim ? 'dim' : ''}`} onMouseEnter={() => setK(i)} onClick={() => go(x.h)}>
              <span>{x.e || <Icon name="back" size={16} className="flip" />} {x.t}</span><small>{x.kind}</small>
            </button>
          ))}
          {q.trim() && <button type="button" className="qj-all" onClick={() => go('/search?q=' + encodeURIComponent(q.trim()))}><Icon name="search" /> Search inside all notes for “{q.trim()}”</button>}
        </div>
      )}
    </form>
  );
}
