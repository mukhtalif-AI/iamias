'use client';
// Economy as one money machine: boxes, pipes, levers and gauges.
// Pick a lever, predict which way each gauge moves, then watch the money flow.
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { award } from '../lib/progress';
import { logMiss, hitIfNoted } from '../lib/weak';
import { machineLayout } from '../lib/machineLayout';
import SvgLabel from './SvgLabel';

const LS = 14; // label font size in diagram units

const W = 900, H = 540, NW = 176, NH = 56;
const WHO = { rbi: 'The RBI pulls', govt: 'The government pulls', shock: 'Shocks from outside' };

export default function EconomyMachine({ map, titles, slug }) {
  const lay = useMemo(() => machineLayout(map, { nw: NW, nh: NH, size: LS, bounds: { x0: 0, y0: 0, x1: W, y1: H } }), [map]);
  const nodes = lay.nodes;
  const sideRef = useRef(null);
  const [node, setNode] = useState(null);
  const [lever, setLever] = useState(null);
  const [guess, setGuess] = useState({});
  const [shown, setShown] = useState(false);
  const [score, setScore] = useState({ ok: 0, n: 0 });
  const L = lever && map.levers.find(l => l.id === lever);
  const active = shown && L ? L.path : [];
  const asked = L ? Object.keys(L.effects) : [];
  const pick = id => { setLever(id); setGuess({}); setShown(false); setNode(null); };
  const reveal = () => {
    const right = asked.filter(g => guess[g] === L.effects[g]).length;
    setShown(true); setScore(s => ({ ok: s.ok + right, n: s.n + asked.length }));
    const meta = { chapter: 'economy/money-machine', chapterTitle: 'Money machine', subject: 'economy', subjectName: 'Economy', href: titles?.[L.note] ? `/topic/${slug}/${L.note}` : '/structure/economy' };
    const gname = id => map.gauges.find(x => x.id === id)?.name || id;
    asked.forEach(g => {
      const concept = `${L.id} ${g}`;
      if (guess[g] === L.effects[g]) return hitIfNoted(meta.chapter, 'lever', concept);
      logMiss({ kind: 'lever', concept, label: `${L.name} → ${gname(g)}`, ...meta, data: { lever: L.name, gauge: gname(g), value: L.effects[g], note: (L.steps || []).join(' → '), alts: map.levers.filter(x => x.id !== L.id && x.effects?.[g]).map(x => ({ lever: x.name, value: x.effects[g] })) } }, { quiet: true });
    });
    if (right < asked.length) window.dispatchEvent(new CustomEvent('upsc-weak-noted', { detail: { n: asked.length - right } }));
    award(right === asked.length ? 5 : right ? 2 : 1, right === asked.length ? 'Lever ✓' : 'Lever', 'chain');
  };
  const hot = new Set(node ? map.flows.filter(f => f.from === node || f.to === node).map(f => f.id) : []);
  const nodeHot = new Set(L && shown ? L.path.flatMap(p => { const f = map.flows.find(x => x.id === p); return [f.from, f.to]; }) : []);
  const N = node && nodes[node];
  const arrow = v => (v === 'up' ? '▲' : v === 'down' ? '▼' : '');

  return (
    <div className="em">
      <div className="em-main">
        <div className="em-scroll"><svg className="em-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Diagram of money flowing between households, firms, banks, the RBI, the government, farmers and the rest of the world">
          <defs>
            <marker id="em-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="em-arrhead" /></marker>
          </defs>
          {map.flows.map(f => {
            const p = lay.curves[f.id]; if (!p) return null;
            const i = active.indexOf(f.id);
            return (
              <g key={f.id} className={`em-flow ${i >= 0 ? 'on' : ''} ${hot.has(f.id) ? 'hot' : ''}`} style={i >= 0 ? { '--d': `${i * 0.7}s` } : undefined}>
                <path d={p.d} markerEnd="url(#em-arr)" />
              </g>
            );
          })}
          {map.flows.map(f => { const i = active.indexOf(f.id); return <g key={'l' + f.id} className={`em-flow ${i >= 0 ? 'on' : ''} ${hot.has(f.id) ? 'hot' : ''}`}><SvgLabel p={lay.labels[f.id]} text={f.label} /></g>; })}
          {map.nodes.map(n => (
            <g key={n.id} className={`em-node ${node === n.id ? 'sel' : ''} ${nodeHot.has(n.id) ? 'lit' : ''} ${n.id === 'rbi' || n.id === 'govt' ? 'driver' : ''}`} transform={`translate(${n.x - NW / 2},${n.y - NH / 2})`}
              onClick={() => { setNode(node === n.id ? null : n.id); setLever(null); }} tabIndex={0} role="button" aria-label={n.name}
              onKeyDown={e => { if (e.key === 'Enter') { setNode(n.id); setLever(null); } }}>
              <rect width={NW} height={NH} rx="14" />
              <text x={NW / 2} y={NH / 2 + 5} textAnchor="middle">{n.name}</text>
            </g>
          ))}
        </svg></div>
        <div className="em-phone" aria-label="The machine, box by box">
          {map.nodes.map(n => {
            const pipes = map.flows.filter(f => f.from === n.id || f.to === n.id);
            return (
              <div key={n.id} className={`em-pbox ${node === n.id ? 'sel' : ''} ${nodeHot.has(n.id) ? 'lit' : ''} ${n.id === 'rbi' || n.id === 'govt' ? 'driver' : ''}`}>
                <button className="em-pname" onClick={() => { setNode(node === n.id ? null : n.id); setLever(null); if (node !== n.id) requestAnimationFrame(() => sideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }}>{n.name}</button>
                <ul>{pipes.filter(f => f.from === n.id).map(f => { const i = active.indexOf(f.id); return <li key={f.id} className={i >= 0 ? 'on' : ''}>{i >= 0 && <i>{i + 1}</i>}<span>{f.label}</span><b>→ {nodes[f.to].name}</b></li>; })}</ul>
              </div>
            );
          })}
        </div>
        {!(L && shown) && <p className="em-gauge-hint">{L ? 'Make your guesses, then see which gauges move.' : 'The gauges stay put until you pull a lever.'}</p>}
        <div className="em-gauges">
          {map.gauges.map(g => {
            const v = L && shown ? L.effects[g.id] : null;
            const ok = v && guess[g.id] === v;
            return <div key={g.id} className={`em-gauge ${v ? 'moved ' + v : ''} ${L && asked.includes(g.id) && !shown ? 'ask' : ''}`}><span>{g.name}</span><b>{v ? arrow(v) : L && asked.includes(g.id) && !shown ? '?' : <span className="em-rest" aria-label="steady" />}</b>{v && <small>{ok ? '✓ you said so' : guess[g.id] ? '✗' : ''}</small>}</div>;
          })}
        </div>
      </div>

      <aside className="em-side" ref={sideRef}>
        {!L && !N && <>
          <h3>Pull a lever</h3>
          <p className="muted small">Pick one, guess which way each gauge moves, then watch the money flow. Or tap a box to see what lives there.</p>
          {['rbi', 'govt', 'shock'].map(w => (
            <div key={w} className="em-group"><h4>{WHO[w]}</h4>{map.levers.filter(l => l.who === w).map(l => <button key={l.id} className="em-lever" onClick={() => pick(l.id)}>{l.name}</button>)}</div>
          ))}
          {score.n > 0 && <p className="small muted">This visit: {score.ok} of {score.n} gauges predicted right.</p>}
        </>}

        {L && <>
          <button className="linkbtn small" onClick={() => setLever(null)}>← All levers</button>
          <h3>{L.name}</h3>
          {!shown ? <>
            <p className="muted small">Which way does each gauge move? Think of the pipes the money takes.</p>
            {asked.map(g => (
              <div key={g} className="em-guess"><span>{map.gauges.find(x => x.id === g).name}</span>
                <span className="seg sm">{['up', 'down'].map(v => <button key={v} className={guess[g] === v ? 'on' : ''} onClick={() => setGuess(s => ({ ...s, [g]: v }))}>{v === 'up' ? '▲ up' : '▼ down'}</button>)}</span>
              </div>
            ))}
            <button className="primary" disabled={asked.some(g => !guess[g])} onClick={reveal}>Show me the flow →</button>
          </> : <>
            <ol className="em-steps">{L.steps.map((s, i) => <li key={i} style={{ '--d': `${i * 0.5}s` }}>{s}</li>)}</ol>
            <div className="row wrap">
              {titles[L.note] && <Link className="btn" href={`/topic/${slug}/${L.note}`}>Read: {titles[L.note].title}</Link>}
              <button className="primary sm" onClick={() => { const rest = map.levers.filter(l => l.id !== L.id); pick(rest[Math.floor(Math.random() * rest.length)].id); }}>Another lever →</button>
            </div>
          </>}
        </>}

        {N && !L && <>
          <button className="linkbtn small" onClick={() => setNode(null)}>← All levers</button>
          <h3>{N.name}</h3>
          <p className="em-line">{N.line}</p>
          <h4>Pipes in and out</h4>
          <ul className="em-pipes">{map.flows.filter(f => f.from === N.id || f.to === N.id).map(f => <li key={f.id}>{f.from === N.id ? <>→ <b>{nodes[f.to].name}</b></> : <>← <b>{nodes[f.from].name}</b></>}: {f.label}</li>)}</ul>
          <h4>Terms that live here</h4>
          <p className="em-terms">{N.terms.map(t => <span key={t} className="chip">{t}</span>)}</p>
          <h4>Read</h4>
          <div className="row wrap">{N.notes.filter(id => titles[id]).map(id => <Link key={id} className="btn sm" href={`/topic/${slug}/${id}`}>{titles[id].title}</Link>)}</div>
        </>}
      </aside>
    </div>
  );
}
