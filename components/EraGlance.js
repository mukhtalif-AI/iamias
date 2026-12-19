// "Before you read": this chapter on a mini timeline, inside its age, with what
// came just before and after. Server-rendered; no state.
import Link from 'next/link';
import { fmtYear, fmtRange } from '../lib/years';
import { Icon } from './Icon';

function spread(events, n) {
  const byYear = new Map();
  for (const e of events) if (e.weight >= 2 && !byYear.has(e.year)) byYear.set(e.year, e);
  const list = [...byYear.values()].sort((a, b) => a.year - b.year);
  if (list.length <= n) return list;
  const out = [];
  for (let i = 0; i < n; i++) out.push(list[Math.round((i * (list.length - 1)) / (n - 1))]);
  return [...new Set(out)];
}

export default function EraGlance({ era, chapterId }) {
  const ch = era.chapters.find(c => c.id === chapterId);
  if (!ch || ch.from == null) return null;
  const evs = spread(era.events.filter(e => e.chapter === chapterId && e.year >= ch.from && e.year <= ch.to), 8);
  if (evs.length < 3) return null;
  const ages = era.ages.filter(x => x.to > ch.from && x.from < ch.to);
  const sorted = [...era.chapters].filter(c => c.from != null).sort((x, y) => x.from - y.from || x.to - y.to);
  const k = sorted.findIndex(c => c.id === chapterId);
  const before = sorted[k - 1], after = sorted[k + 1];
  // equal spacing: the order is what matters, and labels never collide
  const pos = (y, i) => (evs.length === 1 ? 50 : (i / (evs.length - 1)) * 100);
  return (
    <section className="eraglance">
      <p className="eg-kicker"><Icon name="timeline" /> Before you read: picture the period first</p>
      <p className="eg-lead">This chapter runs <b>{fmtRange(ch.from, ch.to)}</b>, in {ages.map((x, i) => <span key={x.id}>{i > 0 && (i === ages.length - 1 ? ' and ' : ', ')}<b>{x.name}</b></span>)}. Skim the line below for 30 seconds: you only need the order, not the dates.</p>
      <ol className="eg-line">
        {evs.map((e, i) => (
          <li key={e.id} className={i % 2 ? 'down' : 'up'} style={{ left: `${pos(e.year, i)}%` }}>
            <a href={`?y=${e.year}`} title={e.text}><b>{fmtYear(e.year)}</b><span className="eg-short" aria-hidden>{e.label.length > 30 ? e.label.slice(0, 29) + '…' : e.label}</span><span className="eg-full">{e.label}</span></a>
          </li>
        ))}
      </ol>
      <p className="eg-around small">
        {before && <>Just before: <Link href={before.href}>{before.title}</Link>. </>}
        {after && <>Next: <Link href={after.href}>{after.title}</Link>. </>}
        <Link href={`/era/${era.slug}`}>See the whole era →</Link>
      </p>
    </section>
  );
}
