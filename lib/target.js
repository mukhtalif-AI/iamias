'use client';
// The student's target attempt year (2027, 2028, ...). Asked once on Today, editable in Settings.
// Stored in upsc.target.v1 so it syncs with progress (per account on the public site). Unset = the next exam.
import { useEffect, useState } from 'react';

const KEY = 'upsc.target.v1';
const EVT = 'upsc-target-change';

export function readTarget() { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && +v.year ? +v.year : null; } catch { return null; } }
export function setTarget(year) {
  try { localStorage.setItem(KEY, JSON.stringify({ year: +year, ts: Date.now() })); } catch {}
  window.dispatchEvent(new Event(EVT));
}
// undefined while loading, null when never chosen, else the year
export function useTarget() {
  const [y, setY] = useState(undefined);
  useEffect(() => { const r = () => setY(readTarget()); r(); window.addEventListener(EVT, r); window.addEventListener('storage', r); return () => { window.removeEventListener(EVT, r); window.removeEventListener('storage', r); }; }, []);
  return y;
}
// Exam dates for a target year. The notes' subjects.json carries the next exam's dates;
// later years reuse the same days of the year, marked approximate until UPSC publishes its calendar.
export function examFor(exam = {}, year) {
  const base = exam.prelims ? +exam.prelims.slice(0, 4) : null;
  if (!base || !year || +year === base) return { ...exam, year: base || year, approx: false };
  const shift = d => (d ? String(+d.slice(0, 4) + (+year - base)) + d.slice(4) : d);
  return { ...exam, prelims: shift(exam.prelims), mains_start: shift(exam.mains_start), year: +year, approx: true };
}
export const baseYear = exam => (exam?.prelims ? +exam.prelims.slice(0, 4) : 2027);
export const yearChoices = exam => { const b = baseYear(exam); return [b, b + 1, b + 2, b + 3]; };
