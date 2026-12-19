'use client';
// India as a map in layers, like tracing paper: relief, water, passes, parks,
// coast and ports, heritage. Tap a place to see which chapters use it.
// "Where is it?" hides the labels and asks you to tap the spot.
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { award } from '../lib/progress';
import { logMiss, hitIfNoted } from '../lib/weak';
import { placeLabels, pointCandidates } from '../lib/labelPlace';
import SvgLabel from './SvgLabel';
import { Icon } from './Icon';

// Map labels: chosen place first, then big things; a label with no clean spot is hidden (tap the dot).
const MAP_LS = 11, MAP_LS_ON = 14;
const RANK = { range: 0, river: 0, plateau: 1, desert: 1, region: 1, sea: 1, lake: 2, port: 2, park: 3, heritage: 3, site: 3 };
export function mapLabels(pts, sel, W, H) {
  const dots = pts.map(p => ({ id: p.id, x0: p.x - 5, y0: p.y - 5, x1: p.x + 5, y1: p.y + 5 }));
  const order = [...pts].sort((a, b) => (b.id === sel) - (a.id === sel) || (RANK[a.kind] ?? 2) - (RANK[b.kind] ?? 2));
  return placeLabels(order.map(p => { const size = p.id === sel ? MAP_LS_ON : MAP_LS; return { id: p.id, text: p.name, size, must: p.id === sel, cands: pointCandidates(p.x, p.y, p.id === sel ? 7 : 4.5, size) }; }),
    { boxes: dots.filter(d => d.id !== sel), bounds: { x0: 0, y0: 0, x1: W, y1: H } });
}

export const LAYERS = [
  { id: 'relief', name: 'Mountains & plateaus', kinds: ['range', 'peak', 'plateau', 'desert', 'region'], on: true },
  { id: 'water', name: 'Rivers, lakes & dams', kinds: ['river', 'lake', 'wetland', 'dam'], on: true },
  { id: 'pass', name: 'Passes', kinds: ['pass'] },
  { id: 'park', name: 'Protected areas', kinds: ['park'] },
  { id: 'coast', name: 'Coast, islands & ports', kinds: ['port', 'island', 'strait', 'sea', 'current'] },
  { id: 'heritage', name: 'Heritage sites', kinds: ['heritage', 'site'] },
];
const layerOf = k => LAYERS.find(l => l.kinds.includes(k))?.id;
const BOX = { lon0: 66, lat1: 37.5, k: 20 };
const C = Math.cos((22 * Math.PI) / 180);
const proj = (lat, lng) => [(lng - BOX.lon0) * BOX.k * C, (BOX.lat1 - lat) * BOX.k];
const unproj = (x, y) => [BOX.lat1 - y / BOX.k, x / (BOX.k * C) + BOX.lon0];
const km = (a, b, c, d) => { const R = 6371, r = Math.PI / 180; const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return Math.round(2 * R * Math.asin(Math.sqrt(x))); };

function Base({ map, children, onClick, svgRef }) {
  return (
    <svg ref={svgRef} className="gm-svg" viewBox={`0 0 ${map.W} ${map.H}`} onClick={onClick} role="img" aria-label="Map of India and its neighbourhood (land and sea only)">
      <rect width={map.W} height={map.H} className="gm-sea" />
      {map.land.map((d, i) => <path key={i} d={d} className="gm-land" />)}
      {children}
    </svg>
  );
}
const svgPoint = (svg, e) => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const p = pt.matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };

export function MapQuiz({ map, places, chapter, meta, onResult, single = false }) {
  const pool = useMemo(() => places.filter(p => Number.isFinite(p.lat) && p.kind !== 'sea' && p.kind !== 'current'), [places]);
  const [q, setQ] = useState(() => pool[Math.floor(Math.random() * pool.length)]);
  const [hit, setHit] = useState(null);
  const [tally, setTally] = useState({ n: 0, close: 0 });
  const ref = useRef(null);
  if (!pool.length) return null;
  const click = e => {
    if (hit) return;
    const [x, y] = svgPoint(ref.current, e); const [lat, lng] = unproj(x, y);
    const d = km(lat, lng, q.lat, q.lng);
    setHit({ x, y, d }); const close = d <= 200;
    setTally(t => ({ n: t.n + 1, close: t.close + (close ? 1 : 0) }));
    award(d <= 100 ? 4 : d <= 250 ? 2 : 1, d <= 250 ? 'On the map ✓' : 'On the map', 'chain');
    onResult?.(d <= 250, d);
    if (meta) {
      if (d <= 250) hitIfNoted(meta.chapter, 'place', q.name);
      else logMiss({ kind: 'place', concept: q.name, label: `Where is ${q.name}?`, ...meta, data: { name: q.name, lat: q.lat, lng: q.lng, kind: q.kind, kindLabel: q.kindLabel, line: q.line, where: q.where || q.state || '', others: pool.filter(x => x !== q).slice(0, 12).map(x => ({ name: x.name, lat: x.lat, lng: x.lng })) } });
    }
    if (chapter) try { const all = JSON.parse(localStorage.getItem('upsc.puzzles.v1') || '{}'); const c = all[chapter] || {}; const m = c.map || { best: 0, plays: 0 }; c.map = { best: Math.max(m.best, d <= 250 ? 100 : 0), plays: m.plays + 1, at: Date.now() }; all[chapter] = c; localStorage.setItem('upsc.puzzles.v1', JSON.stringify(all)); } catch {}
  };
  const next = () => { let n = q; for (let i = 0; i < 8 && n === q; i++) n = pool[Math.floor(Math.random() * pool.length)]; setQ(n); setHit(null); };
  const [tx, ty] = proj(q.lat, q.lng);
  return (
    <div className="gm-quiz">
      <div className="gm-q">
        <p>Tap where this is: <b>{q.name}</b> <span className="muted small">({q.kindLabel || q.kind})</span></p>
        {hit && <p className={hit.d <= 250 ? 'good' : 'bad'}>{hit.d <= 100 ? 'Spot on' : hit.d <= 250 ? 'Close' : 'Not quite'}: {hit.d} km away.</p>}
        <p className="muted small">{tally.n ? `${tally.close} of ${tally.n} within 200 km` : 'Think: which state, which river, north or south of what?'}</p>
        {hit && !single && <button className="primary sm" onClick={next}>Next place →</button>}
      </div>
      <Base map={map} onClick={click} svgRef={ref}>
        {hit && q.line && <polyline className={q.kind === 'river' ? 'gm-river on' : 'gm-rline on l-' + layerOf(q.kind)} points={q.line.map(([a, b]) => proj(a, b).join(',')).join(' ')} />}
        {hit && <><line x1={hit.x} y1={hit.y} x2={tx} y2={ty} className="gm-miss" /><circle cx={hit.x} cy={hit.y} r="6" className="gm-you" /><circle cx={tx} cy={ty} r="8" className="gm-true" /><text x={tx + 10} y={ty + 4} className="gm-label on">{q.name}</text></>}
      </Base>
    </div>
  );
}

export default function GeoMap({ map, places }) {
  const [on, setOn] = useState(() => Object.fromEntries(LAYERS.map(l => [l.id, !!l.on])));
  const [sel, setSel] = useState(null);
  const [mode, setMode] = useState('explore');
  const shown = places.filter(p => on[layerOf(p.kind)]);
  const labels = useMemo(() => mapLabels(shown.filter(p => Number.isFinite(p.lat)).map(p => { const [x, y] = proj(p.lat, p.lng); return { ...p, x, y }; }), sel, map.W, map.H), [shown.map(p => p.id).join(), sel, map]); // eslint-disable-line react-hooks/exhaustive-deps
  const S = sel && places.find(p => p.id === sel);
  return (
    <div className="gm">
      <div className="seg" role="tablist">
        <button className={mode === 'explore' ? 'on' : ''} onClick={() => setMode('explore')}><Icon name="map" /> Explore the layers</button>
        <button className={mode === 'quiz' ? 'on' : ''} onClick={() => setMode('quiz')}><Icon name="map" /> Where is it?</button>
      </div>
      <div className="gm-wrap">
        <aside className="gm-side">
          <h4>Tracing-paper layers</h4>
          <p className="muted small">Start with mountains and rivers. Each layer is explained by the one under it.</p>
          {LAYERS.map(l => (
            <label key={l.id} className={`gm-layer l-${l.id}`}><input type="checkbox" checked={on[l.id]} onChange={() => setOn(s => ({ ...s, [l.id]: !s[l.id] }))} /> <i />{l.name} <small>{places.filter(p => layerOf(p.kind) === l.id).length}</small></label>
          ))}
          {S && mode === 'explore' && <div className="gm-card">
            <h3>{S.name}</h3>
            <p className="muted small">{S.kindLabel}</p>
            {S.topics?.length > 0 && <><h4>In your notes</h4><ul>{S.topics.slice(0, 6).map(t => <li key={t.key}><Link href={t.href}>{t.title}</Link> <span className="muted small">· {t.subjectName}</span></li>)}</ul></>}
            <Link className="btn sm" href={`/atlas?place=${S.id}`}>Open in Atlas</Link>
          </div>}
          <p className="muted small gm-note">Land and sea only; borders are not drawn.</p>
        </aside>
        <div className="gm-main">
          {mode === 'quiz' ? <MapQuiz map={map} places={shown.length ? shown : places} meta={{ chapter: 'geography/map', chapterTitle: 'India map (layers)', subject: 'geography', subjectName: 'Geography', href: '/structure/geography' }} /> : (
            <Base map={map}>
              {shown.filter(p => p.line).map(p => <polyline key={p.id} className={`${p.kind === 'river' ? 'gm-river' : 'gm-rline l-' + layerOf(p.kind)} ${sel === p.id ? 'on' : ''}`} points={p.line.map(([a, b]) => proj(a, b).join(',')).join(' ')} onClick={() => setSel(p.id)} />)}
              {shown.filter(p => Number.isFinite(p.lat)).map(p => { const [x, y] = proj(p.lat, p.lng); return (
                <g key={p.id} className={`gm-pt l-${layerOf(p.kind)} ${sel === p.id ? 'on' : ''}`} onClick={() => setSel(p.id)}>
                  <circle cx={x} cy={y} r={sel === p.id ? 7 : 4.5}><title>{p.name}</title></circle>
                </g>
              ); })}
              {shown.filter(p => Number.isFinite(p.lat)).map(p => <SvgLabel key={'l' + p.id} p={labels[p.id]} text={p.name} className={`gm-lab ${sel === p.id ? 'on' : ''}`} />)}
            </Base>
          )}
        </div>
      </div>
    </div>
  );
}
