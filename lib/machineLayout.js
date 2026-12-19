// Geometry of the economy money machine (data/economy-machine.json), shared by the
// big /structure/economy diagram and the small one on the story board.
import { curveSegments, edgeCandidates, placeLabels } from './labelPlace';

function edgePoint(n, tx, ty, nw, nh) {
  const dx = tx - n.x, dy = ty - n.y;
  const s = Math.max(Math.abs(dx) / (nw / 2 + 6), Math.abs(dy) / (nh / 2 + 6)) || 1;
  return [n.x + dx / s, n.y + dy / s];
}

// Two pipes between the same pair (wages one way, spending the other) bow apart, never share a line.
export function machineLayout(map, { nw, nh, size, show = () => true, bendScale = 1, bounds: B, must = true, rank = () => 0 }) {
  const nodes = Object.fromEntries(map.nodes.map(n => [n.id, n]));
  const pairCount = {};
  map.flows.forEach(f => { const k = [f.from, f.to].sort().join('|'); pairCount[k] = (pairCount[k] || 0) + 1; });
  const curves = {};
  const right = Math.max(...map.nodes.map(n => n.x)) + nw / 2 + 28;
  for (const f of map.flows) {
    const a = nodes[f.from], b = nodes[f.to]; if (!a || !b) continue;
    if (f.via === 'right') {
      // Round the outside of the picture instead of cutting through a box on the way.
      const [x1, y1] = edgePoint(a, right, a.y, nw, nh), [x2, y2] = edgePoint(b, right, b.y, nw, nh);
      const vy = (y1 + y2) / 2;
      const parts = [[x1, y1, right, y1, right, vy], [right, vy, right, y2, x2, y2]];
      curves[f.id] = { parts, c: parts[0], d: `M${x1},${y1} Q${right},${y1} ${right},${vy} Q${right},${y2} ${x2},${y2}` };
      continue;
    }
    let bend = (f.bend || 0) * bendScale;
    if (!bend && pairCount[[f.from, f.to].sort().join('|')] > 1) bend = 45 * bendScale;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const cx = mx + (-dy / len) * bend, cy = my + (dx / len) * bend;
    const [x1, y1] = edgePoint(a, cx, cy, nw, nh), [x2, y2] = edgePoint(b, cx, cy, nw, nh);
    curves[f.id] = { parts: [[x1, y1, cx, cy, x2, y2]], c: [x1, y1, cx, cy, x2, y2], d: `M${x1},${y1} Q${cx},${cy} ${x2},${y2}` };
  }
  const boxes = map.nodes.map(n => ({ id: n.id, x0: n.x - nw / 2, y0: n.y - nh / 2, x1: n.x + nw / 2, y1: n.y + nh / 2 }));
  const segments = Object.entries(curves).flatMap(([id, c]) => c.parts.flatMap(q => curveSegments(...q).map(s => [...s, id])));
  const wanted = map.flows.filter(f => curves[f.id] && show(f));
  // Pin preferred spot (data `at`) first; shorter pipes first, they have less room.
  const order = wanted.map(f => {
    const c = curves[f.id].c, ts = [f.at ?? 0.5, 0.5, 0.4, 0.6, 0.3, 0.7, 0.22, 0.78].filter((t, i, a) => a.indexOf(t) === i);
    return { id: f.id, text: f.label, size, must, len: Math.hypot(c[4] - c[0], c[5] - c[1]), cands: edgeCandidates(f.label, size, c, { ts }) };
  }).sort((a, b) => rank(a.id) - rank(b.id) || a.len - b.len);
  const xs = map.nodes.map(n => n.x), ys = map.nodes.map(n => n.y);
  const bounds = B || { x0: Math.min(...xs) - nw, y0: Math.min(...ys) - nh * 1.5, x1: Math.max(...xs) + nw, y1: Math.max(...ys) + nh * 1.5 };
  const labels = placeLabels(order, { boxes, segments, bounds });
  const xs2 = Object.values(curves).flatMap(c => c.parts.flatMap(q => [q[0], q[2], q[4]]));
  return { nodes, curves, boxes, segments, labels, maxX: Math.max(...xs2, ...boxes.map(b => b.x1)) };
}
