'use client';
// Syllabus lines per paper: note coverage (from the audit) + your own progress.
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useProgress } from '../lib/progress';
import { IS_PUBLIC } from '../lib/siteMode';

const ST = { covered: ['Covered', 'ok'], thin: ['Thin', 'thin'], missing: ['Missing', 'miss'], 'in-progress': ['Being written', 'wip'], skipped: ['Skipped', 'skip'] };
const YIELD = { high: '▲ high yield', medium: 'medium yield', low: 'low yield' };

export default function SyllabusTracker({ data }) {
  const [prog] = useProgress();
  const [paper, setPaper] = useState(data.papers[0]?.id);
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState(null);
  const mine = it => {
    if (!it.topics.length) return null;
    const p = prog || {};
    const studied = it.topics.filter(t => p[t.key]?.state && p[t.key].state !== 'todo').length;
    const passed = it.topics.filter(t => p[t.key]?.passed).length;
    return { studied, passed, n: it.topics.length, pct: Math.round((studied / it.topics.length) * 100) };
  };
  const stats = useMemo(() => data.papers.map(p => {
    const c = p.items.filter(i => i.status === 'covered').length;
    const withNotes = p.items.filter(i => i.topics.length);
    const t = withNotes.reduce((a, i) => { const m = mine(i); return { s: a.s + (m?.studied || 0), n: a.n + (m?.n || 0) }; }, { s: 0, n: 0 });
    return { id: p.id, covered: c, total: p.items.length, mine: t.n ? Math.round((t.s / t.n) * 100) : 0 };
  }), [data, prog]); // eslint-disable-line react-hooks/exhaustive-deps
  const P = data.papers.find(p => p.id === paper) || data.papers[0];
  const items = P.items.filter(i => filter === 'all' || (filter === 'todo' ? (mine(i)?.pct ?? 0) < 100 && i.topics.length : i.status === filter));
  return (
    <div className="sy">
      <div className="sy-papers">
        {data.papers.map((p, k) => { const s = stats[k]; return (
          <button key={p.id} className={`sy-paper ${p.id === P.id ? 'on' : ''}`} onClick={() => { setPaper(p.id); setOpen(null); }}>
            <b>{p.name}</b>
            <span className="sy-bars" aria-hidden><i className="notes" style={{ width: `${s.mine}%` }} /></span>
            <small>You have studied {s.mine}%</small>
          </button>
        ); })}
      </div>
      <div className="sy-main">
        <div className="sy-head">
          <h2>{P.name} <span className="sr-only">. </span><small className="muted">{P.marks}</small></h2>
          <div className="seg sm">{(IS_PUBLIC ? [['all', 'All'], ['todo', 'Left for me']] : [['all', 'All'], ['todo', 'Left for me'], ['thin', 'Thin notes'], ['in-progress', 'Being written'], ['missing', 'Missing']]).map(([v, l]) => <button key={v} className={filter === v ? 'on' : ''} onClick={() => setFilter(v)}>{l}</button>)}</div>
        </div>
        <ul className="sy-list">
          {items.map(it => { const m = mine(it); const [lab, cls] = ST[it.status] || [it.status, '']; return (
            <li key={it.id} className={`sy-item ${open === it.id ? 'open' : ''}`}>
              <button className="sy-row" onClick={() => setOpen(open === it.id ? null : it.id)} aria-expanded={open === it.id}>
                {!IS_PUBLIC && <span className={`sy-st ${cls}`}>{lab}</span>}
                <span className="sy-text">{it.text}{it.yield && <small className={`sy-y ${it.yield}`}> · {YIELD[it.yield] || it.yield}</small>}</span>
                <span className="sy-me">{m ? <><span className="sy-ring" style={{ '--p': m.pct }} /> {m.studied}/{m.n}</> : <span className="muted small">no notes yet</span>}</span>
              </button>
              {open === it.id && <div className="sy-detail">
                {it.pyq_evidence && <p className="small"><b>Asked:</b> {it.pyq_evidence}</p>}
                {it.gap && !IS_PUBLIC && <p className="small"><b>Gap in the notes:</b> {it.gap}</p>}
                {it.in_progress_by && !IS_PUBLIC && it.status === 'in-progress' && <p className="small muted">Being written now: {it.in_progress_by}</p>}
                {it.links.length > 0 && <div className="row wrap">{it.links.map(l => <Link key={l.href} className="btn sm" href={l.href}>{l.kind === 'subject' ? '' : ''}{l.title}</Link>)}</div>}
                {it.topics.length > 0 && <ul className="sy-topics">{it.topics.map(t => { const s = prog?.[t.key]; return <li key={t.key}><span className={`sdot ${s?.state && s.state !== 'todo' ? 'done' : ''}`} /><Link href={t.href}>{t.title}</Link>{s?.passed ? <small className="muted"> · check passed</small> : null}</li>; })}</ul>}
              </div>}
            </li>
          ); })}
          {!items.length && <li className="muted">Nothing here.</li>}
        </ul>
        <p className="muted small">Official UPSC syllabus, checked {data.generated}.</p>
      </div>
    </div>
  );
}
