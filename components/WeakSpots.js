'use client';
// "My weak spots": what you got wrong, grouped by subject and chapter, and a
// revision round that asks each one again in a new form.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useWeak, openItems, dueItems, makeQuestion, logHit, logMiss, removeWeak, dueLabel, CLEAR_AFTER } from '../lib/weak';
import { award } from '../lib/progress';
import { subjectStyle } from '../lib/subjectStyle';
import { MapQuiz } from './GeoMap';
import { confetti } from './Celebrate';
import { SubjectIcon, Icon } from './Icon';

const KIND = { mcq: 'Fill the blank', pair: 'Match', order: 'Timeline', place: 'Map', lever: 'Economy lever', points: 'Explain it', self: 'Recall' };
const SUBJ_FALLBACK = s => (s || 'general').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());

function Dots({ n }) {
  return <span className="wk-dots" title={`${n} of ${CLEAR_AFTER} right in a row`}>{Array.from({ length: CLEAR_AFTER }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
}

function Question({ item, map, onNext }) {
  const q = useMemo(() => makeQuestion(item), [item.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [picked, setPicked] = useState(null);
  const [shown, setShown] = useState(false);
  const [res, setRes] = useState(null); // 'right' | 'wrong'
  const settle = ok => {
    if (res) return;
    setRes(ok ? 'right' : 'wrong');
    if (ok) { const it = logHit(item.id); award(it?.cleared ? 8 : 4, it?.cleared ? 'Weak spot cleared' : 'Weak spot ✓', 'cloze'); if (it?.cleared) confetti(); }
    else { const { id, misses, streak, created, hits, due, last, cleared, ...rest } = item; logMiss(rest, { quiet: true }); award(1, 'Weak spot', 'cloze'); }
  };
  const parts = q.blank ? String(q.prompt).split('_____') : null;
  const after = res === 'right' ? Math.min(CLEAR_AFTER, (item.streak || 0) + 1) : 0;
  return (
    <div className={`wk-q ${res || ''}`}>
      <p className="small muted">{item.subjectName || SUBJ_FALLBACK(item.subject)} · <Link href={item.href || '#'}>{item.chapterTitle || item.chapter}</Link> · {KIND[item.kind] || 'Question'}{q.flipped ? ' · asked the other way round' : ''}</p>
      {parts ? <p className="clozetext">{parts[0]}<span className={`blank ${res ? (res === 'right' ? 'right' : 'wrongb') : ''}`}>{res ? q.answer : '?'}</span>{parts.slice(1).join('_____')}</p>
        : <p className="wk-prompt">{q.prompt}</p>}
      {q.statements && <ol className="qstatements" type={q.numbering === 'roman' ? 'I' : '1'}>{q.statements.map((s, i) => <li key={i}>{s}</li>)}</ol>}
      {(q.tail || q.statements) && <p className="wk-prompt qask">{q.tail || 'Which of the statements given above is/are correct?'}</p>}
      {q.options && (
        <div className="opts">
          {q.options.map(o => <button key={o} onClick={() => { if (res) return; setPicked(o); settle(o === q.answer); }}
            className={res ? (o === q.answer ? 'right' : o === picked ? 'wrongb' : 'dim') : ''}>{o}</button>)}
        </div>
      )}
      {q.map && map && <div className="wk-map"><MapQuiz map={map} places={[q.place]} single onResult={ok => settle(ok)} /></div>}
      {q.map && !map && !res && <div className="row"><button onClick={() => setShown(true)}>Show where</button></div>}
      {q.self && !shown && !res && (
        <div className="wk-self">
          <textarea className="answerbox" rows={3} placeholder="Say it or type it from memory first…" />
          <button className="primary sm" onClick={() => setShown(true)}>Show the answer</button>
        </div>
      )}
      {(q.self || (q.map && !map)) && shown && !res && (
        <div className="wk-reveal">
          <p>{q.reveal || 'Open the chapter and check.'}</p>
          <div className="row wrap"><button className="primary sm" onClick={() => settle(true)}>I had it</button><button className="sm" onClick={() => settle(false)}>I missed it</button></div>
        </div>
      )}
      {res && (
        <div className="wk-fb">
          <p>{res === 'right'
            ? (after >= CLEAR_AFTER ? <><Icon name="star" /> <b>Cleared.</b> Three right in a row, this one is off your list.</> : <>✓ Right. <Dots n={after} /> {CLEAR_AFTER - after} more right answer{CLEAR_AFTER - after === 1 ? '' : 's'} on another day clears it.</>)
            : <>Not yet. {q.answer ? <>It’s <b>{q.answer}</b>. </> : null}It will come back in a few hours, asked differently.</>}</p>
          {q.reveal && !q.self && <p className="small muted">{q.reveal}</p>}
          <div className="row wrap">
            <Link className="small" href={item.href || '#'}>Read that part again →</Link>
            <span className="spacer" />
            <button className="primary sm" onClick={onNext}>Next →</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Session({ items, map, onEnd }) {
  const [i, setI] = useState(0);
  const [deck] = useState(() => items.slice(0, 10));
  if (i >= deck.length) {
    return (
      <div className="panel center quizend">
        <h2>Round done</h2>
        <p>Missed ones come back in a few hours; right ones come back in 1, then 3 days, until they clear.</p>
        <button className="primary" onClick={onEnd}>Back to my list</button>
      </div>
    );
  }
  return (
    <div className="panel wk-session">
      <div className="row"><div className="qbar"><i style={{ width: `${(i / deck.length) * 100}%` }} /></div><span className="small muted">{i + 1}/{deck.length}</span><button className="linkbtn small" onClick={onEnd}>Stop</button></div>
      <Question key={deck[i].id + i} item={deck[i]} map={map} onNext={() => setI(i + 1)} />
    </div>
  );
}

export default function WeakSpots({ map }) {
  const all = useWeak();
  const [run, setRun] = useState(null);
  const [subj, setSubj] = useState('all');
  const [showCleared, setShowCleared] = useState(false);
  useEffect(() => { if (all && !run && /[?&]go=1/.test(location.search)) { const d = dueItems(all); if (d.length) setRun(d); } }, [all]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!all) return <p className="muted">Loading…</p>;
  const open = openItems(all);
  const due = dueItems(all);
  const cleared = Object.values(all).filter(x => x.cleared).sort((a, b) => (b.clearedAt || 0) - (a.clearedAt || 0));
  if (run) return <Session items={run} map={map} onEnd={() => { setRun(null); history.replaceState(null, '', '/weak'); }} />;

  const subjects = [...new Set(open.map(x => x.subject || 'general'))];
  const shown = open.filter(x => subj === 'all' || (x.subject || 'general') === subj);
  const bySubj = {};
  for (const it of shown) {
    const s = it.subject || 'general';
    const ch = it.chapter || 'general';
    ((bySubj[s] ||= {})[ch] ||= []).push(it);
  }
  const chapterCount = new Set(open.map(x => x.chapter)).size;

  if (!open.length && !cleared.length) {
    return (
      <div className="panel center">
        <h2>Nothing here yet</h2>
        <p className="muted">Anything you get wrong lands here.</p>
        <Link className="btn primary" href="/learn">Go to today’s plan</Link>
      </div>
    );
  }
  return (
    <div className="wk">
      <section className="wk-hero">
        <div className="wk-stats">
          <div><b>{open.length}</b><span>to fix</span></div>
          <div><b>{chapterCount}</b><span>chapter{chapterCount === 1 ? '' : 's'}</span></div>
          <div className={due.length ? 'hot' : ''}><b>{due.length}</b><span>due now</span></div>
          <div><b>{cleared.length}</b><span>cleared</span></div>
        </div>
        <div className="wk-go">
          {due.length ? <button className="primary big" onClick={() => setRun(due)}>Revise {Math.min(10, due.length)} due now →</button>
            : open.length ? <><p className="muted small">Nothing due right now. Missed ones come back a few hours later.</p><button onClick={() => setRun([...open].sort(() => Math.random() - .5))}>Practise them anyway</button></> : null}
        </div>
      </section>

      {subjects.length > 1 && (
        <div className="seg wrap">
          <button className={subj === 'all' ? 'on' : ''} onClick={() => setSubj('all')}>All</button>
          {subjects.map(s => { const st = subjectStyle(s); return <button key={s} className={subj === s ? 'on' : ''} onClick={() => setSubj(s)}><SubjectIcon slug={st.slug} size={18} className="inl" />{open.find(x => (x.subject || 'general') === s)?.subjectName || SUBJ_FALLBACK(s)}</button>; })}
        </div>
      )}

      {Object.entries(bySubj).map(([s, chs]) => {
        const st = subjectStyle(s);
        const name = Object.values(chs)[0][0].subjectName || SUBJ_FALLBACK(s);
        return (
          <section key={s} className="wk-subj" style={{ '--sc': st.color }}>
            <h2><SubjectIcon slug={st.slug} size={42} /> {name}</h2>
            {Object.entries(chs).sort((a, b) => b[1].length - a[1].length).map(([ch, items]) => (
              <div key={ch} className="wk-ch">
                <div className="wk-chhead">
                  <Link href={items[0].href || '#'}><b>{items[0].chapterTitle || ch}</b></Link>
                  <span className="muted small">{items.length} concept{items.length === 1 ? '' : 's'} · missed {items.reduce((a, x) => a + x.misses, 0)}×</span>
                  <span className="spacer" />
                  <button className="sm" onClick={() => setRun(items)}>Revise this chapter</button>
                </div>
                <ul className="wk-list">
                  {items.sort((a, b) => b.misses - a.misses).map(it => (
                    <li key={it.id}>
                      <span className="wk-kind">{KIND[it.kind] || it.kind}</span>
                      <span className="wk-label">{it.label}</span>
                      <span className="muted small">missed {it.misses}×</span>
                      <Dots n={it.streak || 0} />
                      <span className={`small ${(it.due || 0) <= Date.now() ? 'wk-due' : 'muted'}`}>{dueLabel(it)}</span>
                      <button className="iconbtn" title="Remove (I know this now)" onClick={() => removeWeak(it.id)}>✕</button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        );
      })}

      {cleared.length > 0 && (
        <section className="wk-cleared">
          <button className="linkbtn" onClick={() => setShowCleared(v => !v)}>{showCleared ? '▾' : '▸'} Cleared ({cleared.length})</button>
          {showCleared && <ul className="wk-list">{cleared.slice(0, 60).map(it => <li key={it.id}><span className="wk-kind">✓</span><span className="wk-label">{it.label}</span><span className="muted small">{it.chapterTitle}</span><button className="iconbtn" title="Forget" onClick={() => removeWeak(it.id)}>✕</button></li>)}</ul>}
        </section>
      )}
    </div>
  );
}
