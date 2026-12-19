'use client';
// Placement test: a few real questions per subject, marked like Prelims, so the plan
// knows where you stand and starts there. Questions come from lib/placementEngine.js.
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { subjectStyle } from '../lib/subjectStyle';
import { scorePlacement, LEVELS } from '../lib/placementEngine';
import { savePlacement, usePlacement } from '../lib/placementStore';
import QuestionStem, { questionLabel, QuestionWhy } from './QuestionStem';
import { logMiss } from '../lib/weak';
import { Page, PageHead } from './ui';
import { SubjectIcon, Icon } from './Icon';
import { track } from '../lib/track';

export function PlacementSummary({ result, sets, compact = false }) {
  const names = Object.fromEntries((sets || []).map(s => [s.subject, s.subjectName]));
  const rows = Object.entries(result.subjects).sort((a, b) => a[1].pct - b[1].pct);
  return (
    <div className={`plc-sum${compact ? ' compact' : ''}`}>
      {rows.map(([slug, s]) => { const st = subjectStyle(slug); return (
        <div key={slug} className={`plc-row lv-${s.level}`} style={{ '--sc': st.color }}>
          <span className="plc-name"><SubjectIcon slug={st.slug} size={18} className="inl" />{names[slug] || slug.replace(/-/g, ' ')}</span>
          <span className="plc-bar"><i style={{ width: `${Math.max(3, s.pct)}%` }} /></span>
          <span className="plc-pct">{s.pct}%</span>
          <span className="plc-lv">{LEVELS[s.level].label}</span>
          {!compact && <span className="plc-detail">{s.right} right · {s.wrong} wrong · {s.skip} not sure</span>}
        </div>
      ); })}
    </div>
  );
}

export default function Placement({ sets }) {
  const prev = usePlacement();
  const [chosen, setChosen] = useState(() => new Set(sets.map(s => s.subject)));
  const [run, setRun] = useState(null); // { qs, i, answers }
  const [picked, setPicked] = useState(null);
  const [result, setResult] = useState(null);
  // a refresh mid-test comes back to the same question (kept on this device for a day)
  const RUNKEY = 'upsc.placementrun';
  const loaded = useRef(false);
  useEffect(() => {
    try { const sv = JSON.parse(localStorage.getItem(RUNKEY) || 'null'); if (sv && sv.run?.qs?.length && Date.now() - sv.at < 864e5) setRun({ ...sv.run, i: Math.min(sv.run.answers.length, sv.run.qs.length - 1) }); } catch {}
    loaded.current = true;
  }, []);
  useEffect(() => { if (!loaded.current) return; try { if (run) localStorage.setItem(RUNKEY, JSON.stringify({ run, at: Date.now() })); else localStorage.removeItem(RUNKEY); } catch {} }, [run]);
  const total = useMemo(() => sets.filter(s => chosen.has(s.subject)).reduce((a, s) => a + s.questions.length, 0), [sets, chosen]);

  const start = () => {
    // subjects in order, so you can feel each one; within a subject, easy-to-hard is the study order
    const qs = sets.filter(s => chosen.has(s.subject)).flatMap(s => s.questions.map(q => ({ ...q, subjectName: s.subjectName })));
    track('placement_start'); setRun({ qs, i: 0, answers: [] }); setPicked(null); setResult(null);
    window.scrollTo({ top: 0 });
  };

  if (result) {
    return (
      <Page className="placement">
        <PageHead icon={<Icon name="placement" size={30} />} title="Where you stand" lead={<>Marked like Prelims: +1 for right, −⅓ for wrong, 0 for &ldquo;not sure&rdquo;. Your plan now starts from this.</>} />
        <PlacementSummary result={result} sets={sets} />
        <div className="plc-what">
          {Object.entries(LEVELS).map(([k, v]) => <p key={k}><b>{v.label}:</b> {v.plan}.</p>)}
          <p className="muted small">Chapters you answered right show up as &ldquo;prove it&rdquo; chapters: take the chapter check, and read only if you miss. Every wrong answer is now in your <Link href="/weak">weak spots</Link>.</p>
        </div>
        <div className="row"><Link className="btn primary" href="/learn">See my plan →</Link><button onClick={() => { setResult(null); setRun(null); }}>Take it again</button></div>
      </Page>
    );
  }

  if (run) {
    const q = run.qs[run.i];
    const answer = res => {
      if (picked) return;
      setPicked(res.opt || 'skip');
      if (res.result === 'wrong' || res.result === 'skip') {
        logMiss({ kind: 'mcq', concept: q.text, label: q.text.replace('_____', '____'), chapter: q.chapterKey, chapterTitle: q.topic, subject: q.subject, subjectName: q.subjectName, href: q.href, data: { text: q.text, answer: q.answer, fact: q.fact, topicId: q.topicId, scene: q.scene, distractors: q.options.filter(o => o !== q.answer), explain: q.explain || '', ...(q.bank ? { bank: true, prompt: true, statements: q.statements, options: q.options, upsc: q.upsc, tail: q.tail, numbering: q.numbering, qkind: q.qkind, keyNote: q.keyNote } : {}) } }, { quiet: true });
      }
      setRun(r => ({ ...r, answers: [...r.answers, { subject: q.subject, chapterKey: q.chapterKey, result: res.result }] }));
    };
    const next = () => {
      if (run.i + 1 >= run.qs.length) {
        const r = scorePlacement(run.answers);
        const merged = prev ? { ...r, subjects: { ...prev.subjects, ...r.subjects }, chapters: { ...prev.chapters, ...r.chapters } } : r;
        savePlacement(merged); { const v = Object.values(r.subjects || {}); track('placement_done', { pct: v.length ? Math.round(v.reduce((a, x) => a + (x.pct || 0), 0) / v.length) : null }); } setResult(r); setRun(null); window.scrollTo({ top: 0 });
        return;
      }
      setRun(r => ({ ...r, i: r.i + 1 })); setPicked(null);
    };
    const st = subjectStyle(q.subject);
    return (
      <div className="page placement" style={{ '--sc': st.color }}>
        <div className="cloze">
          <div className="row">
            <div className="qbar"><i style={{ width: `${(run.i / run.qs.length) * 100}%` }} /></div>
            <span className="small muted">{run.i + 1}/{run.qs.length}</span>
          </div>
          <p className="small muted"><SubjectIcon slug={st.slug} size={18} className="inl" />{q.subjectName} · {q.topic} · {questionLabel(q)}</p>
          <QuestionStem q={q} picked={picked} />
          <div className="opts">
            {q.options.map(o => (
              <button key={o} onClick={() => answer({ opt: o, result: o === q.answer ? 'right' : 'wrong' })}
                className={picked ? (o === q.answer ? 'right' : o === picked ? 'wrongb' : 'dim') : ''}>{o}</button>
            ))}
          </div>
          {!picked && <button className="plc-skip" onClick={() => answer({ result: 'skip' })}>Not sure (no penalty)</button>}
          <QuestionWhy q={q} picked={picked} />
          {picked && <button className="primary nextq" onClick={next}>{run.i + 1 >= run.qs.length ? 'See where I stand' : 'Next →'}</button>}
        </div>
      </div>
    );
  }

  return (
    <Page className="placement">
      <PageHead icon={<Icon name="placement" size={30} />} title="Find your level" lead={<>One Prelims-style question per chapter, to find where you stand.</>} />
      <ul className="plc-rules">
        <li>Marked like Prelims: +1 right, −⅓ wrong. If you don&apos;t know, press <b>Not sure</b>: it costs nothing and keeps your level honest.</li>
        <li>Your plan then starts where you are: weak subjects first, chapters you already know become quick checks.</li>
        <li>Wrong answers go to your weak spots and come back later in a different form.</li>
      </ul>
      {prev && <><h2>Your last result ({prev.date})</h2><PlacementSummary result={prev} sets={sets} compact /></>}
      <h2>Subjects to test</h2>
      <div className="plc-pick">
        {sets.map(s => { const st = subjectStyle(s.subject); const on = chosen.has(s.subject); return (
          <label key={s.subject} className={on ? 'on' : ''} style={{ '--sc': st.color }}>
            <input type="checkbox" checked={on} onChange={() => setChosen(c => { const n = new Set(c); n.has(s.subject) ? n.delete(s.subject) : n.add(s.subject); return n; })} />
            {s.subjectName} <small>{s.questions.length} questions</small>
          </label>
        ); })}
      </div>
      <div className="row"><button className="primary" disabled={!total} onClick={start}>Start: {total} questions, about {Math.max(1, Math.round(total * 0.4))} min</button></div>
    </Page>
  );
}
