// A diagram label with a halo box behind it, so lines never run through the words.
// Position comes from lib/labelPlace.js (placeLabels).
export default function SvgLabel({ p, text, className = '', title }) {
  if (!p) return null;
  const b = p.box;
  return (
    <g className={`svl ${className}`}>
      <rect x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} rx={(b.y1 - b.y0) / 3} className="svl-bg" />
      <text x={p.x} y={p.y} textAnchor={p.anchor}>{title && <title>{title}</title>}{text}</text>
    </g>
  );
}
