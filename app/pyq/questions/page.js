import { pageMeta } from '../../../lib/seo';
import Link from 'next/link';
import { loadQuestions, PYQ_SUBJECT_NAMES, canonSubject } from '../../../lib/pyq';
import { loadSubjectsJson } from '../../../lib/notes';
import PyqCard from '../../../components/PyqCard';
import { Icon } from '../../../components/Icon';

export const dynamic = 'force-dynamic';
export const metadata = pageMeta('UPSC Prelims previous year questions (PYQ) 2016-2026 by topic', 'UPSC Prelims previous year questions from 2016 to 2026, sorted by subject and topic, each linked to the free chapter that explains it.', '/pyq/questions');

const nice = s => String(s || '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());

export default async function Questions({ searchParams }) {
  const sp = await searchParams;
  const f = { exam: sp.exam || '', year: sp.year || '', paper: sp.paper || '', subject: canonSubject(sp.subject || '') || '', q: sp.q || '' };
  const page = Math.max(1, +(sp.page || 1));
  const all = await loadQuestions();
  const { subjects = [] } = await loadSubjectsJson();
  const subjName = s => subjects.find(x => x.slug === s)?.name || PYQ_SUBJECT_NAMES[s] || nice(s).replace(/\b[a-z]/g, c => c.toUpperCase());
  const terms = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  const match = (x, skip) =>
    (skip === 'exam' || !f.exam || x.exam === f.exam) &&
    (skip === 'year' || !f.year || String(x.year) === f.year) &&
    (skip === 'paper' || !f.paper || x.paper === f.paper) &&
    (skip === 'subject' || !f.subject || x.subject === f.subject) &&
    (!terms.length || terms.every(t => [x.question, ...(x.statements || []), ...Object.values(x.options || {}), x.topic || ''].join(' ').toLowerCase().includes(t)));
  const list = all.filter(x => match(x));
  const facet = key => {
    const c = {};
    for (const x of all) if (match(x, key) && x[key] != null && x[key] !== '') c[x[key]] = (c[x[key]] || 0) + 1;
    return c;
  };
  const href = o => '/pyq/questions?' + new URLSearchParams(Object.entries({ ...f, ...o }).filter(([, v]) => v)).toString();
  const per = 30, pages = Math.ceil(list.length / per);
  const shown = list.slice((page - 1) * per, page * per);

  const years = facet('year'), exams = facet('exam'), papers = facet('paper'), subs = facet('subject');
  const trend = {};
  for (const x of list) trend[x.year] = (trend[x.year] || 0) + 1;
  const tYears = Object.keys(trend).map(Number).sort();
  const tMax = Math.max(1, ...Object.values(trend));

  const Chips = ({ k, counts, sort, label = v => v }) => (
    <div className="chips">
      <Link className={`fchip ${!f[k] ? 'on' : ''}`} href={href({ [k]: '', page: '' })}>All</Link>
      {Object.entries(counts).sort(sort).map(([v, n]) => (
        <Link key={v} className={`fchip ${String(f[k]) === String(v) ? 'on' : ''}`} href={href({ [k]: String(f[k]) === String(v) ? '' : v, page: '' })}>{label(v)} <small>{n}</small></Link>
      ))}
    </div>
  );

  return (
    <div className="page wide">
      <p className="crumbs"><Link href="/pyq">PYQ papers</Link> / Questions</p>
      <div className="row wrap"><h1><Icon name="notes" /> Past questions</h1><span className="spacer" /><span className="muted">{all.length.toLocaleString()} questions from {new Set(all.map(x => x.source_file)).size} papers</span></div>
      {!all.length && <p className="warn">No question data yet. Read a paper on the <Link href="/pyq">PYQ papers</Link> page, or wait for the PYQ analysis to fill 05_PYQ/data.</p>}
      {all.length > 0 && (
        <div className="pqgrid">
          <aside className="pqfilters">
            <form action="/pyq/questions" className="bigsearch">
              {Object.entries(f).filter(([k, v]) => k !== 'q' && v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
              <label htmlFor="pq-q" className="bs-label">Search the questions</label>
              <input id="pq-q" name="q" defaultValue={f.q} placeholder="e.g. Governor" />
            </form>
            <h3>Exam</h3>
            <Chips k="exam" counts={exams} label={nice} />
            <h3>Year</h3>
            <Chips k="year" counts={years} sort={(a, b) => b[0] - a[0]} />
            <h3>Paper</h3>
            <Chips k="paper" counts={papers} sort={(a, b) => a[0].localeCompare(b[0])} />
            <h3>Subject or theme</h3>
            <Chips k="subject" counts={subs} sort={(a, b) => b[1] - a[1]} label={subjName} />
          </aside>
          <div>
            <div className="pqhead">
              <div>
                <b className="bignum">{list.length}</b> <span className="muted">question{list.length === 1 ? '' : 's'}{f.subject ? ` on ${subjName(f.subject)}` : ''}{f.q ? ` matching “${f.q}”` : ''}</span>
                {(f.exam || f.year || f.paper || f.subject || f.q) && <> · <Link href="/pyq/questions" className="small">clear filters</Link></>}
              </div>
              {tYears.length > 1 && (
                <div className="yearbars wide" title="How many of these questions each year">
                  {tYears.map(y => (
                    <Link key={y} href={href({ year: String(y) === f.year ? '' : String(y), page: '' })} className={`yb ${String(y) === f.year ? 'on' : ''}`} title={`${y}: ${trend[y]}`}>
                      <span className="ybn">{trend[y]}</span><i style={{ height: `${(trend[y] / tMax) * 100}%` }} /><small>{String(y).slice(2)}</small>
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <ul className="pyqlist">{shown.map(x => <PyqCard key={x.id || `${x.year}-${x.paper}-${x.q_no}`} q={x} subjectName={x.subject ? subjName(x.subject) : ''} />)}</ul>
            {pages > 1 && (
              <div className="pager">
                {page > 1 ? <Link className="pagebtn" href={href({ page: page - 1 })}>← Previous</Link> : <span />}
                <span className="muted">Page {page} of {pages}</span>
                {page < pages ? <Link className="pagebtn right" href={href({ page: page + 1 })}>Next →</Link> : <span />}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
