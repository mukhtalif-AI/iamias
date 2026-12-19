'use client';
// The whole era as one picture: ages on top, parallel tracks below (who rules,
// the national movement, revolts, society), chapters as bars and events as
// dots. Pick an age to zoom in; tap a dot for the story and a link into the
// chapter; "Which came first?" drills the order of events.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { award } from '../lib/progress';
import { logMiss, hitIfNoted } from '../lib/weak';
import { fmtYear, fmtRange } from '../lib/years';
import { Icon } from './Icon';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function layoutLabels(evs, pos, minGap) {
  // greedy: up to 3 label rows; a label takes minGap% of width on its row.
  // Labels near the right end open to the left (flip) so they never run past the board.
  const rows = [-1e9, -1e9, -1e9];
  return evs.map(e => {
    const x = pos(e.year);
    const flip = x + minGap > 100;
    const from = flip ? x - minGap : x;
    const r = rows.findIndex(end => from >= end);
    if (r < 0) return { ...e, row: -1 };
    rows[r] = from + minGap;
    return { ...e, row: r, flip };
  });
}

function Quiz({ pool, near = 25, era }) {
  const pickPair = () => {
    const p = pool.filter(e => e.weight >= 2);
    if (p.length < 2) return null;
    for (let t = 0; t < 30; t++) {
      const a = p[Math.floor(Math.random() * p.length)], b = p[Math.floor(Math.random() * p.length)];
      if (a.year !== b.year && Math.abs(a.year - b.year) <= near) return Math.random() < .5 ? [a, b] : [b, a];
    }
    return null;
  };
  const [pair, setPair] = useState(null);
  const [ans, setAns] = useState(null);
  const [score, setScore] = useState({ ok: 0, n: 0 });
  useEffect(() => { setPair(pickPair()); setAns(null); }, [pool]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!pair) return null;
  const first = pair[0].year < pair[1].year ? pair[0] : pair[1];
  const pick = e => {
    if (ans) return; const ok = e === first; setAns(e);
    if (era) for (const ev of pair) {
      const ch = era.chapters.find(c => c.id === ev.chapter);
      const meta = { chapter: `${era.slug}/${ev.chapter}`, chapterTitle: ch?.title || era.name, subject: era.slug, subjectName: era.subjectName, href: `/topic/${era.slug}/${ev.chapter}?y=${ev.year}` };
      if (ok) hitIfNoted(meta.chapter, 'order', ev.label);
      else logMiss({ kind: 'order', concept: ev.label, label: `When: ${ev.label}`, ...meta, data: { ev: { label: ev.label, year: ev.year, yearText: fmtYear(ev.year), text: ev.text || '' }, others: pool.filter(x => x !== ev && Math.abs(x.year - ev.year) <= near * 3).slice(0, 14).map(x => ({ label: x.label, year: x.year, yearText: fmtYear(x.year) })) } }, { quiet: ev !== pair[1] });
    } setScore(s => ({ ok: s.ok + ok, n: s.n + 1 })); award(ok ? 3 : 1, ok ? 'Order ✓' : 'Order', 'chain'); };
  return (
    <section className="eq">
      <div className="eq-head"><h3><Icon name="bolt" /> Which came first?</h3><span className="muted small">{score.n ? `${score.ok}/${score.n} right` : 'Think of the age each belongs to'}</span></div>
      <div className="eq-opts">
        {pair.map(e => (
          <button key={e.id} className={ans ? (e === first ? 'good' : e === ans ? 'bad' : '') : ''} onClick={() => pick(e)}>
            <b>{e.label}</b>{ans && <span className="eq-year">{fmtYear(e.year)}</span>}
          </button>
        ))}
      </div>
      {ans && <div className="row wrap"><span>{ans === first ? 'Right.' : 'Not this time.'} {first.label} ({fmtYear(first.year)}) came {Math.abs(pair[0].year - pair[1].year)} years earlier.</span><span className="spacer" /><button className="primary sm" onClick={() => { setPair(pickPair()); setAns(null); }}>Next pair →</button></div>}
    </section>
  );
}

export default function EraExplorer({ era, focusYear }) {
  const full = [era.span[0], era.span[1]];
  const W = full[1] - full[0];
  const pad = Math.max(2, Math.round(W * 0.005));
  const startAge = focusYear ? era.ages.find(a => focusYear >= a.from && focusYear < a.to) : null;
  const [view, setView] = useState(startAge ? [startAge.from - pad, startAge.to + pad] : full);
  const [sel, setSel] = useState(() => (focusYear ? era.events.find(e => e.year === focusYear && e.weight >= 2) : null) || null);
  const [age, setAge] = useState(startAge?.id || null);
  const [a, b] = view;
  const pos = y => ((y - a) / (b - a)) * 100;
  const zoomed = b - a <= Math.max(60, W / 4);
  const visible = era.events.filter(e => e.year >= a && e.year <= b);
  const shown = visible.filter(e => e.weight >= (zoomed ? 2 : 3));
  const chaptersBy = useMemo(() => Object.fromEntries(era.chapters.map(c => [c.id, c])), [era]);
  const ticks = useMemo(() => {
    const span = b - a, step = [5, 10, 20, 50, 100, 200, 250, 500, 1000].find(st => span / st <= 9) || 1000;
    const out = [];
    for (let y = Math.ceil(a / step) * step; y <= b; y += step) out.push(y);
    return out;
  }, [a, b]);
  const zoomTo = ag => { setAge(ag?.id || null); setView(ag ? [ag.from - pad, ag.to + pad] : full); setSel(null); };
  const shift = d => { const w = b - a; const na = clamp(a + d * w * 0.5, full[0] - 10, full[1] - w + 10); setView([na, na + w]); };
  const meanwhile = sel ? era.events.filter(e => e.track !== sel.track && Math.abs(e.year - sel.year) <= Math.max(3, W / 150) && e.weight >= 2).slice(0, 4) : [];

  return (
    <div className="ex">
      <ol className="ex-ages">
        {era.ages.map((ag, i) => (
          <li key={ag.id}>
            <button className={age === ag.id ? 'on' : ''} onClick={() => zoomTo(age === ag.id ? null : ag)}>
              <span className="ex-n">{i + 1}</span>
              <span><b>{ag.name}</b><small>{fmtRange(ag.from, ag.to)}</small></span>
            </button>
          </li>
        ))}
      </ol>
      {age && <p className="ex-ageline">{era.ages.find(x => x.id === age)?.line}</p>}

      {/* phones: a plain list, grouped by age, with full labels (the scaled board squeezes 400 years into 360px) */}
      <div className="ex-list">
        {era.ages.filter(ag => !age || ag.id === age).map(ag => {
          const evs = era.events.filter(e => e.year >= ag.from && e.year < ag.to && e.weight >= 2);
          if (!evs.length) return null;
          return (
            <section key={ag.id} className="exl-age">
              <h3>{ag.name} <span className="muted">{fmtRange(ag.from, ag.to)}</span></h3>
              <ol>
                {evs.map(e => (
                  <li key={e.id} className={sel === e ? 'on' : ''}>
                    <button type="button" className="exl-row" aria-expanded={sel === e} onClick={() => setSel(sel === e ? null : e)}>
                      <b>{fmtYear(e.year)}</b><span>{e.label}</span>
                    </button>
                    {sel === e && <div className="exl-more">
                      {e.text && <p>{e.text}</p>}
                      {chaptersBy[e.chapter] && <Link href={`/topic/${era.slug}/${e.chapter}`}>Read it in “{chaptersBy[e.chapter].title}”</Link>}
                    </div>}
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>

      <div className="ex-board">
        <div className="ex-tools">
          <button className="sm" onClick={() => shift(-1)} aria-label="Earlier">← Earlier</button>
          <span className="ex-range">{fmtRange(Math.round(a), Math.round(b))}</span>
          <button className="sm" onClick={() => shift(1)} aria-label="Later">Later →</button>
          <span className="spacer" />
          {(a !== full[0] || b !== full[1]) && <button className="sm" onClick={() => zoomTo(null)}>Whole era</button>}
        </div>
        <div className="ex-axis">
          {era.ages.map((ag, i) => (pos(ag.to) > 0 && pos(ag.from) < 100) && (
            <button key={ag.id} className={`ex-band ${i % 2 ? 'alt' : ''} ${age === ag.id ? 'on' : ''}`} style={{ left: `${clamp(pos(ag.from), 0, 100)}%`, width: `${clamp(pos(ag.to), 0, 100) - clamp(pos(ag.from), 0, 100)}%` }} onClick={() => zoomTo(ag)} title={ag.name}>
              <span>{ag.name}</span>
            </button>
          ))}
          {ticks.map(t => <span key={t} className="ex-tick" style={{ left: `${pos(t)}%` }}>{t < 0 ? `${-t} BCE` : t}</span>)}
        </div>
        {era.tracks.map(tr => {
          const chs = era.chapters.filter(c => c.track === tr.id && c.from != null && c.to >= a && c.from <= b);
          const minGapOf = zoomed ? 17 : 21;
          const evs = layoutLabels(shown.filter(e => e.track === tr.id), pos, minGapOf);
          const barRow = [], rowsEnd = [-1e9, -1e9, -1e9];
          for (const c of chs) { let r = rowsEnd.findIndex(end => c.from >= end); if (r < 0) r = 2; rowsEnd[r] = c.to; barRow.push(r); }
          return (
            <div key={tr.id} className="ex-lane">
              <p className="ex-lanename">{tr.name}</p>
              <div className="ex-lanebody">
                {ticks.map(t => <span key={t} className="ex-grid" style={{ left: `${pos(t)}%` }} />)}
                <div className="ex-labels">
                  {evs.map(e => e.row >= 0 && (
                    <button key={'l' + e.id} className={`ex-label r${e.row} ${e.flip ? 'flip' : ''} ${sel?.id === e.id ? 'on' : ''}`} style={e.flip ? { right: `${100 - pos(e.year)}%`, maxWidth: `${minGapOf}%` } : { left: `${pos(e.year)}%`, maxWidth: `${minGapOf}%` }} onClick={() => setSel(e)}>
                      <b>{fmtYear(e.year)}</b> {e.label.length > 22 ? e.label.slice(0, 21) + '…' : e.label}
                    </button>
                  ))}
                </div>
                <div className="ex-dots">
                  {evs.map(e => <button key={e.id} className={`ex-dot ${sel?.id === e.id ? 'on' : ''} w${e.weight}`} style={{ left: `${pos(e.year)}%` }} onClick={() => setSel(e)} title={`${fmtYear(e.year)} · ${e.label}`} aria-label={`${fmtYear(e.year)}: ${e.label}`} />)}
                </div>
                <div className="ex-bars">
                  {chs.map((c, ci) => (
                    <Link key={c.id} href={c.href} className={`ex-bar b${barRow[ci]}`} style={{ left: `${clamp(pos(c.from), 0, 100)}%`, width: `${Math.max(.8, clamp(pos(c.to), 0, 100) - clamp(pos(c.from), 0, 100))}%` }} title={`${c.title} (${fmtRange(c.from, c.to)})`}>
                      <span>{c.title}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="ex-under">
        <section className={`ex-card ${sel ? '' : 'empty'}`}>
          {sel ? <>
            <p className="lessonkicker">{chaptersBy[sel.chapter]?.title}</p>
            <h2><span className="ex-cardyear">{fmtYear(sel.year)}</span> {sel.label}</h2>
            <p className="ex-text">{sel.text}</p>
            <div className="row wrap">
              <Link className="btn primary" href={`/topic/${era.slug}/${sel.chapter}?y=${sel.year}`}>Read it in the chapter →</Link>
              <Link className="btn" href={`/topic/${era.slug}/${sel.chapter}`}><Icon name="learn" /> Read the chapter</Link>
            </div>
            {meanwhile.length > 0 && <>
              <h3 className="ex-mh">Meanwhile, in other tracks</h3>
              <ul className="ex-mw">{meanwhile.map(e => <li key={e.id}><button className="linkbtn" onClick={() => setSel(e)}><b>{fmtYear(e.year)}</b> {e.label}</button> <span className="muted small">· {era.tracks.find(t => t.id === e.track)?.name}</span></li>)}</ul>
            </>}
          </> : <p className="muted">Tap any dot or label on the timeline. You&apos;ll see what happened, what else was going on at the same time, and a link to the exact place in the chapter.</p>}
        </section>
        <Quiz pool={visible} era={era} />
      </div>
    </div>
  );
}
