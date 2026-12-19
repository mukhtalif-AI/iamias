'use client';
import { BIG } from '../lib/bigPicture';
// "Subjects" menu in the header: every subject with its topics, timeline and map.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
const GROUP = { prelims: 'Prelims · GS Paper 1', csat: 'Prelims · CSAT', mains: 'Mains papers' };
const ORDER = { prelims: 0, csat: 1, mains: 2 };
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useProgress } from '../lib/progress';
import { SubjectIcon, Icon } from './Icon';

export default function SubjectsMenu({ nav: navIn }) {
  const nav = useMemo(() => [...navIn].sort((a, b) => (ORDER[a.group] ?? 0) - (ORDER[b.group] ?? 0)), [navIn]);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState('subjects'); // phones: pick a subject, then its chapters
  const [sub, setSub] = useState(nav[0]?.slug);
  const [prog] = useProgress();
  const path = usePathname();
  const box = useRef(null);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    const m = path?.match(/^\/(?:subject|topic|learn|era|structure)\/([^/]+)/);
    if (m && nav.some(s => s.slug === m[1])) setSub(m[1]);
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // floating buttons hide while a menu is open (they were drawn over it on phones)
    document.documentElement.dataset.smenu = open ? 'open' : '';
    if (open) setStep('subjects');
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const off = e => { if (!box.current?.contains(e.target)) setOpen(false); };
    const esc = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  const s = nav.find(x => x.slug === sub) || nav[0];
  return (
    <div className="smenu" ref={box}>
      <button className={`smenu-btn ${open ? 'on' : ''}`} onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label="Subjects"><Icon name="library" /> <span className="smb-t">Subjects</span> ▾</button>
      {open && s && (
        <div className={`smenu-panel step-${step}`}>
          <ul className="smenu-subjects">
            {nav.map((x, i) => (
              <Fragment key={x.slug}>
              {(i === 0 || nav[i - 1].group !== x.group) && <li className="smenu-group" aria-hidden>{GROUP[x.group] || ''}</li>}
              <li><button className={x.slug === s.slug ? 'on' : ''} onMouseEnter={() => setSub(x.slug)} onFocus={() => setSub(x.slug)} onClick={() => { setSub(x.slug); setStep('topics'); }} style={{ '--sc': x.color }}>
                <span><SubjectIcon slug={x.slug} size={24} className="inl" />{x.name}</span><small>{x.topics.filter(t => prog?.[`${x.slug}/${t.id}`]?.state && prog[`${x.slug}/${t.id}`].state !== 'todo').length}/{x.topics.length}</small>
              </button></li>
              </Fragment>
            ))}
          </ul>
          <div className="smenu-topics" style={{ '--sc': s.color }}>
            <button type="button" className="smenu-back" onClick={() => setStep('subjects')}>‹ All subjects</button>
            <div className="smenu-head">
              <Link href={`/subject/${s.slug}`} className="smenu-title"><SubjectIcon slug={s.slug} size={26} className="inl" />{s.name} →</Link>
              <span className="row wrap">
                {s.era && <Link className="btn sm" href={`/era/${s.slug}`}><Icon name="timeline" /> Timeline</Link>}
                {BIG[s.slug] && <Link className="btn sm" href={`/structure/${s.slug}`}><Icon name={BIG[s.slug].icon} size={16} /> {BIG[s.slug].label}</Link>}
              </span>
            </div>
            <ol>
              {s.topics.map(t => {
                const st = prog?.[`${s.slug}/${t.id}`]?.state;
                return (
                  <li key={t.id} className={t.written ? '' : 'dim'}>
                    <Link href={`/topic/${s.slug}/${t.id}`}><span className={`sdot ${st && st !== 'todo' ? 'done' : ''}`} />{t.title}</Link>
                    {t.written && <Link className="smenu-learn" href={`/learn/${s.slug}/${t.id}`} title="Teach me" aria-label="Teach me"><Icon name="learn" /></Link>}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
