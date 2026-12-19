// Label placement for every SVG diagram on the site (money machine, maps, graphs).
// One rule set, so a fix here fixes every picture:
//   - a label never sits on top of another label, a box, or a line;
//   - edge labels sit beside their line, never on it;
//   - each label gets a halo box (drawn by <Label/>), so a crossing line can't eat it;
//   - a label that has nowhere clean to go is dropped (unless `must`), never jammed in.
// Pure functions, used on the server, in the browser and by scripts/check-diagrams.mjs.

export const CHAR_W = 0.6;           // average glyph width / font size (UI sans, bold-ish; errs wide)
export const PAD = 4;                // halo padding around the text, in diagram units

export function textWidth(text, size) { return String(text).length * size * CHAR_W; }

// Box (x0,y0,x1,y1) of a label whose text baseline sits at (x,y).
export function labelBox(text, size, x, y, anchor = 'middle', pad = PAD) {
  const w = textWidth(text, size);
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return { x0: left - pad, y0: y - size * 0.8 - pad, x1: left + w + pad, y1: y + size * 0.25 + pad };
}

export const boxesHit = (a, b, gap = 0) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 + gap && b.y0 < a.y1 + gap;

function segHitsBox([x1, y1, x2, y2], b) {
  // Liang–Barsky clip: does the segment pass through the box?
  let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1;
  const p = [-dx, dx, -dy, dy], q = [x1 - b.x0, b.x1 - x1, y1 - b.y0, b.y1 - y1];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return false; continue; }
    const r = q[i] / p[i];
    if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

// A quadratic curve as a few straight pieces, for hit tests.
export function curveSegments(x1, y1, cx, cy, x2, y2, n = 12) {
  const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; pts.push([u * u * x1 + 2 * u * t * cx + t * t * x2, u * u * y1 + 2 * u * t * cy + t * t * y2]); }
  return pts.slice(1).map((p, i) => [pts[i][0], pts[i][1], p[0], p[1]]);
}

export function pointOnCurve(x1, y1, cx, cy, x2, y2, t) {
  const u = 1 - t;
  const x = u * u * x1 + 2 * u * t * cx + t * t * x2, y = u * u * y1 + 2 * u * t * cy + t * t * y2;
  const tx = 2 * u * (cx - x1) + 2 * t * (x2 - cx), ty = 2 * u * (cy - y1) + 2 * t * (y2 - cy);
  const l = Math.hypot(tx, ty) || 1;
  return { x, y, nx: -ty / l, ny: tx / l };
}

// Candidate spots for an edge label: along the curve, on either side, offset clear of the line.
export function edgeCandidates(text, size, curve, { ts = [0.5, 0.4, 0.6, 0.3, 0.7, 0.22, 0.78], side = 0 } = {}) {
  const [x1, y1, cx, cy, x2, y2] = curve;
  const w = textWidth(text, size), h = size * 1.05 + PAD * 2;
  const out = [];
  for (const t of ts) {
    const p = pointOnCurve(x1, y1, cx, cy, x2, y2, t);
    for (const s of side ? [side, -side] : [1, -1]) {
      // distance from line to the label centre so the box just clears the line
      const off = Math.abs(p.nx) * (w / 2 + PAD) + Math.abs(p.ny) * (h / 2) + 5;
      const mx = p.x + p.nx * off * s, my = p.y + p.ny * off * s;
      out.push({ x: mx, y: my + size * 0.3, anchor: 'middle' });
    }
  }
  return out;
}

// Candidate spots for a label next to a point (map pins, graph nodes).
export function pointCandidates(x, y, r, size) {
  const g = r + 5;
  return [
    { x: x + g, y: y + size * 0.32, anchor: 'start' }, { x: x - g, y: y + size * 0.32, anchor: 'end' },
    { x, y: y - g - 2, anchor: 'middle' }, { x, y: y + g + size * 0.8, anchor: 'middle' },
    { x: x + g * 0.8, y: y - g * 0.7, anchor: 'start' }, { x: x - g * 0.8, y: y - g * 0.7, anchor: 'end' },
    { x: x + g * 0.8, y: y + g + size * 0.6, anchor: 'start' }, { x: x - g * 0.8, y: y + g + size * 0.6, anchor: 'end' },
  ];
}

// labels: [{ id, text, size, cands: [{x,y,anchor}], must?, own?: segments of its own line (ignored) }]
// world:  { boxes: [{x0,y0,x1,y1}], segments: [[x1,y1,x2,y2,ownerId?]], bounds?: {x0,y0,x1,y1} }
// Returns { [id]: { x, y, anchor, box, clash } }; dropped labels are absent.
export function placeLabels(labels, world = {}) {
  const boxes = [...(world.boxes || [])], segs = world.segments || [], B = world.bounds;
  const out = {};
  for (const L of labels) {
    let best = null;
    for (let i = 0; i < L.cands.length; i++) {
      const c = L.cands[i], box = labelBox(L.text, L.size, c.x, c.y, c.anchor);
      let cost = 0;
      if (B && (box.x0 < B.x0 || box.y0 < B.y0 || box.x1 > B.x1 || box.y1 > B.y1)) cost += 50;
      for (const b of boxes) if (boxesHit(box, b, 2)) cost += 100;
      for (const s of segs) if (segHitsBox(s, box)) cost += s[4] === L.id ? 30 : 10;
      cost += i * 0.01; // prefer earlier (better) spots
      if (!best || cost < best.cost) best = { ...c, box, cost };
      if (cost < 1) break;
    }
    if (!best) continue;
    if (best.cost >= 1 && !L.must) continue;
    out[L.id] = { x: best.x, y: best.y, anchor: best.anchor, box: best.box, clash: best.cost >= 1 };
    boxes.push(best.box);
  }
  return out;
}

// Audit a finished picture: which label boxes touch another label, a box or a line?
export function auditLabels(placed, world = {}) {
  const ids = Object.keys(placed), bad = [];
  for (let i = 0; i < ids.length; i++) {
    const a = placed[ids[i]].box;
    for (let j = i + 1; j < ids.length; j++) if (boxesHit(a, placed[ids[j]].box)) bad.push(`${ids[i]} overlaps label ${ids[j]}`);
    (world.boxes || []).forEach((b, k) => { if (boxesHit(a, b)) bad.push(`${ids[i]} overlaps box ${b.id ?? k}`); });
    (world.segments || []).forEach(s => { if (segHitsBox(s, a)) bad.push(`${ids[i]} sits on line ${s[4] ?? ''}`.trim()); });
  }
  return [...new Set(bad)];
}
