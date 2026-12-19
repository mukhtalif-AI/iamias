'use client';
// "You are here" bar for history chapters. It stays under the header while you
// read; the marker follows the year of the paragraph on screen, shows which age
// that year belongs to, and what else was happening at the same time.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { fmtYear, fmtRange } from '../lib/years';
import { Icon } from './Icon';

const pct = (y, [a, b]) => Math.max(0, Math.min(100, ((y - a) / (b - a)) * 100));

export default function EraRail({ era, chapterId }) {
  const ch = era.chapters.find(c => c.id === chapterId);
  // the rail shows the ages this chapter touches (plus one each side), not all 400 years
  const near = (() => {
    if (!ch || ch.from == null) return era.span;
    const idx = era.ages.map((a, i) => (a.to > ch.from && a.from < ch.to ? i : -1)).filter(i => i >= 0);
    if (!idx.length) return era.span; // chapter outside every age (e.g. 1972-2025 in an older era): show the whole line
    const lo = era.ages[Math.max(0, Math.min(...idx) - 1)], hi = era.ages[Math.min(era.ages.length - 1, Math.max(...idx) + 1)];
    return [lo.from, hi.to];
  })();
  const span = near;
  const width = era.span[1] - era.span[0];
  const lo = era.span[0] - width * 0.05;
  const win = Math.max(2, Math.round(width / 200));
  const slack = Math.max(15, Math.round(width / 40));
  const [year, setYear] = useState(ch?.from ?? era.span[0]);
  const last = useRef(null);
  useEffect(() => {
    let raf = 0, timer = 0, pending = null;
    // One year per paragraph / list item: the first year it mentions. Reading
    // position = the block crossing 35% of the screen. A new year is only
    // committed after it has been stable for a moment, so the bar never flickers.
    let blocks = [];
    const collect = () => {
      const seen = new Map();
      for (const el of document.querySelectorAll('.topicmain .yr')) {
        if (!el.dataset.y) continue;
        const y = +el.dataset.y;
        if (y < lo || y > era.span[1]) continue;
        if (ch && ch.from != null && (y < ch.from - slack || y > ch.to + slack)) continue; // stray back-references don't yank the bar
        const blk = el.closest('p, li, tr, h2, h3, h4, blockquote') || el.parentElement;
        if (/asked|\(20[12]\d\)/i.test(blk.textContent.slice(0, 160)) && y >= 2010) continue;
        if (!seen.has(blk)) seen.set(blk, { blk, el, y });
      }
      blocks = [...seen.values()];
    };
    collect();
    const commit = c => {
      if (last.current && last.current !== c?.el) last.current.classList.remove('yr-here');
      if (c) { c.el.classList.add('yr-here'); last.current = c.el; setYear(c.y); }
    };
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const line = window.innerHeight * 0.35;
        let pick = null;
        for (const c of blocks) { if (c.blk.getBoundingClientRect().top < line) pick = c; else break; }
        if (!pick || pick === pending) return;
        pending = pick;
        clearTimeout(timer);
        timer = setTimeout(() => commit(pending), 140);
      });
    };
    // deep link: /topic/...?y=1920 scrolls to the first mention of that year
    const want = new URLSearchParams(location.search).get('y');
    if (want) {
      const c = blocks.find(x => String(x.y) === want) || [...document.querySelectorAll('.topicmain .yr')].map(el => ({ el })).find(x => x.el.dataset.y === want);
      if (c) setTimeout(() => { c.el.scrollIntoView({ block: 'center' }); c.el.classList.add('yr-flash'); }, 300);
    }
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf); clearTimeout(timer); };
  }, [era.span, lo]);

  const age = era.ages.find(a => year >= a.from && year < a.to) || (year < era.span[0] ? era.ages[0] : era.ages[era.ages.length - 1]);
  const meanwhile = era.events
    .filter(e => e.chapter !== chapterId && Math.abs(e.year - year) <= win && e.weight >= 2)
    .sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year))
    .slice(0, 1);

  return (
    <div className="erarail" role="navigation" aria-label="Where this is in time">
      <div className="er-here">
        <span className="er-kicker"><Icon name="map" /> You are here</span>
        <b className="er-year">{fmtYear(year)}</b>
        <span className="er-age">{age?.name}</span>
      </div>
      <Link className="er-axis" href={`/era/${era.slug}?y=${year}`} title="Open the whole timeline">
        {era.ages.filter(a => a.to > span[0] && a.from < span[1]).map((a, i) => (
          <span key={a.id} className={`er-age-band ${a === age ? 'on' : ''} ${i % 2 ? 'alt' : ''}`} style={{ left: `${pct(a.from, span)}%`, width: `${pct(a.to, span) - pct(a.from, span)}%` }} title={`${a.name} (${fmtRange(a.from, a.to)})`}><i>{a.name}</i></span>
        ))}
        {ch && ch.from != null && <span className="er-chapter" style={{ left: `${pct(ch.from, span)}%`, width: `${Math.max(1, pct(ch.to, span) - pct(ch.from, span))}%` }} />}
        <span className="er-marker" style={{ left: `${pct(year, span)}%` }} />
        <span className="er-tick l">{fmtYear(span[0])}</span><span className="er-tick r">{fmtYear(span[1])}</span>
      </Link>
      <div className="er-meanwhile">
        {meanwhile.length > 0 ? <>
          <span className="er-kicker">Meanwhile</span>
          {meanwhile.map(e => <Link key={e.id} href={`/topic/${era.slug}/${e.chapter}?y=${e.year}`} title={e.text}><b>{fmtYear(e.year)}</b> {e.label.length > 34 ? e.label.slice(0, 33) + '…' : e.label}</Link>)}
        </> : <span className="er-kicker">{age && fmtRange(age.from, age.to)}: {age?.line?.split(/[,:;]/)[0]}</span>}
      </div>
    </div>
  );
}
