'use client';
// Mains answer-writing practice: pick a real question, write against the clock,
// then see which key points and which parts of a good answer you hit.
// Judged by key-point matching against this chapter's notes (no AI).
import { useEffect, useMemo, useRef, useState } from 'react';
import { judge, VERDICT } from '../lib/judge';
import { award } from '../lib/progress';
import { logMiss, hitIfNoted } from '../lib/weak';
import { Icon } from './Icon';

const KEY = 'upsc.mains.v1';
const count = t => (t.trim().match(/\S+/g) || []).length;

function structure(text, target) {
  const paras = text.split(/\n\s*\n|\n(?=\s*[-*•\d])/).map(p => p.trim()).filter(Boolean);
  const w = count(text);
  const first = paras[0] || '', last = paras[paras.length - 1] || '';
  return [
    { id: 'intro', ok: paras.length >= 2 && count(first) <= 70, name: 'Short intro', tip: 'Open with 1-2 lines: a fact, Article, report or recent event.' },
    { id: 'body', ok: paras.length >= 3 || /\n\s*[-*•]|\n\s*\d+[.)]/.test(text), name: 'Body in points or headings', tip: 'Break the body into 3-5 points or headings; examiners skim.' },
    { id: 'example', ok: /\d|e\.g\.|for example|for instance|such as|article|case|report|committee|scheme|act\b/i.test(text), name: 'An example, data or case', tip: 'Add one fact, example, Article, case or report to back a point.' },
    { id: 'end', ok: paras.length >= 2 && /way forward|conclu|thus|therefore|hence|in sum|going ahead|need to|should/i.test(last), name: 'Way forward / conclusion', tip: 'End with a forward-looking line: what should be done.' },
    { id: 'length', ok: w >= target * 0.75 && w <= target * 1.25, name: `About ${target} words`, tip: `You wrote ${w}. Aim for ${Math.round(target * 0.85)}-${Math.round(target * 1.15)}.` },
  ];
}

export default function MainsWriter({ questions, keys, framework, meta }) {
  const [qi, setQi] = useState(0);
  const [target, setTarget] = useState(questions[0]?.words || 150);
  const [text, setText] = useState('');
  const [start, setStart] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [res, setRes] = useState(null);
  const [hist, setHist] = useState([]);
  const tick = useRef(null);
  const q = questions[qi] || { text: `Explain the main ideas of “${meta.chapterTitle}” with examples.`, words: 150 };
  const limitMin = target >= 250 ? 15 : 7;
  // the draft survives a refresh: kept on this device per chapter + question (local only, not synced)
  const DKEY = 'upsc.mainsdraft.' + meta.chapter + '.' + qi;
  useEffect(() => { try { const d = localStorage.getItem(DKEY); setText(d || ''); } catch {} }, [DKEY]);
  useEffect(() => { const t = setTimeout(() => { try { if (text.trim()) localStorage.setItem(DKEY, text); else localStorage.removeItem(DKEY); } catch {} }, 400); return () => clearTimeout(t); }, [text, DKEY]);
  useEffect(() => { try { setHist(JSON.parse(localStorage.getItem(KEY) || '{}')[meta.chapter] || []); } catch {} }, [meta.chapter]);
  useEffect(() => { if (start && !res) { tick.current = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(tick.current); } }, [start, res]);
  const secs = start ? Math.floor(((res ? res.at : now) - start) / 1000) : 0;
  const over = secs > limitMin * 60;
  const w = count(text);

  const check = () => {
    const r = judge(text, keys);
    const st = structure(text, target);
    const sScore = st.filter(x => x.ok).length / st.length;
    const total = Math.round((r.score * 0.65 + sScore * 0.35) * 100);
    const at = Date.now();
    setRes({ ...r, st, total, at });
    const entry = { q: q.text.slice(0, 160), words: w, total, secs: start ? Math.floor((at - start) / 1000) : 0, at };
    try { const all = JSON.parse(localStorage.getItem(KEY) || '{}'); all[meta.chapter] = [entry, ...(all[meta.chapter] || [])].slice(0, 20); localStorage.setItem(KEY, JSON.stringify(all)); setHist(all[meta.chapter]); } catch {}
    award(total >= 70 ? 12 : total >= 45 ? 7 : 3, 'Mains answer', 'recall');
    if (r.miss.length && r.verdict !== 'close') logMiss({ kind: 'points', concept: 'mains ' + q.text.slice(0, 80), label: `Mains: ${q.text.slice(0, 90)}`, ...meta, data: { title: q.text, keys, missed: r.miss, pool: [], prompt: `Plan a ${target}-word answer: ${q.text}`, answer: keys.join(', ') } });
    else hitIfNoted(meta.chapter, 'points', 'mains ' + q.text.slice(0, 80));
  };
  const reset = (nq = qi) => { setQi(nq); setText(''); setStart(null); setRes(null); setTarget(questions[nq]?.words || target); };
  const mm = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <section className="sec mw" id="write">
      <h2><span className="ico"><Icon name="pen" /></span>Write a Mains answer</h2>
      <div className="mw-q">
        <div className="row wrap">
          <span className="chip">{q.tag || 'Practice'}</span>
          <span className="spacer" />
          <div className="seg sm">{[150, 250].map(n => <button key={n} className={target === n ? 'on' : ''} onClick={() => setTarget(n)}>{n} words</button>)}</div>
          {questions.length > 1 && <button className="sm" onClick={() => reset((qi + 1) % questions.length)}>Another question →</button>}
        </div>
        <p className="mw-text">{q.text}</p>
      </div>
      {!res && (
        <>
          <textarea className="answerbox mw-box" rows={12} value={text} placeholder={'Intro: one line with a fact, Article or recent event.\n\n- Point 1 …\n- Point 2 …\n- Point 3 …\n\nWay forward: …'}
            onChange={e => { if (!start) setStart(Date.now()); setText(e.target.value); }} />
          <div className="row wrap mw-bar">
            <span className={`mw-count ${w > target * 1.25 ? 'over' : ''}`}>{w} / {target} words</span>
            <span className={`mw-time ${over ? 'over' : ''}`}><Icon name="timer" /> {mm(secs)} <small>of {limitMin}:00</small></span>
            <span className="spacer" />
            <button className="primary" disabled={w < 25} onClick={check}>Check my answer</button>
          </div>
        </>
      )}
      {res && (
        <div className="mw-res">
          <div className="mw-score"><b>{res.total}</b><span>/100</span><small>{VERDICT[res.verdict]?.[0]} · {res.hit.length} of {res.hit.length + res.miss.length} key points · {w} words in {mm(secs)}</small></div>
          <div className="mw-grid">
            <div>
              <h4>Key points a good answer covers</h4>
              {res.hit.length > 0 && <p className="ansfb-row">{res.hit.map(k => <span key={k} className="kp hit">✓ {k}</span>)}</p>}
              {res.miss.length > 0 && <p className="ansfb-row"><span className="muted small">Missing:</span>{res.miss.map(k => <span key={k} className="kp miss">{k}</span>)}</p>}
            </div>
            <div>
              <h4>Structure</h4>
              <ul className="mw-st">{res.st.map(s => <li key={s.id} className={s.ok ? 'ok' : 'no'}><b>{s.ok ? '✓' : '○'} {s.name}</b>{!s.ok && <small>{s.tip}</small>}</li>)}</ul>
            </div>
          </div>
          {framework.length > 0 && (
            <details className="mw-frame" open={res.total < 60}>
              <summary>Suggested approach</summary>
              <p className="small muted">The answer outline from this chapter's Mains angle. Compare it with what you wrote.</p>
              <ul>{framework.map((f, i) => <li key={i}>{f}</li>)}</ul>
              <p className="small"><a href="#s-mains-angle">Read the full Mains angle in this chapter →</a></p>
            </details>
          )}
          <details className="mw-mine"><summary>Your answer</summary><pre>{text}</pre></details>
          <div className="row wrap">
            <button onClick={() => { setRes(null); setStart(Date.now()); }}>Improve this answer</button>
            {questions.length > 1 && <button className="primary" onClick={() => reset((qi + 1) % questions.length)}>Next question →</button>}
          </div>
        </div>
      )}
      {hist.length > 0 && <p className="small muted mw-hist">Your answers here: {hist.slice(0, 6).map((h, i) => <span key={i} className="chip">{h.total}</span>)}{hist.length > 1 ? ` · best ${Math.max(...hist.map(h => h.total))}` : ''}</p>}
    </section>
  );
}
