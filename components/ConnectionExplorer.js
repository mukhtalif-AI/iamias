'use client';
// Connection map, redesigned for clarity:
//  • Explore: one topic in the middle, only its direct links around it,
//    with the reason for each link. Tap a neighbour to walk there.
//  • Storylines: guided paths from 00_Strategy/connections-map.md.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { subjectStyle } from '../lib/subjectStyle';
import { useProgress } from '../lib/progress';
import { SubjectIcon, Icon } from './Icon';

const LAST = 'upsc.map.focus';


function wrapWords(t, n, max) {
  const out = [''];
  for (const w of t.split(/\s+/)) {
    const cur = out[out.length - 1];
    if (!cur || (cur + ' ' + w).length <= n) out[out.length - 1] = cur ? cur + ' ' + w : w;
    else out.push(w);
  }
  if (out.length > max) { out.length = max; out[max - 1] = cut(out[max - 1] + '…', n); }
  return out.map(l => cut(l, n));
}
const cut = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);

// Bowtie diagram (tasteskill diagrams.md: "many into one; and out to many"):
// topics that feed this one on the left, the topic as an ink core, what it
// leads to on the right. Hairlines, one teal pulse per line on a 3.2 s cycle,
// held still under reduced motion. At most 4 a side; the rest live in the list.
function Bowtie({ me, ins, outs, hot, setHot, onGo }) {
  const L = ins.slice(0, 4), R = outs.slice(0, 4);
  const W = 700, rows = Math.max(L.length, R.length, 1), H = Math.max(200, rows * 62 + 40);
  const cx = W / 2, cy = H / 2, cw = 190, ch = 64, pw = 200, ph = 40;
  const fit = Math.floor((pw - 40) / (13 * 0.6)); // whole title fits inside its pill
  const y = (i, n) => (H - n * 62) / 2 + 31 + i * 62;
  const st = subjectStyle(me.subject);
  const coreLines = wrapWords(me.title, 22, 2);
  const edge = (side, i, n) => {
    const ny = y(i, n);
    if (side === 'L') { const x1 = pw, x2 = cx - cw / 2; const m = (x1 + x2) / 2; return `M${x1},${ny} C${m},${ny} ${m},${cy} ${x2},${cy}`; }
    const x1 = cx + cw / 2, x2 = W - pw; const m = (x1 + x2) / 2; return `M${x1},${cy} C${m},${cy} ${m},${ny} ${x2},${ny}`;
  };
  const Node = ({ n, side, i, count }) => {
    const s2 = subjectStyle(n.subject);
    const x = side === 'L' ? 0 : W - pw, ny = y(i, count) - ph / 2;
    return (
      <g className={`bt-node ${hot === n.key ? 'hot' : ''}`} tabIndex={0} role="button" aria-label={`Walk to ${n.title}`}
        onMouseEnter={() => setHot(n.key)} onMouseLeave={() => setHot(null)} onFocus={() => setHot(n.key)} onBlur={() => setHot(null)}
        onClick={() => onGo(n.key)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onGo(n.key); } }}>
        <rect x={x} y={ny} width={pw} height={ph} rx={ph / 2} style={{ '--nc': s2.color }} />
        <circle cx={x + 18} cy={ny + ph / 2} r={5} fill={s2.color} />
        <text x={x + 30} y={ny + ph / 2 + 4.5}><title>{n.title}</title>{cut(n.title, fit)}</text>
      </g>
    );
  };
  return (<>
    <div className="bt-phone" aria-label={`${me.title}: what feeds in and what it leads to`}>
      <p className="bt-ph-k">Feeds in</p>
      <div className="bt-ph-row">{ins.length ? L.map(n => <button key={n.key} className="bt-ph-n" style={{ '--nc': subjectStyle(n.subject).color }} onClick={() => onGo(n.key)}>{n.title}</button>) : <span className="bt-empty">nothing yet</span>}</div>
      <p className="bt-ph-arrow" aria-hidden>↓</p>
      <div className="bt-ph-core" style={{ '--nc': st.color }}>{me.title}</div>
      <p className="bt-ph-arrow" aria-hidden>↓</p>
      <p className="bt-ph-k">Leads to</p>
      <div className="bt-ph-row">{outs.length ? R.map(n => <button key={n.key} className="bt-ph-n" style={{ '--nc': subjectStyle(n.subject).color }} onClick={() => onGo(n.key)}>{n.title}</button>) : <span className="bt-empty">nothing yet</span>}</div>
    </div>
    <svg className="bowtie" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${me.title}: ${ins.length} topics feed into it, it leads to ${outs.length}`}>
      {L.map((n, i) => <path key={'l' + n.key} id={`bt-l${i}`} d={edge('L', i, L.length)} className={`bt-line ${hot === n.key ? 'hot' : ''}`} />)}
      {R.map((n, i) => <path key={'r' + n.key} id={`bt-r${i}`} d={edge('R', i, R.length)} className={`bt-line ${hot === n.key ? 'hot' : ''}`} />)}
      <g className="bt-pulses" aria-hidden>
        {[...L.map((n, i) => ['l', i]), ...R.map((n, i) => ['r', i])].map(([s, i], k) => (
          <circle key={s + i} r="3.5" className="bt-pulse">
            <animateMotion dur="3.2s" begin={`${(s === 'r' ? 0.9 : 0) + i * 0.3}s`} repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;0.45;1" calcMode="linear"><mpath href={`#bt-${s}${i}`} /></animateMotion>
          </circle>
        ))}
      </g>
      {L.map((n, i) => <Node key={n.key} n={n} side="L" i={i} count={L.length} />)}
      {R.map((n, i) => <Node key={n.key} n={n} side="R" i={i} count={R.length} />)}
      <g className="bt-core">
        <rect x={cx - cw / 2} y={cy - ch / 2} width={cw} height={ch} rx={16} />
        <rect x={cx - cw / 2} y={cy - ch / 2} width={6} height={ch} rx={3} fill={st.color} />
        {coreLines.map((ln, i) => <text key={i} x={cx + 3} y={cy + 5 + (i - (coreLines.length - 1) / 2) * 18} textAnchor="middle">{ln}</text>)}
      </g>
      {!L.length && <text x={70} y={cy + 4} textAnchor="middle" className="bt-empty">nothing yet</text>}
      {!R.length && <text x={W - 70} y={cy + 4} textAnchor="middle" className="bt-empty">nothing yet</text>}
    </svg>
  </>);
}

function ReasonCard({ n, me, dir, hot, setHot, onGo, state }) {
  const s2 = subjectStyle(n.subject);
  return (
    <li className={`rc ${hot === n.key ? 'hot' : ''}`} style={{ '--sc': s2.color }} onMouseEnter={() => setHot(n.key)} onMouseLeave={() => setHot(null)}>
      <p className="rc-path"><span>{dir === 'in' ? cut(n.title, 30) : cut(me.title, 30)}</span><b aria-hidden>→</b><span>{dir === 'in' ? cut(me.title, 30) : cut(n.title, 30)}</span></p>
      <p className="rc-why">{tidyReason(n.reason) || 'No reason written yet.'}</p>
      <div className="rc-foot">
        <span className="rc-sub"><SubjectIcon slug={s2.slug} size={18} className="inl" />{n.subjectName}{n.cross ? ' · crosses subjects' : ''}{state && state !== 'todo' ? ' · ✓ studied' : ''}</span>
        <span className="spacer" />
        <Link className="btn sm" href={n.href}>Open note</Link>
        <button className="sm primary" onClick={() => onGo(n.key)}>Walk here →</button>
      </div>
    </li>
  );
}

function Picker({ graph, degree, onPick }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const ql = q.trim().toLowerCase();
  const list = graph.nodes.filter(n => (degree[n.key] || 0) > 0 && (!ql || n.title.toLowerCase().includes(ql) || n.subjectName.toLowerCase().includes(ql)))
    .sort((a, b) => a.subjectName.localeCompare(b.subjectName) || (degree[b.key] - degree[a.key]));
  return (
    <div className="cx4-picker" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <input className="inp" placeholder="Jump to any topic…" value={q} onFocus={() => setOpen(true)} onChange={e => { setQ(e.target.value); setOpen(true); }}
        onKeyDown={e => { if (e.key === 'Enter' && list[0]) { onPick(list[0].key); setQ(''); setOpen(false); } if (e.key === 'Escape') setOpen(false); }} />
      {open && (
        <div className="cx4-drop" role="listbox">
          {list.slice(0, 60).map((n, i) => { const s2 = subjectStyle(n.subject); const head = i === 0 || list[i - 1].subject !== n.subject; return (
            <div key={n.key}>
              {head && <p className="cx4-dhead"><SubjectIcon slug={s2.slug} size={18} className="inl" />{n.subjectName}</p>}
              <button role="option" aria-selected="false" onClick={() => { onPick(n.key); setQ(''); setOpen(false); }}>{n.title}<small>{degree[n.key]} links</small></button>
            </div>
          ); })}
          {!list.length && <p className="small muted" style={{ padding: '.6rem .9rem' }}>No linked topic matches “{q}”.</p>}
        </div>
      )}
    </div>
  );
}

function Explore({ graph, focus, setFocus, prog }) {
  const nodeBy = useMemo(() => Object.fromEntries(graph.nodes.map(n => [n.key, n])), [graph]);
  const degree = useMemo(() => {
    const d = {};
    for (const e of graph.edges) { d[e.a] = (d[e.a] || 0) + 1; d[e.b] = (d[e.b] || 0) + 1; }
    return d;
  }, [graph]);
  const [trail, setTrail] = useState([]);
  const [hot, setHot] = useState(null);
  const me = nodeBy[focus];
  const { outs, ins } = useMemo(() => {
    const outs = [], ins = [];
    if (!me) return { outs, ins };
    for (const e of graph.edges) {
      if (e.a !== focus && e.b !== focus) continue;
      const other = nodeBy[e.a === focus ? e.b : e.a];
      if (!other) continue;
      const mine = e.reasons.find(r => r.from === focus);
      const theirs = e.reasons.find(r => r.from !== focus);
      const n = { ...other, cross: other.subject !== me.subject, reason: (mine || theirs)?.text || '' };
      (mine || !theirs ? outs : ins).push(n);
    }
    const sort = a => a.sort((x, y) => (y.cross - x.cross) || (!!y.reason - !!x.reason) || x.title.localeCompare(y.title));
    return { outs: sort(outs), ins: sort(ins) };
  }, [graph, focus, me, nodeBy]);
  const hubs = useMemo(() => Object.entries(degree).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => nodeBy[k]).filter(Boolean), [degree, nodeBy]);

  const go = key => {
    setTrail(t => (t[t.length - 1] === focus ? [...t, key] : [...t, focus, key]).slice(-8));
    setFocus(key); setHot(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const pick = key => { setTrail([]); setFocus(key); setHot(null); };

  if (!me) return (
    <div className="cx4">
      <Picker graph={graph} degree={degree} onPick={pick} />
      <p className="muted">No linked topics yet. Links come from the “Connects to” section of each note.</p>
    </div>
  );
  const st = subjectStyle(me.subject);
  const cross = [...outs, ...ins].filter(n => n.cross);
  const subjectsTouched = [...new Set(cross.map(n => n.subject))];

  return (
    <div className="cx4">
      <div className="cx4-bar">
        <Picker graph={graph} degree={degree} onPick={pick} />
        <div className="cx4-hubs small"><span className="muted">Big hubs:</span>{hubs.map(h => <button key={h.key} className={`fchip ${h.key === focus ? 'on' : ''}`} onClick={() => pick(h.key)}><SubjectIcon slug={h.subject} size={18} className="inl" />{cut(h.title, 26)}</button>)}</div>
      </div>
      {trail.length > 1 && (
        <p className="cx4-trail small"><span className="muted">Your walk:</span> {trail.map((k, i) => (
          <span key={i}>{i > 0 && <b className="muted"> → </b>}<button className="linkbtn" onClick={() => { setTrail(trail.slice(0, i + 1)); setFocus(k); }}>{cut(nodeBy[k]?.title || k, 28)}</button></span>
        ))}</p>
      )}

      <section className="cx4-hero" key={focus} style={{ '--sc': st.color }}>
        <div className="cx4-copy">
          <p className="lessonkicker"><SubjectIcon slug={st.slug} size={18} className="inl" />{me.subjectName}</p>
          <h2 className="cx4-title">{me.title}</h2>
          {me.oneline && <p className="cx4-line">{me.oneline.length >= 199 ? me.oneline.replace(/\s+\S*$/, '') + '…' : me.oneline}</p>}
          <p className="cx4-stats"><b>{ins.length}</b> feed into it · <b>{outs.length}</b> it leads to{subjectsTouched.length > 0 && <> · reaches <b>{subjectsTouched.length}</b> other subject{subjectsTouched.length > 1 ? 's' : ''} {subjectsTouched.map(s => <SubjectIcon key={s} slug={s} size={18} className="inl" />)}</>}</p>
          <div className="row wrap">
            {me.written && <Link className="btn primary" href={`/topic/${me.subject}/${me.id}`}><Icon name="learn" /> Read this topic</Link>}
            <Link className="btn" href={me.href}>Open the note</Link>
          </div>
        </div>
        <div className="cx4-visual"><Bowtie me={me} ins={ins} outs={outs} hot={hot} setHot={setHot} onGo={go} /></div>
      </section>

      <div className="cx4-cols">
        <section>
          <h3 className="cx4-h"><Icon name="back" /> What feeds into it <small>{ins.length}</small></h3>
          {ins.length ? <ul className="rc-list">{ins.map(n => <ReasonCard key={n.key} n={n} me={me} dir="in" hot={hot} setHot={setHot} onGo={go} state={prog?.[n.key]?.state} />)}</ul>
            : <p className="muted small">No other note points here yet.</p>}
        </section>
        <section>
          <h3 className="cx4-h">What it leads to <small>{outs.length}</small></h3>
          {outs.length ? <ul className="rc-list">{outs.map(n => <ReasonCard key={n.key} n={n} me={me} dir="out" hot={hot} setHot={setHot} onGo={go} state={prog?.[n.key]?.state} />)}</ul>
            : <p className="muted small">This note doesn&apos;t link onward yet.</p>}
        </section>
      </div>
    </div>
  );
}

function Storylines({ lines, onExplore, prog }) {
  const [open, setOpen] = useState(lines[0]?.id);
  if (!lines.length) return (
    <div className="panel">
      <p>No storylines yet. Add them to <code>00_Strategy/connections-map.md</code>: each heading with two or more note links, in order, becomes a guided path here.</p>
    </div>
  );
  const L = lines.find(l => l.id === open) || lines[0];
  return (
    <div className="cx-stories">
      <aside className="cx-storylist">
        {lines.map(l => (
          <button key={l.id} className={l.id === L.id ? 'on' : ''} onClick={() => setOpen(l.id)}>
            <b>{l.title}</b>
            <small>{l.steps.length} topics · {l.subjects.map(s => <SubjectIcon key={s} slug={s} size={16} className="inl" />)}</small>
          </button>
        ))}
      </aside>
      <section className="cx-story">
        <h2>{L.title}</h2>
        {L.intro && <p className="muted">{L.intro}</p>}
        <ol className="cx-path">
          {L.steps.map((s, i) => { const st = subjectStyle(s.subject); const done = prog?.[s.key]?.state && prog[s.key].state !== 'todo'; return (
            <li key={s.key} style={{ '--sc': st.color }} className={done ? 'done' : ''}>
              <span className="cx-num">{done ? '✓' : i + 1}</span>
              <div>
                <span className="cx-sub"><SubjectIcon slug={st.slug} size={18} className="inl" />{s.subjectName}</span>
                <b>{s.title}</b>
                {s.reason && <p className="small">{s.reason}</p>}
                <div className="row wrap">
                  <Link className="small" href={s.href}>Open note</Link>
                  {s.written && <Link className="small" href={`/topic/${s.subject}/${s.id}`}>Read</Link>}
                  <button className="linkbtn small" onClick={() => onExplore(s.key)}>Explore its links</button>
                </div>
              </div>
            </li>
          ); })}
        </ol>
      </section>
    </div>
  );
}

export default function ConnectionExplorer({ graph, storylines, initialFocus }) {
  const [prog] = useProgress();
  const [tab, setTab] = useState('explore');
  const best = useMemo(() => {
    const d = {};
    for (const e of graph.edges) { d[e.a] = (d[e.a] || 0) + 1; d[e.b] = (d[e.b] || 0) + 1; }
    return Object.entries(d).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  }, [graph]);
  const [focus, setFocusRaw] = useState(initialFocus || null);
  useEffect(() => {
    if (focus) return;
    let f = null;
    try { f = localStorage.getItem(LAST); } catch {}
    setFocusRaw(f && graph.nodes.some(n => n.key === f) ? f : best);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const setFocus = k => { setFocusRaw(k); try { localStorage.setItem(LAST, k); } catch {} };

  return (
    <div className="cx">
      <div className="seg big cx-tabs">
        <button className={tab === 'explore' ? 'on' : ''} onClick={() => setTab('explore')}><Icon name="placement" /> Explore a topic</button>
        <button className={tab === 'stories' ? 'on' : ''} onClick={() => setTab('stories')}><Icon name="connect" /> Storylines{storylines.length ? ` (${storylines.length})` : ''}</button>
      </div>
      {tab === 'explore'
        ? <Explore graph={graph} focus={focus} setFocus={setFocus} prog={prog} />
        : <Storylines lines={storylines} prog={prog} onExplore={k => { setFocus(k); setTab('explore'); }} />}
    </div>
  );
}

// Reasons come from the notes' connection lines: drop a wrapping "( … )." and bare chapter numbers ("02 DPSP").
function tidyReason(r) {
  if (!r) return r;
  let t = String(r).trim();
  if (t[0] === '(') { // remove the opening bracket and its partner
    let d = 0;
    for (let i = 0; i < t.length; i++) { if (t[i] === '(') d++; else if (t[i] === ')' && --d === 0) { t = t.slice(1, i) + t.slice(i + 1); break; } }
  }
  t = t.replace(/(^|[\s,;(])0\d (?=[A-Z])/g, '$1');
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?)]$/.test(t) ? t : t + '.';
}
