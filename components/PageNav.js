'use client';
import { SITE_SHORT } from '../lib/siteMode';
// Getting around on every page:
//  - BackButton: a "←" in the (sticky) header on every page except Home. Goes back in history,
//    or up to the parent page when you arrived from outside.
//  - Crumbs: "Home › Polity › Parliament" at the top of the page, each step a link.
//  - Contents: a right-edge "Contents" tab (a header button on phones) listing the page's
//    sections; it marks where you are and jumps there.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { SubjectIcon, Icon } from './Icon';

const nice = s => decodeURIComponent(String(s || '')).replace(/^\d+-/, '').replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
const SECTION = { learn: ['Today', '/'], 'upsc-preparation': ['UPSC preparation', '/upsc-preparation'], progress: ['Progress', '/progress'], explore: ['Explore', '/explore'], subjects: ['Subjects', '/subjects'], practice: ['Practice', '/practice'], pyq: ['PYQs', '/pyq'], library: ['Library', '/library'], doc: ['Library', '/library'], atlas: ['Atlas', '/atlas'], map: ['Connections', '/map'], notes: ['My notes', '/notes'], doubts: ['My doubts', '/doubts'], weak: ['Weak spots', '/weak'], syllabus: ['Syllabus', '/syllabus'], settings: ['Settings', '/settings'], checker: ['Note checker', '/checker'], placement: ['Find your level', '/placement'], search: ['Search', '/search'], revise: ['Revise', '/revise'] };

function trail(path, subjects) {
  const seg = path.split('/').filter(Boolean);
  if (!seg.length) return [];
  const subj = s => [subjects[s] || nice(s), `/subject/${s}`];
  const out = [['Home', '/']];
  const [a, b] = seg;
  if (['topic', 'learn', 'era', 'structure'].includes(a) && b) {
    out.push(subj(b));
    if (a === 'era') out.push(['Timeline', path]);
    else if (a === 'structure') out.push(['Big picture', path]);
    else if (seg[2]) out.push([null, path]); // the page's own title, read from its heading
  } else if (a === 'subject' && b) out.push([subjects[b] || nice(b), path]);
  else if (SECTION[a]) {
    out.push(SECTION[a]);
    if (seg.length > 1) out.push([null, path]);
  } else out.push([null, path]);
  return out;
}

function parentOf(path) {
  const t = trail(path, {});
  return t.length > 1 ? t[t.length - 2][1] : '/';
}

export function BackButton() {
  const path = usePathname() || '/';
  const router = useRouter();
  if (path === '/') return null;
  const back = () => {
    // came from inside the site: real back; otherwise go up a level
    const inside = typeof document !== 'undefined' && document.referrer && new URL(document.referrer).origin === location.origin;
    if (inside && window.history.length > 1) router.back(); else router.push(parentOf(path));
  };
  return <button className="backbtn" onClick={back} aria-label="Go back" title="Back (Alt+←)"><span aria-hidden>←</span><span className="bb-t">Back</span></button>;
}

export function Crumbs({ subjects = {} }) {
  const path = usePathname() || '/';
  const [title, setTitle] = useState('');
  useEffect(() => {
    const read = () => { const t = document.querySelector('main h1')?.textContent?.trim() || document.title.split('·')[0].trim(); setTitle(t.startsWith(SITE_SHORT) ? '' : t); };
    read(); const t = setTimeout(read, 600);
    return () => clearTimeout(t);
  }, [path]);
  const t = trail(path, subjects);
  if (t.length < 2) return null;
  return (
    <nav className="pcrumbs" aria-label="You are here">
      {t.map(([name, href], i) => {
        const label = name || title || nice(path.split('/').pop());
        const last = i === t.length - 1;
        return <span key={i}>{i > 0 && <i aria-hidden>›</i>}{last ? <b aria-current="page">{label}</b> : <Link href={href}>{label}</Link>}</span>;
      })}
    </nav>
  );
}

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);

function useHeadings(path) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let timer = 0;
    const scan = () => {
      const main = document.getElementById('content'); if (!main) return;
      const list = [];
      const used = new Set();
      for (const h of main.querySelectorAll('h2, article.scene[id] h3')) {
        if (h.closest('.board, .np, dialog, [data-toc-skip], .crumbs') || h.offsetParent === null) continue;
        const text = h.textContent.replace(/\s+/g, ' ').trim().replace(/^[^\p{L}\p{N}"“(]+/u, '').replace(/\s*\.\s*$/, '');
        if (!text || text.length > 90) continue;
        const scene = h.closest('article.scene[id]');
        let id = scene && h.tagName === 'H3' ? scene.id : (h.closest('section[id]')?.querySelector('h2') === h ? h.closest('section[id]').id : h.id);
        if (!id) { id = 'h-' + slug(text); while (used.has(id) || (document.getElementById(id) && document.getElementById(id) !== h)) id += '-'; h.id = id; }
        if (used.has(id)) continue; used.add(id);
        list.push({ id, text, sub: h.tagName === 'H3' });
      }
      setItems(prev => (JSON.stringify(prev) === JSON.stringify(list) ? prev : list));
    };
    scan();
    const mo = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(scan, 300); });
    const main = document.getElementById('content');
    if (main) mo.observe(main, { childList: true, subtree: true });
    return () => { mo.disconnect(); clearTimeout(timer); };
  }, [path]);
  return items;
}

// a heading inside a folded section (<details>) cannot be scrolled to until its fold is open
function openAround(el) { for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; }

export function Contents({ nav = [] }) {
  const path = usePathname() || '/';
  const flat = useHeadings(path);
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState('');
  const [shut, setShut] = useState({}); // sections folded by hand
  // any in-page link on the site (#id) opens the fold its target sits in, then scrolls there
  useEffect(() => {
    const toHash = () => { const id = decodeURIComponent(location.hash.slice(1)); const el = id && document.getElementById(id); if (el && el.closest('details:not([open])')) { openAround(el); el.scrollIntoView({ block: 'start' }); } };
    const click = e => { const a = e.target.closest?.('a[href^="#"]'); if (!a || a.closest('.toc-panel')) return; const el = document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))); if (el && el.closest('details:not([open])')) { e.preventDefault(); openAround(el); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); history.replaceState(null, '', a.getAttribute('href')); } };
    toHash(); window.addEventListener('hashchange', toHash); document.addEventListener('click', click);
    return () => { window.removeEventListener('hashchange', toHash); document.removeEventListener('click', click); };
  }, [path]);
  const panel = useRef(null);
  // the page as a book outline: sections, with scenes (sub-sections) under them
  const tree = [];
  for (const it of flat) { if (it.sub && tree.length) tree[tree.length - 1].kids.push(it); else tree.push({ ...it, kids: [] }); }
  // on a chapter, the subject's chapters form the top level, this one opened
  const seg = path.split('/').filter(Boolean);
  const subject = ['topic', 'learn'].includes(seg[0]) ? nav.find(s => s.slug === seg[1]) : null;
  const chapters = subject ? subject.topics.filter(t => t.written) : [];
  const curCh = subject ? seg[2] : null;
  const wide = () => window.matchMedia('(min-width: 981px)').matches;
  useEffect(() => { if (wide() && localStorage.getItem('upsc.toc.open') === '1') setOpen(true); }, []);
  useEffect(() => { if (!wide()) setOpen(false); setShut({}); }, [path]);
  const enough = flat.length >= 3 || chapters.length > 1;
  useEffect(() => {
    const docked = open && enough && wide();
    document.body.classList.toggle('toc-docked', docked);
    if (wide()) localStorage.setItem('upsc.toc.open', open ? '1' : '0');
    return () => document.body.classList.remove('toc-docked');
  }, [open, enough]);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      let c = '';
      for (const it of flat) { const el = document.getElementById(it.id); if (el && el.getBoundingClientRect().top < 160) c = it.id; }
      setCur(c);
      if (c) document.querySelector(`.toc-panel [data-id="${c}"]`)?.scrollIntoView({ block: 'nearest' });
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    read(); window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); if (raf) cancelAnimationFrame(raf); };
  }, [flat]);
  useEffect(() => {
    if (!open) return;
    const k = e => { if (e.key === 'Escape') setOpen(false); };
    const click = e => { if (wide()) return; if (panel.current && !panel.current.contains(e.target) && !e.target.closest('.toc-tab, .mt-toc, .toc-panel')) setOpen(false); };
    window.addEventListener('keydown', k); window.addEventListener('mousedown', click);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('mousedown', click); };
  }, [open]);
  useEffect(() => { // the phone bottom bar shows a Contents tab only on pages that have contents
    if (!enough) return;
    document.documentElement.dataset.toc = '1';
    const openIt = () => setOpen(o => !o);
    window.addEventListener('upsc-open-contents', openIt);
    return () => { delete document.documentElement.dataset.toc; window.removeEventListener('upsc-open-contents', openIt); };
  }, [enough]);
  if (!enough) return null;
  const go = id => { const el = document.getElementById(id); if (el) { openAround(el); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); history.replaceState(null, '', '#' + id); } if (!wide()) setOpen(false); };
  const curSec = tree.find(s => s.id === cur || s.kids.some(k => k.id === cur))?.id;
  const sections = (
    <ol className="toc-secs">
      {tree.map((sec, i) => {
        const folded = sec.kids.length > 0 && (shut[sec.id] ?? (sec.id !== curSec));
        return (
          <li key={sec.id} className={`${sec.id === curSec ? 'in' : ''}`}>
            <div className={`toc-row${sec.id === cur ? ' on' : ''}`} data-id={sec.id}>
              {sec.kids.length > 0
                ? <button className={`toc-fold${folded ? '' : ' open'}`} aria-label={folded ? 'Show parts' : 'Hide parts'} aria-expanded={!folded} onClick={() => setShut(s => ({ ...s, [sec.id]: !folded }))}>▸</button>
                : <span className="toc-fold none" />}
              <a href={'#' + sec.id} onClick={e => { e.preventDefault(); go(sec.id); }}><span className="toc-n">{i + 1}</span>{sec.text}</a>
            </div>
            {sec.kids.length > 0 && !folded && (
              <ol className="toc-kids">
                {sec.kids.map((k, j) => (
                  <li key={k.id} className={`toc-row${k.id === cur ? ' on' : ''}`} data-id={k.id}>
                    <a href={'#' + k.id} onClick={e => { e.preventDefault(); go(k.id); }}><span className="toc-n">{i + 1}.{j + 1}</span>{k.text}</a>
                  </li>
                ))}
              </ol>
            )}
          </li>
        );
      })}
    </ol>
  );
  return (
    <>
      <button className={`toc-tab${open ? ' hide' : ''}`} onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls="toc-panel"><i aria-hidden><Icon name={open ? 'close' : 'contents'} /></i>{open ? 'Close' : 'Contents'}</button>
      <nav className={`toc-panel${open ? ' open' : ''}`} id="toc-panel" ref={panel} aria-label="Contents" aria-hidden={!open} inert={!open ? '' : undefined}>
        <div className="toc-head"><b>{subject ? <><SubjectIcon slug={subject.slug} size={22} className="inl" />{subject.name}</> : 'On this page'}</b><button onClick={() => setOpen(false)} aria-label="Close contents">✕</button></div>
        {subject ? (
          <ol className="toc-chs">
            {chapters.map((t, i) => t.id === curCh ? (
              <li key={t.id} className="cur">
                <div className="toc-ch on"><span className="toc-n">Ch {i + 1}</span><b>{t.title}</b></div>
                {tree.length > 0 && sections}
              </li>
            ) : (
              <li key={t.id}><Link className="toc-ch" href={`/${seg[0]}/${subject.slug}/${t.id}`}><span className="toc-n">Ch {i + 1}</span>{t.title}</Link></li>
            ))}
          </ol>
        ) : sections}
        <div className="toc-foot"><button onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); if (!wide()) setOpen(false); }}>↑ Top of page</button></div>
      </nav>
    </>
  );
}
