'use client';
import { BIG } from '../lib/bigPicture';
import Link from 'next/link';
import { useProgress, STUDY_STATES } from '../lib/progress';
import Ring from './Ring';
import PyqCard from './PyqCard';
import { subjectStyle } from '../lib/subjectStyle';
import { Page, PageHead, Section, Split, Panel, List, Item, Stat, Stats, Badge, PriorityTag, Tabs, Row } from './ui';
import { isPrelimsGS, papersOf, paperName, mainsChapters, examTag } from '../lib/examMap';
import { SubjectIcon, Icon } from './Icon';

// first sentence of the summary, or a clean cut at a word
const lead = t => { const m = (t || '').match(/^.{40,220}?[.!?](\s|$)/); return m ? m[0].trim() : (t || '').replace(/\s+\S*$/, '') + ((t || '').length > 180 ? '…' : ''); };
const short = t => (t.length > 38 ? t.slice(0, 36).replace(/[\s,]+\S*$/, '') + '…' : t);
const NEXT = { todo: 'read', read: 'revised', revised: 'confident', confident: 'todo' };

function YearBars({ byYear }) {
  const years = Object.keys(byYear).map(Number).sort();
  if (years.length < 2) return null;
  const max = Math.max(...Object.values(byYear));
  return (
    <div className="yearbars" aria-label="Prelims questions per year">
      {years.map(y => (
        <div key={y} className="yb" title={`${y}: ${byYear[y]} questions`}>
          <span className="ybn">{byYear[y]}</span>
          <i style={{ height: `${(byYear[y] / max) * 100}%` }} />
          <small>{String(y).slice(2)}</small>
        </div>
      ))}
    </div>
  );
}

export default function SubjectView({ subject: s, introHtml, pyq, hasEra, paper: paperIn }) {
  const [prog, setTopic] = useProgress();
  const p = prog || {};
  const st = subjectStyle(s.slug);
  const stateOf = t => p[`${s.slug}/${t.id}`]?.state || 'todo';
  const label = id => STUDY_STATES.find(x => x.id === id)?.label || 'Not studied';
  const shared = isPrelimsGS(s), papers = shared ? papersOf(s.slug) : [];
  const paper = papers.includes(paperIn) ? paperIn : null;
  const allWritten = s.topics.filter(t => t.written);
  const written = paper ? mainsChapters({ topics: allWritten }) : allWritten;
  const pending = s.topics.filter(t => !t.written);
  const studied = written.filter(t => stateOf(t) !== 'todo').length;
  const nextUp = written.find(t => stateOf(t) === 'todo');
  const n = written.length || 1;

  const status = t => (stateOf(t) === 'todo' && !p[`${s.slug}/${t.id}`]?.passed
    ? <Link className="btn sm" href={`/topic/${s.slug}/${t.id}`}>Read</Link>
    : <button className={`btn sm statusbtn st-${stateOf(t)}`} title="Tap to move to the next stage" onClick={() => setTopic(`${s.slug}/${t.id}`, { state: NEXT[stateOf(t)] })}>{stateOf(t) === 'confident' ? '✓ ' : ''}{label(stateOf(t))}</button>);

  return (
    <Page color={st.color}>
      <PageHead
        icon={<SubjectIcon slug={st.slug} size={64} />}
        kicker={<><Badge tone="sc">{paper ? paperName(paper) : examTag(s)}</Badge><PriorityTag p={s.priority} />{!paper && s.avg_questions_2015_2026 != null && <span>About {Math.round(s.avg_questions_2015_2026)} Prelims questions a year</span>}</>}
        title={s.name}
        lead={paper ? `The same chapters, read for ${paperName(paper)}: only those with a Mains angle, most asked first.` : null}
        actions={<>
          {nextUp && <Link className="btn primary startnext" href={`/topic/${s.slug}/${nextUp.id}${paper ? '#s-mains-angle' : ''}`}><span>{studied ? 'Continue' : 'Start'} with chapter {written.indexOf(nextUp) + 1}</span><small>{short(nextUp.title)}</small></Link>}
          {hasEra && <Link className="btn" href={`/era/${s.slug}`}><Icon name="timeline" /> Timeline</Link>}
          {BIG[s.slug] && <Link className="btn" href={`/structure/${s.slug}`}><Icon name={BIG[s.slug].icon} size={18} /> {BIG[s.slug].label}</Link>}
        </>}
      >
        {shared && papers.length > 0 && <Tabs label="Read this subject for" value={paper || 'prelims'} items={[{ id: 'prelims', label: 'Prelims', href: `/subject/${s.slug}` }, ...papers.map(id => ({ id, label: paperName(id), href: `/subject/${s.slug}?paper=${id}` }))]} />}
      </PageHead>

      <Split aside={<>
        <Panel title="Your progress">
          <Stats>
            <Stat visual={<Ring pct={studied / n} size={56} stroke={6} color={st.color}><b>{studied}</b></Ring>} label="Studied" sub={`of ${written.length} chapters`} />
          </Stats>
        </Panel>
        {!paper && pyq.total > 0 && (
          <Panel title="Past Prelims questions">
            {Object.keys(pyq.byYear).length > 1 && <YearBars byYear={pyq.byYear} />}
            {pyq.recent.length > 0 && <ul className="pyqmini">{pyq.recent.slice(0, 3).map(q => <PyqCard key={q.id} q={q} compact subjectName={s.name} />)}</ul>}
            <Link href={`/pyq/questions?subject=${s.slug}`} className="small">All {pyq.total} questions →</Link>
          </Panel>
        )}
        <Panel title="Practise this subject">
          <Row>
            <Link className="btn sm" href={`/practice?mode=chains&subject=${s.slug}`}><Icon name="puzzle" /> Chains</Link>
            <Link className="btn sm" href={`/practice?mode=cloze&subject=${s.slug}`}><Icon name="bolt" /> Blanks</Link>
            <Link className="btn sm" href={`/practice?mode=cards&subject=${s.slug}`}><Icon name="cards" /> Cards</Link>
          </Row>
        </Panel>
      </>}>
        <Section title={paper ? `Chapters for ${paperName(paper)}` : 'Chapters'} note={paper ? 'most asked in Mains first' : 'in study order'}>
          {!written.length && <p className="warn">No notes written for {s.name} yet. They appear here as soon as they are saved.</p>}
          <List>
            {written.map((t, i) => (
              <Item key={t.id} num={paper ? i + 1 : s.topics.indexOf(t) + 1} next={nextUp === t}
                title={t.title} href={`/topic/${s.slug}/${t.id}${paper ? '#s-mains-angle' : ''}`} line={lead(t.oneline)}
                meta={<>{nextUp === t && <Badge tone="sc">Up next</Badge>}{paper ? (t.mains_years > 0 && <span>Asked in Mains in {t.mains_years} year{t.mains_years === 1 ? '' : 's'}</span>) : t.pyq_years.length > 0 && <span>Prelims {t.pyq_years.join(', ')}</span>}</>}
                aside={status(t)} />
            ))}
          </List>
          {!paper && pending.length > 0 && (
            <details className="ui-fold">
              <summary>{pending.length} chapter{pending.length === 1 ? '' : 's'} still being written</summary>
              <List>{pending.map(t => <Item key={t.id} num={s.topics.indexOf(t) + 1} title={t.title} dim />)}</List>
            </details>
          )}
        </Section>
        {/* subject guide under the chapters, not in the sticky side column: Contents could not scroll into it there */}
        {introHtml && <details className="ui-fold subj-about"><summary>About this subject: reading order, how it fits together, Mains</summary><div className="md" dangerouslySetInnerHTML={{ __html: introHtml }} /></details>}
      </Split>
    </Page>
  );
}
