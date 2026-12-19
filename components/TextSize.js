'use client';
// Reading text size: Aa cycles normal → bigger → biggest → smaller. Kept in this browser
// (upsc.textsize), applied before paint by the head script in app/layout.js.
import { useEffect, useState } from 'react';

export const SIZES = [{ v: 1, label: 'Normal' }, { v: 1.15, label: 'Bigger' }, { v: 1.3, label: 'Biggest' }, { v: 0.92, label: 'Smaller' }];
export function applyTextSize(v) {
  document.documentElement.style.setProperty('--read-scale', String(v));
  try { localStorage.setItem('upsc.textsize', String(v)); } catch {}
}

export default function TextSize() {
  const [v, setV] = useState(1);
  useEffect(() => { try { setV(+localStorage.getItem('upsc.textsize') || 1); } catch {} }, []);
  const i = Math.max(0, SIZES.findIndex(s => s.v === v)), next = SIZES[(i + 1) % SIZES.length];
  return (
    <button className="iconbtn textsize" onClick={() => { applyTextSize(next.v); setV(next.v); }}
      title={`Text size: ${SIZES[i].label}. Tap for ${next.label}`} aria-label={`Reading text size: ${SIZES[i].label}. Change to ${next.label}`}>
      <span aria-hidden>A<small>a</small></span>
    </button>
  );
}
