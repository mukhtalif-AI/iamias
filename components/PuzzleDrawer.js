'use client';
// Bottom drawer on chapter pages, hidden by default (button or P key).
// Puzzles come from this chapter's own notes: put its moments in order,
// match term to meaning, cause to effect, and (Polity) body to Part/Articles.
import { useEffect, useMemo, useState } from 'react';
import { award } from '../lib/progress';
import { fmtYear } from '../lib/years';
import { MapQuiz } from './GeoMap';
import { logMiss, hitIfNoted } from '../lib/weak';
import { createContext, useContext } from 'react';
import { Icon } from './Icon';

const Meta = createContext(null);
const lite = arr => arr.slice(0, 12).map(p => ({ a: p.a, b: p.b }));

const KEY = 'upsc.puzzles.v1';
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const sample = (a, n) => shuffle(a).slice(0, n);
function save(chapter, mode, score, total) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}');
    const c = all[chapter] || {}; const m = c[mode] || { best: 0, plays: 0 };
    c[mode] = { best: Math.max(m.best, Math.round((score / total) * 100)), plays: m.plays + 1, at: Date.now() };
    all[chapter] = c; localStorage.setItem(KEY, JSON.stringify(all));
  } catch {}
}
function loadStats(chapter) { try { return JSON.parse(localStorage.getItem(KEY) || '{}')[chapter] || {}; } catch { return {}; } }

function OrderGame({ events, chapter, onDone, mode = 'order', steps = false }) {
  const N = Math.min(steps ? 8 : 6, events.length);
  const deal = () => { const pick = (steps ? events.slice(0, N) : sample(events, N)).sort((a, b) => a.year - b.year); return { answer: pick, tray: shuffle(pick), slots: Array(N).fill(null) }; };
  const [g, setG] = useState(deal);
  const [sel, setSel] = useState(null);
  const [checked, setChecked] = useState(false);
  const placeAt = (i, ev) => setG(s => {
    const slots = [...s.slots]; let tray = s.tray.filter(x => x !== ev);
    const from = slots.indexOf(ev); if (from >= 0) slots[from] = null;
    if (slots[i]) { if (from >= 0) slots[from] = slots[i]; else tray = [...tray, slots[i]]; }
    slots[i] = ev; return { ...s, slots, tray };
  });
  const back = ev => setG(s => ({ ...s, slots: s.slots.map(x => (x === ev ? null : x)), tray: [...s.tray, ev] }));
  const full = g.slots.every(Boolean);
  const right = g.slots.filter((x, i) => x && x.year === g.answer[i].year).length;
  const meta = useContext(Meta);
  const check = () => {
    if (meta) g.slots.forEach((ev, i) => {
      const ok = ev.year === g.answer[i].year;
      if (steps) {
        const want = g.answer[i];
        if (ok) return hitIfNoted(meta.chapter, 'pair', 'chain ' + want.label);
        const pool = g.answer.slice(1).map((b, j) => ({ a: g.answer[j].label, b: b.label }));
        logMiss({ kind: 'pair', concept: 'chain ' + want.label, label: i ? `Chain: what comes after “${g.answer[i - 1].label.slice(0, 60)}”` : 'Chain: the first step', ...meta, data: { rel: 'chain', a: i ? g.answer[i - 1].label : '(the very start)', b: want.label, pool } }, { quiet: true });
      } else {
        if (ok) return hitIfNoted(meta.chapter, 'order', ev.label);
        logMiss({ kind: 'order', concept: ev.label, label: `When: ${ev.label}`, ...meta, data: { ev: { label: ev.label, year: ev.year, yearText: fmtYear(ev.year), text: ev.text }, others: events.filter(x => x !== ev).slice(0, 14).map(x => ({ label: x.label, year: x.year, yearText: fmtYear(x.year) })) } }, { quiet: true });
      }
    });
    if (meta && right < N) window.dispatchEvent(new CustomEvent('upsc-weak-noted', { detail: { label: `${N - right} misplaced`, n: N - right } }));
    setChecked(true); save(chapter, mode, right, N); award(right === N ? 6 : right >= N / 2 ? 3 : 1, right === N ? 'Timeline ✓' : 'Timeline', 'chain'); onDone?.();
  };
  const again = () => { setG(deal()); setChecked(false); setSel(null); };
  const Card = ({ ev, i }) => (
    <button draggable={!checked} onDragStart={e => e.dataTransfer.setData('text/plain', String(g.answer.indexOf(ev)))}
      className={`pz-card ${sel === ev ? 'sel' : ''} ${checked && i != null ? (ev.year === g.answer[i].year ? 'good' : 'bad') : ''}`}
      onClick={() => { if (checked) return; if (i != null && !sel) return back(ev); setSel(sel === ev ? null : ev); }} title={checked ? ev.text : ''}>
      {checked && <b className="pz-yr">{steps ? `step ${ev.year + 1}` : fmtYear(ev.year)}</b>}{ev.label}
    </button>
  );
  return (
    <div className="pz-order">
      <p className="pz-help">{checked ? `${right} of ${N} in the right place. Hover a card to read what happened.` : (steps ? 'Put the steps back in order, first on the left: what causes what? Tap a card, then a place, or drag it.' : 'Tap a card, then tap its place on the line (earliest on the left). Or drag it. Tap a placed card to send it back.')}</p>
      <ol className="pz-line">
        {g.slots.map((ev, i) => (
          <li key={i} className={`pz-slot ${ev ? 'full' : ''} ${sel && !ev ? 'ready' : ''}`} onClick={() => { if (!checked && sel) { placeAt(i, sel); setSel(null); } }}
            onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!checked) placeAt(i, g.answer[+e.dataTransfer.getData('text/plain')]); }}>
            <span className="pz-dot" />
            {ev ? <Card ev={ev} i={i} /> : <span className="pz-empty">{i === 0 ? (steps ? 'first' : 'earliest') : i === N - 1 ? (steps ? 'last' : 'latest') : ''}</span>}
            {checked && ev && ev.year !== g.answer[i].year && <small className="pz-should">here: {g.answer[i].label}</small>}
          </li>
        ))}
      </ol>
      <div className="pz-tray">{g.tray.map(ev => <Card key={ev.label + ev.year} ev={ev} />)}</div>
      <div className="row wrap">
        {!checked ? <button className="primary sm" disabled={!full} onClick={check}>Check order</button> : <button className="primary sm" onClick={again}>New set →</button>}
      </div>
    </div>
  );
}

function MatchGame({ pool, mode, chapter, leftName, rightName }) {
  const metaRef = useContext(Meta);
  const N = Math.min(5, pool.length);
  const deal = () => { const pairs = sample(pool, N); return { pairs, right: shuffle(pairs) }; };
  const [g, setG] = useState(deal);
  const [pick, setPick] = useState(null);
  const [done, setDone] = useState([]);
  const [miss, setMiss] = useState(0);
  const [wrong, setWrong] = useState(null);
  const finished = done.length === N;
  const tryMatch = r => {
    if (!pick || done.includes(r)) return;
    const meta = metaRef;
    if (pick === r) { if (meta) hitIfNoted(meta.chapter, 'pair', mode + ' ' + r.a); const d = [...done, r]; setDone(d); setPick(null); if (d.length === N) { const sc = Math.max(0, N - miss); save(chapter, mode, sc, N); award(sc === N ? 5 : sc >= 3 ? 3 : 1, sc === N ? 'Matched ✓' : 'Matched', 'chain'); } }
    else {
      setMiss(m => m + 1); setWrong(r); setTimeout(() => setWrong(null), 450);
      if (meta) logMiss({ kind: 'pair', concept: mode + ' ' + pick.a, label: `${pick.a.slice(0, 70)} → ?`, ...meta, data: { rel: mode, a: pick.a, b: pick.b, pool: lite(shuffle(pool.filter(x => x !== pick))) } });
    }
  };
  const again = () => { setG(deal()); setPick(null); setDone([]); setMiss(0); };
  return (
    <div className="pz-match">
      <p className="pz-help">{finished ? `Done with ${miss} slip${miss === 1 ? '' : 's'}.` : `Tap one on the left, then its partner on the right.${miss ? ` Slips: ${miss}` : ''}`}</p>
      <div className="pz-cols">
        <div><h4>{leftName}</h4>{g.pairs.map(p => <button key={p.a} className={`pz-item ${pick === p ? 'sel' : ''} ${done.includes(p) ? 'good' : ''}`} disabled={done.includes(p)} onClick={() => setPick(p)}>{p.a}</button>)}</div>
        <div><h4>{rightName}</h4>{g.right.map(p => <button key={p.a + 'r'} className={`pz-item r ${done.includes(p) ? 'good' : ''} ${wrong === p ? 'bad' : ''}`} disabled={done.includes(p)} onClick={() => tryMatch(p)}>{p.b}</button>)}</div>
      </div>
      {finished && <button className="primary sm" onClick={again}>New set →</button>}
    </div>
  );
}

export default function PuzzleDrawer({ data }) {
  const [open, setOpen] = useState(false);
  const chapter = `${data.slug}/${data.id}`;
  const meta = useMemo(() => ({ chapter, chapterTitle: data.title, subject: data.slug, href: `/topic/${data.slug}/${data.id}` }), [chapter, data.title, data.slug]);
  const tabs = useMemo(() => [
    data.events.length >= 4 && { id: 'order', name: data.isEra ? 'Put it on the timeline' : 'Put in order' },
    data.chainOne && { id: 'chain', name: data.chainOne.kind === 'tree' ? 'Rebuild the tree' : 'Rebuild the chain' },
    data.mapPlaces?.length >= 4 && { id: 'map', name: 'Drop it on the map' },
    data.parts.length >= 5 && { id: 'parts', name: 'Where in the Constitution' },
    data.terms.length >= 4 && { id: 'terms', name: 'Match the pairs' },
    data.causes.length >= 3 && { id: 'causes', name: 'Cause → effect' },
  ].filter(Boolean), [data]);
  const [tab, setTab] = useState(tabs[0]?.id);
  const [stats, setStats] = useState({});
  const [n, setN] = useState(0);
  useEffect(() => { setStats(loadStats(chapter)); }, [chapter, n, open]);
  useEffect(() => {
    const k = e => {
      const typing = /input|textarea|select/i.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'p' || e.key === 'P') { e.preventDefault(); setOpen(o => !o); }
      if (e.key === 'Escape') setOpen(false);
    };
    const ext = () => setOpen(true); window.addEventListener('upsc-open-puzzles', ext);
    window.addEventListener('keydown', k); return () => { window.removeEventListener('keydown', k); window.removeEventListener('upsc-open-puzzles', ext); };
  }, []);
  if (!tabs.length) return null;
  return (
    <>
      {open && <div className="pz-backdrop" onClick={() => setOpen(false)} aria-hidden />}
      <section className={`pz-drawer ${open ? 'open' : ''}`} aria-hidden={!open} aria-label="Chapter puzzles">
        <header className="pz-head">
          <div className="seg">{tabs.map(t => <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.name}{stats[t.id] ? <small> · best {stats[t.id].best}%</small> : null}</button>)}</div>
          <span className="spacer" />
          <button className="iconbtn" onClick={() => setOpen(false)} aria-label="Close (Esc)">✕</button>
        </header>
        {open && <Meta.Provider value={meta}><div className="pz-body" key={tab}>
          {tab === 'order' && <OrderGame events={data.events} chapter={chapter} onDone={() => setN(x => x + 1)} />}
          {tab === 'chain' && <OrderGame steps mode="chain" events={data.chainOne.steps.map((s, i) => ({ year: i, label: s, text: s }))} chapter={chapter} />}
          {tab === 'map' && <MapQuiz map={data.map} places={data.mapPlaces} chapter={chapter} meta={meta} />}
          {tab === 'terms' && <MatchGame pool={data.terms} mode="terms" chapter={chapter} leftName="Term / name" rightName="What it is" />}
          {tab === 'causes' && <MatchGame pool={data.causes} mode="causes" chapter={chapter} leftName="This happened…" rightName="…so this followed" />}
          {tab === 'parts' && <MatchGame pool={[...data.parts.filter(p => p.mine), ...sample(data.parts.filter(p => !p.mine), 8)]} mode="parts" chapter={chapter} leftName="Body or topic" rightName="Part and Articles" />}
        </div></Meta.Provider>}
      </section>
    </>
  );
}
