'use client';
// Polity as a building you can walk through: foundation (rights), three pillars
// on three floors, walls (Union-State), guards (independent bodies), roof
// (amendment, emergency). Pick a block to see where it sits in the text, how it
// checks or is checked by the others, and open its chapter. A Parts ladder
// with a "Which Part?" drill turns the numbers into a story.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { award } from '../lib/progress';
import { logMiss, hitIfNoted } from '../lib/weak';
import { SubjectIcon, Icon } from './Icon';

const COLS = [['leg', 'Makes laws', 'building'], ['exe', 'Runs the country', 'machine'], ['jud', 'Judges disputes', 'polity']];
const FLOORS = [['union', 'Union'], ['state', 'State'], ['local', 'Local']];

function Arrows({ wrap, sel, links, deps }) {
  const [paths, setPaths] = useState([]);
  useLayoutEffect(() => {
    const draw = () => {
      const w = wrap.current;
      if (!w || !sel) { setPaths([]); return; }
      const W = w.getBoundingClientRect();
      const box = id => w.querySelector(`[data-block="${id}"]`)?.getBoundingClientRect();
      const out = [];
      for (const l of links) {
        if (l.from !== sel && l.to !== sel) continue;
        const a = box(l.from), b = box(l.to);
        if (!a || !b) continue;
        const ax = a.left + a.width / 2 - W.left, ay = a.top + a.height / 2 - W.top;
        const bx = b.left + b.width / 2 - W.left, by = b.top + b.height / 2 - W.top;
        const mx = (ax + bx) / 2 + (ay - by) * 0.15, my = (ay + by) / 2 + (bx - ax) * 0.15;
        out.push({ d: `M${ax},${ay} Q${mx},${my} ${bx},${by}`, out: l.from === sel, key: l.from + l.to });
      }
      setPaths(out);
    };
    draw();
    const t = setTimeout(draw, 250);
    document.fonts?.ready.then(draw);
    const ro = new ResizeObserver(draw);
    if (wrap.current) ro.observe(wrap.current);
    return () => { ro.disconnect(); clearTimeout(t); };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <svg className="pm-arrows" aria-hidden>
      <defs><marker id="pm-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" /></marker></defs>
      {paths.map(p => <path key={p.key} d={p.d} className={p.out ? 'out' : 'in'} markerEnd="url(#pm-head)" />)}
    </svg>
  );
}

function notePart(q, o, flat) {
  const meta = { chapter: 'polity/constitution-map', chapterTitle: 'Constitution map: Parts', subject: 'polity', subjectName: 'Polity', href: '/structure/polity' };
  const b = `Part ${q.n} (Arts ${q.arts})`;
  if (o === q.n) return hitIfNoted(meta.chapter, 'pair', 'parts ' + q.name);
  logMiss({ kind: 'pair', concept: 'parts ' + q.name, label: `${q.name}: which Part?`, ...meta, data: { rel: 'parts', a: q.name, b, pool: flat.filter(x => x.n !== q.n).sort(() => Math.random() - .5).slice(0, 12).map(x => ({ a: x.name, b: `Part ${x.n} (Arts ${x.arts})` })) } });
}

function PartsDrill({ parts }) {
  const flat = useMemo(() => parts.flatMap(g => g.items.map(([n, name, arts]) => ({ n, name, arts, group: g.group }))), [parts]);
  const make = () => {
    const q = flat[Math.floor(Math.random() * flat.length)];
    const opts = new Set([q.n]);
    while (opts.size < 4) opts.add(flat[Math.floor(Math.random() * flat.length)].n);
    return { q, opts: [...opts].sort(() => Math.random() - .5) };
  };
  const [cur, setCur] = useState(null);
  const [pick, setPick] = useState(null);
  useEffect(() => { setCur(make()); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!cur) return null;
  const ok = pick === cur.q.n;
  return (
    <section className="eq">
      <div className="eq-head"><h3><Icon name="bolt" /> Which Part is it in?</h3><span className="muted small">Think of its group first: “{cur.q.group}”</span></div>
      <p className="pm-q"><b>{cur.q.name}</b></p>
      <div className="pm-opts">
        {cur.opts.map(o => <button key={o} className={pick ? (o === cur.q.n ? 'good' : o === pick ? 'bad' : '') : ''} onClick={() => { if (pick) return; setPick(o); award(o === cur.q.n ? 3 : 1, 'Which Part', 'cloze'); notePart(cur.q, o, flat); }}>Part {o}</button>)}
      </div>
      {pick && <div className="row wrap"><span>{ok ? 'Right.' : `It's Part ${cur.q.n}.`} Articles {cur.q.arts}.</span><span className="spacer" /><button className="primary sm" onClick={() => { setCur(make()); setPick(null); }}>Next →</button></div>}
    </section>
  );
}

export default function PolityMap({ map, titles, slug }) {
  const byId = useMemo(() => Object.fromEntries(map.blocks.map(b => [b.id, b])), [map]);
  const [sel, setSel] = useState('u-leg');
  const [hot, setHot] = useState(null);
  const [tab, setTab] = useState('building');
  const wrap = useRef(null);
  const b = byId[sel];
  const rel = map.links.filter(l => l.from === sel || l.to === sel);
  const linked = new Set(rel.flatMap(l => [l.from, l.to]));
  const Block = ({ id, className = '' }) => {
    const x = byId[id];
    return (
      <button data-block={id} className={`pm-block ${className} ${sel === id ? 'on' : ''} ${sel !== id && linked.has(id) ? 'linked' : ''} ${hot === id ? 'hot' : ''}`} onClick={() => setSel(id)}>
        <b>{x.name}</b><small>{x.where.split(';')[0]}</small>
      </button>
    );
  };
  const zone = z => map.blocks.filter(x => x.zone === z);

  return (
    <div className="pm">
      <div className="seg big cx-tabs">
        <button className={tab === 'building' ? 'on' : ''} onClick={() => setTab('building')}><Icon name="building" /> The building</button>
        <button className={tab === 'parts' ? 'on' : ''} onClick={() => setTab('parts')}><Icon name="syllabus" /> Parts ladder</button>
      </div>
      {tab === 'building' ? (
        <div className="pm-grid">
          <div className="pm-building" ref={wrap}>
            <Arrows wrap={wrap} sel={sel} links={map.links} deps={[sel]} />
            <p className="pm-zone">Roof: how it changes, and crisis mode</p>
            <div className="pm-row roof">{zone('roof').map(x => <Block key={x.id} id={x.id} />)}</div>
            <div className="pm-main">
              <div className="pm-pillars">
                <div className="pm-colheads"><span />{COLS.map(([c, n, e]) => <span key={c}><Icon name={e === 'polity' ? 'scales' : e} /> {n}</span>)}</div>
                {FLOORS.map(([f, fname]) => (
                  <div key={f} className="pm-floor">
                    <span className="pm-floorname">{fname}</span>
                    {f === 'local' ? <Block id="local" className="wide" /> : COLS.map(([c]) => { const x = map.blocks.find(y => y.floor === f && y.col === c); return x ? <Block key={x.id} id={x.id} /> : <span key={c} />; })}
                  </div>
                ))}
              </div>
              <div className="pm-guards">
                <p className="pm-zone">Guards: independent bodies</p>
                {zone('guards').map(x => <Block key={x.id} id={x.id} />)}
              </div>
            </div>
            <p className="pm-zone">Walls: how the Union and States are tied together</p>
            <div className="pm-row walls">{zone('walls').map(x => <Block key={x.id} id={x.id} />)}</div>
            <p className="pm-zone">Foundation: what it promises you</p>
            <div className="pm-row foundation">{zone('foundation').map(x => <Block key={x.id} id={x.id} />)}</div>
          </div>

          <aside className="pm-detail" key={sel}>
            <p className="lessonkicker">{b.where}</p>
            <h2>{b.name}</h2>
            <p className="pm-line">{b.line}</p>
            <div className="row wrap">
              {b.notes.map(n => titles[n] && <Link key={n} className="btn primary sm" href={`/topic/${slug}/${n}`}>Open: {titles[n].title.length > 30 ? titles[n].title.slice(0, 29) + '…' : titles[n].title}</Link>)}
              {b.notes[0] && titles[b.notes[0]]?.written && <Link className="btn sm" href={`/topic/${slug}/${b.notes[0]}`}><Icon name="learn" /> Read</Link>}
            </div>
            <h3 className="pm-h">How it connects <small>{rel.length}</small></h3>
            <ul className="pm-links">
              {rel.map(l => { const other = l.from === sel ? l.to : l.from; return (
                <li key={l.from + l.to} onMouseEnter={() => setHot(other)} onMouseLeave={() => setHot(null)}>
                  <p className="pm-dir">{l.from === sel ? <>This <b>→</b> <button className="linkbtn" onClick={() => setSel(other)}>{byId[other].name}</button></> : <><button className="linkbtn" onClick={() => setSel(other)}>{byId[other].name}</button> <b>→</b> this</>}</p>
                  <p className="pm-how">{l.how}</p>
                </li>
              ); })}
              {!rel.length && <li className="muted small">No links mapped yet.</li>}
            </ul>
          </aside>
        </div>
      ) : (
        <div className="pm-partsgrid">
          <ol className="pm-ladder">
            {map.parts.map((g, gi) => (
              <li key={g.group}>
                <p className="pm-group"><span>{gi + 1}</span>{g.group}</p>
                <ul>{g.items.map(([n, name, arts]) => <li key={n}><b>Part {n}</b><span>{name}</span><small>Art. {arts}</small></li>)}</ul>
              </li>
            ))}
          </ol>
          <div className="pm-side">
            <p className="pm-tip">Read the groups top to bottom as one sentence: <i>who we are → what we are promised → who runs the country → power to the grassroots → how the Union and States share → who keeps it fair → language → when things go wrong → how it changes.</i> Once the story is in your head, the Part numbers fall into place.</p>
            <PartsDrill parts={map.parts} />
          </div>
        </div>
      )}
    </div>
  );
}
