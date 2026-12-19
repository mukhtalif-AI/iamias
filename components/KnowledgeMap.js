'use client';
// Full map of every note and the links between them (simple force layout).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { subjectStyle } from '../lib/subjectStyle';
import { SubjectIcon, Icon } from './Icon';

const W = 1100, H = 720;

function layout(nodes, edges, subjects) {
  // seed: subjects on a big circle, topics clustered around their subject
  const sIdx = Object.fromEntries(subjects.map((s, i) => [s.slug, i]));
  const P = nodes.map((n, i) => {
    const a = (sIdx[n.subject] / subjects.length) * Math.PI * 2;
    return { ...n, x: W / 2 + Math.cos(a) * 300 + Math.cos(i * 2.4) * 40, y: H / 2 + Math.sin(a) * 240 + Math.sin(i * 2.4) * 40, vx: 0, vy: 0 };
  });
  const byKey = Object.fromEntries(P.map((p, i) => [p.key, i]));
  const E = edges.map(e => [byKey[e.a], byKey[e.b]]).filter(([a, b]) => a != null && b != null);
  for (let it = 0; it < 320; it++) {
    const cool = 1 - it / 320;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j];
      let dx = a.x - b.x, dy = a.y - b.y; const d2 = dx * dx + dy * dy + 0.01; const d = Math.sqrt(d2);
      if (d > 260) continue;
      const f = (a.subject === b.subject ? 900 : 1600) / d2;
      dx /= d; dy /= d; a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
    }
    for (const [i, j] of E) {
      const a = P[i], b = P[j]; const dx = b.x - a.x, dy = b.y - a.y; const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = (d - 110) * 0.02; a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f;
    }
    // same-subject cohesion toward subject centroid
    const cent = {};
    for (const p of P) { const c = cent[p.subject] ||= { x: 0, y: 0, n: 0 }; c.x += p.x; c.y += p.y; c.n++; }
    for (const p of P) {
      const c = cent[p.subject]; p.vx += (c.x / c.n - p.x) * 0.012; p.vy += (c.y / c.n - p.y) * 0.012;
      p.vx += (W / 2 - p.x) * 0.002; p.vy += (H / 2 - p.y) * 0.002;
      p.x += Math.max(-12, Math.min(12, p.vx)) * cool; p.y += Math.max(-12, Math.min(12, p.vy)) * cool;
      p.vx *= 0.6; p.vy *= 0.6;
      p.x = Math.max(30, Math.min(W - 30, p.x)); p.y = Math.max(30, Math.min(H - 30, p.y));
    }
  }
  // fit the drawing into the frame
  if (P.length) {
    const xs = P.map(p => p.x), ys = P.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const k = Math.min((W - 160) / Math.max(1, maxX - minX), (H - 120) / Math.max(1, maxY - minY), 2.2);
    const ox = (W - (maxX - minX) * k) / 2, oy = (H - (maxY - minY) * k) / 2;
    for (const p of P) { p.x = ox + (p.x - minX) * k; p.y = oy + (p.y - minY) * k; }
  }
  return P;
}

export default function KnowledgeMap({ graph, focus }) {
  const router = useRouter();
  const [onlyLinked, setOnlyLinked] = useState(graph.edges.length >= 3);
  const [onlyWritten, setOnlyWritten] = useState(false);
  const [hover, setHover] = useState(focus || null);
  const [P, setP] = useState(null);
  const deg = useMemo(() => {
    const d = {}; for (const e of graph.edges) { d[e.a] = (d[e.a] || 0) + 1; d[e.b] = (d[e.b] || 0) + 1; } return d;
  }, [graph]);
  const nodes = useMemo(() => graph.nodes.filter(n => (!onlyLinked || deg[n.key]) && (!onlyWritten || n.written)), [graph, onlyLinked, onlyWritten, deg]);
  useEffect(() => { setP(layout(nodes, graph.edges, graph.subjects)); }, [nodes, graph]);
  const svgRef = useRef(null);

  if (!P) return <p className="muted">Drawing the map…</p>;
  const pos = Object.fromEntries(P.map(p => [p.key, p]));
  const nbr = new Set();
  if (hover) for (const e of graph.edges) { if (e.a === hover) nbr.add(e.b); if (e.b === hover) nbr.add(e.a); }
  const hoverEdges = hover ? graph.edges.filter(e => e.a === hover || e.b === hover) : [];

  return (
    <div>
      <div className="row wrap filters">
        <label className="pill"><input type="checkbox" checked={onlyLinked} onChange={e => setOnlyLinked(e.target.checked)} /> Only connected topics</label>
        <label className="pill"><input type="checkbox" checked={onlyWritten} onChange={e => setOnlyWritten(e.target.checked)} /> Only written notes</label>
        <span className="muted small">{graph.edges.length} connections across {graph.nodes.filter(n => deg[n.key]).length} topics. Hover a bubble to light up its links, click to open it.</span>
      </div>
      <div className="mapwrap">
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className={`bigmap ${hover ? 'focusing' : ''}`}>
          {graph.edges.map(e => {
            const a = pos[e.a], b = pos[e.b]; if (!a || !b) return null;
            const on = hover && (e.a === hover || e.b === hover);
            const cross = a.subject !== b.subject;
            const mx = (a.x + b.x) / 2 + (cross ? (b.y - a.y) * 0.15 : 0), my = (a.y + b.y) / 2 - (cross ? (b.x - a.x) * 0.15 : 0);
            return <path key={e.a + e.b} d={`M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}`} className={`edge ${on ? 'hot' : ''} ${cross ? 'cross' : ''}`} />;
          })}
          {P.map(n => {
            const st = subjectStyle(n.subject);
            const r = n.written ? 9 + Math.min(14, (deg[n.key] || 0) * 3) : 6;
            const dim = hover && hover !== n.key && !nbr.has(n.key);
            return (
              <g key={n.key} className={`node ${dim ? 'dim' : ''} ${n.written ? '' : 'ghost'}`}
                onMouseEnter={() => setHover(n.key)} onMouseLeave={() => setHover(focus || null)} onClick={() => router.push(n.href)}>
                <circle cx={n.x} cy={n.y} r={r} fill={st.color} />
                {(P.length <= 30 || hover === n.key || nbr.has(n.key) || (deg[n.key] || 0) >= 3) && (
                  <text x={n.x} y={n.y + r + 13} textAnchor="middle" className="nlabel">{n.title.length > 28 ? n.title.slice(0, 27) + '…' : n.title}</text>
                )}
              </g>
            );
          })}
        </svg>
        {hover && pos[hover] && (
          <div className="mapinfo">
            <b><SubjectIcon slug={pos[hover].subject} size={18} className="inl" />{pos[hover].title}</b>
            <span className="muted small">{pos[hover].subjectName}</span>
            {hoverEdges.slice(0, 6).map((e, i) => {
              const other = e.a === hover ? e.b : e.a;
              return <p key={i} className="small"><b>↔ {pos[other]?.title || other}</b>{e.reasons[0] ? `: ${e.reasons[0].text}` : ''}</p>;
            })}
            {!hoverEdges.length && <p className="small muted">No links yet.</p>}
          </div>
        )}
      </div>
      <div className="legendrow">
        {graph.subjects.map(s => { const st = subjectStyle(s.slug); return <Link key={s.slug} href={`/subject/${s.slug}`} className="chip" style={{ background: st.hex, color: '#fff' }}><SubjectIcon slug={st.slug} size={18} className="inl" />{s.name}</Link>; })}
      </div>
    </div>
  );
}
