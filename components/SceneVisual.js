'use client';
// The picture on the story board for each subject (data from lib/sceneVisuals.js).
//   lit  = what the scene is about, now = what the paragraph on screen names.
//   home = this chapter's own part of the subject (polity block, economy actor).
import { useMemo } from 'react';
import { fmtYear } from '../lib/years';
import { machineLayout } from '../lib/machineLayout';
import SvgLabel from './SvgLabel';

const cls = (it, lit, now) => [it.home ? 'home' : '', lit.has(it.id) ? 'lit' : '', now.has(it.id) ? 'now' : ''].filter(Boolean).join(' ');

function Building({ vis, lit, now }) {
  const by = id => vis.items.find(b => b.id === id);
  const B = ({ id, span }) => { const b = by(id); if (!b) return null; return <div className={`vb-b ${cls(b, lit, now)}`} style={span ? { gridColumn: `span ${span}` } : null} title={`${b.name} · ${b.where}`}>{b.short}</div>; };
  const zone = z => vis.items.filter(b => b.zone === z);
  const focus = vis.items.filter(b => now.has(b.id)).concat(vis.items.filter(b => lit.has(b.id) && !now.has(b.id))).slice(0, 2);
  return (
    <div className="vis vbuild" aria-label="Where this sits in the Constitution">
      <div className="vb-roof">{zone('roof').map(b => <B key={b.id} id={b.id} />)}</div>
      <div className="vb-grid">
        <span className="vb-h" /><span className="vb-h">Law</span><span className="vb-h">Run</span><span className="vb-h">Judge</span>
        <span className="vb-row">Union</span><B id="u-leg" /><B id="u-exe" /><B id="u-jud" />
        <span className="vb-row">States</span><B id="s-leg" /><B id="s-exe" /><B id="s-jud" />
        <span className="vb-row">Local</span><B id="local" span={3} />
      </div>
      <div className="vb-band">{zone('walls').map(b => <B key={b.id} id={b.id} />)}</div>
      <div className="vb-band">{zone('guards').map(b => <B key={b.id} id={b.id} />)}</div>
      <div className="vb-base">{zone('foundation').map(b => <B key={b.id} id={b.id} />)}</div>
      {focus.map(b => <p key={b.id} className="vis-cap"><b>{b.name}</b> · {b.where}</p>)}
    </div>
  );
}

const SHORT = { banks: 'Banks', world: 'World', house: 'Households', govt: 'Government' };
// Board money machine. Sizes are in picture units: the board is ~300px wide, so
// text must be 36+ units to read at 11px+. Only the pipes the paragraph names get words.
function Machine({ vis, lit, now, gauges, inline }) {
  const on = id => lit.has(id) || now.has(id);
  const hotIds = vis.flows.filter(f => on(f.from) && on(f.to)).map(f => f.id);
  const rank = id => { const f = vis.flows.find(x => x.id === id); return (now.has(f.from) && now.has(f.to) ? 0 : 1); };
  const NW = 250, NH = 76, FS = inline ? 42 : 40, LS = inline ? 40 : 39;
  const key = hotIds.join(',') + '|' + [...now].join(',');
  const lay = useMemo(() => machineLayout({ nodes: vis.items, flows: vis.flows }, { nw: NW, nh: NH, size: LS, must: false, rank, show: f => hotIds.includes(f.id), bounds: { x0: 0, y0: 0, x1: 960, y1: 520 } }), [vis, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const labelled = Object.keys(lay.labels).length;
  return (
    <div className="vis vmach" aria-label="Who in the money machine this part is about">
      <svg viewBox={`0 0 ${Math.max(960, lay.maxX + 10)} 520`} role="img">
        {vis.flows.map(f => { const c = lay.curves[f.id]; if (!c) return null;
          return <path key={f.id} d={c.d} className={`vm-f${hotIds.includes(f.id) ? ' hot' : ''}`} />; })}
        {vis.items.map(n => (
          <g key={n.id} className={`vm-n ${cls(n, lit, now)}`}>
            <rect x={n.x - NW / 2} y={n.y - NH / 2} width={NW} height={NH} rx="20" />
            <text x={n.x} y={n.y + FS * 0.35} textAnchor="middle" style={{ fontSize: FS }}>{SHORT[n.id] || n.name}</text>
          </g>
        ))}
        {vis.flows.map(f => <SvgLabel key={f.id} p={lay.labels[f.id]} text={f.label} className="vm-lab" />)}
      </svg>
      {hotIds.length > labelled && <p className="vis-cap small">{vis.flows.filter(f => hotIds.includes(f.id) && !lay.labels[f.id]).map(f => f.label).join(' · ')}</p>}
      {vis.gauges?.length > 0 && (
        <div className="vm-g">{vis.gauges.map(g => <span key={g.id} className={(gauges.has(g.id) || now.has(g.id)) ? 'on' : ''}>{g.name}</span>)}</div>
      )}
    </div>
  );
}

function Timeline({ vis, lit, here, inline }) {
  let items = vis.items, before = 0, after = 0;
  if (inline) { items = items.filter(e => lit.has(e.id) || e.id === here); if (!items.length) return null; }
  else if (items.length > 7) {
    // A window around where you are: the scene's events, plus a neighbour each side.
    const idx = items.map((e, i) => (lit.has(e.id) || e.id === here) ? i : -1).filter(i => i >= 0);
    let a = idx.length ? Math.max(0, Math.min(...idx) - 1) : 0, b = idx.length ? Math.min(items.length - 1, Math.max(...idx) + 1) : 6;
    while (b - a < 6) { if (a > 0) a--; else if (b < items.length - 1) b++; else break; }
    before = a; after = items.length - 1 - b; items = items.slice(a, b + 1);
  }
  return (
    <>{before > 0 && <p className="vt-more">↑ {before} earlier</p>}
    <ol className={`vis vtime${inline ? ' inline' : ''}`} aria-label="Where this scene sits in the chapter's timeline">
      {items.map(e => (
        <li key={e.id} className={`w${e.weight} ${lit.has(e.id) ? 'lit' : ''} ${e.id === here ? 'here' : ''}`}>
          <span className="vt-y">{e.approx ? 'c. ' : ''}{fmtYear(e.year)}</span>
          <span className="vt-l">{e.label}</span>
          {e.id === here && <span className="vt-you">you are here</span>}
        </li>
      ))}
    </ol>
    {after > 0 && <p className="vt-more">↓ {after} later</p>}</>
  );
}

function Steps({ vis, lit, now }) {
  return (
    <div className="vis vsteps">
      <p className="vis-k">{vis.kind === 'tree' ? 'Concept tree' : 'The chain'}</p>
      <ol>{vis.items.map(s => <li key={s.id} className={cls(s, lit, now)}>{s.name}</li>)}</ol>
    </div>
  );
}

export function IdeaRoute({ ideas, seen, now }) {
  if (!ideas?.length) return null;
  return (
    <div className="vroute" aria-label="Key ideas in this scene">
      <p className="vis-k">In this scene</p>
      <ol>{ideas.map(t => <li key={t} className={`${seen.has(t) ? 'seen' : ''} ${now.has(t) ? 'now' : ''}`}><span>{t}</span></li>)}</ol>
    </div>
  );
}

export default function SceneVisual({ vis, sc, now = new Set(), inline = false }) {
  if (!vis || !sc) return null;
  const lit = new Set(sc.lit || []);
  if (vis.kind === 'building') return <Building vis={vis} lit={lit} now={now} />;
  if (vis.kind === 'machine') return <Machine vis={vis} lit={lit} now={now} inline={inline} gauges={new Set(sc.gauges || [])} />;
  if (vis.kind === 'timeline') {
    const nowYear = vis.items.find(e => now.has(e.id));
    return <Timeline vis={vis} lit={lit} here={nowYear?.id || sc.here} inline={inline} />;
  }
  return <Steps vis={vis} lit={lit} now={now} />;
}
