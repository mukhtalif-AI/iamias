'use client';
import { SITE_NAME } from '../lib/siteMode';
import { useEffect, useState } from 'react';
import { usePlacement } from '../lib/placementStore';
import WeakChip from './WeakChip';
import Link from 'next/link';
import { useProgress, useCards, useGame, today, addDays, levelOf, rankOf, streakOf, DAILY_GOAL } from '../lib/progress';
import { PriorityBadge } from './Badges';
import Ring from './Ring';
import { Card, Grid, Section, Tabs, Badge, PriorityTag, Row, PageHead } from './ui';
import { LockHistory } from './ForceLock';
import { splitByExam, mainsChapters, isPrelimsGS, isCsat, paperName } from '../lib/examMap';
import { subjectStyle } from '../lib/subjectStyle';
import { SubjectIcon, Icon } from './Icon';
import { useTarget, examFor } from '../lib/target';

function daysTo(iso) {
  if (!iso) return null;
  return Math.round((new Date(iso + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 86400000);
}
function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Burning the midnight oil' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function Heatmap({ days }) {
  const weeks = 16;
  const end = today();
  const start = addDays(end, -(weeks * 7 - 1) - new Date(end + 'T00:00:00').getDay());
  const cells = [];
  for (let d = start; d <= end; d = addDays(d, 1)) cells.push(d);
  const lvl = x => (!x ? 0 : x < 30 ? 1 : x < DAILY_GOAL ? 2 : x < DAILY_GOAL * 2 ? 3 : 4);
  return (
    <div className="heat" title="Daily XP, last 16 weeks">
      {cells.map(d => <i key={d} className={`h${lvl(days?.[d])}`} title={`${d}: ${days?.[d] || 0} XP`} />)}
    </div>
  );
}

export default function Dashboard({ data, seed }) {
  const [progLocal] = useProgress();
  const prog = progLocal ?? seed?.progress ?? null;
  const [cards] = useCards();
  const gameLocal = useGame();
  const game = gameLocal ?? seed?.game ?? null;
  const p = prog || {};
  const g = game || {};
  const { subjects } = data;
  const target = useTarget();
  const exam = examFor(data.exam, target);
  const allTopics = subjects.flatMap(s => s.topics.map(t => ({ ...t, subjectName: s.name })));
  const written = allTopics.filter(t => t.written);
  const stateOf = t => p[`${t.subject}/${t.id}`]?.state || 'todo';
  const studied = allTopics.filter(t => stateOf(t) !== 'todo');
  const nextUp = written.filter(t => stateOf(t) === 'todo').slice(0, 4);
  const revisit = allTopics
    .filter(t => ['read', 'revised'].includes(stateOf(t)) && (p[`${t.subject}/${t.id}`]?.updated || '') <= addDays(today(), -7))
    .slice(0, 4);
  const dueCards = cards ? Object.values(cards).filter(c => c.due && c.due <= today()).length : 0;

  const L = levelOf(g.xp || 0);
  const todayXp = g.days?.[today()] || 0;
  const log = g.log?.date === today() ? g.log : {};
  const streak = streakOf(g.days);
  const pre = daysTo(exam.prelims), mains = daysTo(exam.mains_start);

  const placementLocal = usePlacement();
  const placement = placementLocal === undefined && seed ? seed.placement : placementLocal;
  const mission = [
    { icon: 'cards', label: 'Review 10 flashcards', n: log.cards || 0, goal: 10, href: '/practice?mode=cards' },
    { icon: 'puzzle', label: 'Rebuild 2 causation chains', n: log.chains || 0, goal: 2, href: '/practice?mode=chains' },
    { icon: 'bolt', label: 'Get 8 blanks right', n: log.cloze || 0, goal: 8, href: '/practice?mode=cloze' },
    { icon: 'learn', label: nextUp[0] ? `Study: ${nextUp[0].title}` : 'Study one new topic', n: log.read || 0, goal: 1, href: nextUp[0] ? `/topic/${nextUp[0].subject}/${nextUp[0].id}` : '/' },
  ];
  const missionDone = mission.filter(m => m.n >= m.goal).length;

  return (
    <div className="page">
      <PageHead icon={<Icon name="chart" size={30} />} title="Your progress"
        lead={<>{pre != null && <><b>{pre} days</b> to Prelims {exam.year}{exam.approx ? " (expected)" : ""}{mains != null && <>, {mains} to Mains</>}. </>}{studied.length ? <>You have studied <b>{studied.length}</b> of {written.length} chapters.</> : <>Your streak shows up after your first lesson.</>}</>}
        actions={!studied.length ? <Link className="btn primary" href="/">Start your first lesson</Link> : null} />
      {data.error && <p className="warn">{data.error}</p>}
      {(studied.length > 0 || (g.xp || 0) > 0) && <>
      <section className="hero2 statsonly">
        <div className="herostats">
          <div className="hs">
            <Ring pct={L.pct} size={78} stroke={8} color="var(--accent2)"><b>{L.level}</b><small>level</small></Ring>
            <span><b>{rankOf(L.level)}</b><small>{g.xp || 0} XP · {L.need - L.into} to next</small></span>
          </div>
          <div className="hs">
            <Ring pct={todayXp / DAILY_GOAL} size={78} stroke={8} color="var(--accent)"><b>{todayXp}</b><small>/{DAILY_GOAL}</small></Ring>
            <span><b>Today&apos;s XP</b><small>{todayXp >= DAILY_GOAL ? 'Goal done' : `${DAILY_GOAL - todayXp} to go`}</small></span>
          </div>
          <div className="hs flamebox">
            <span className={`bigflame ${streak ? 'lit' : ''}`}><Icon name="streak" size={34} /></span>
            <span><b>{streak} day{streak === 1 ? '' : 's'}</b><small>streak</small></span>
          </div>
        </div>
      </section>
      <div className="twocol">
        <section className="panel mission">
          <h2><span><Icon name="placement" /> Today&apos;s mission</span> <span className="sr-only">. </span><span className="muted small">{missionDone}/{mission.length}</span></h2>
          {mission.map(m => {
            const ok = m.n >= m.goal;
            return (
              <Link key={m.label} href={m.href} className={`mrow ${ok ? 'ok' : ''}`}>
                <span className="micon"><Icon name={ok ? 'check' : m.icon} size={20} /></span>
                <span className="mlabel">{m.label}<i className="mbar"><b style={{ width: `${Math.min(1, m.n / m.goal) * 100}%` }} /></i></span>
                <span className="small muted">{Math.min(m.n, m.goal)}/{m.goal}</span>
              </Link>
            );
          })}
          <p className="small muted">{cards ? `${dueCards} flashcard${dueCards === 1 ? '' : 's'} you've seen before are due today.` : ''}</p>
        </section>
        <section className="panel">
          <h2><Icon name="calendar" /> Your consistency</h2>
          <Heatmap days={g.days} />
          <div className="heatlegend small muted">Less <i className="h0" /><i className="h1" /><i className="h2" /><i className="h3" /><i className="h4" /> More</div>
          {revisit.length > 0 && <>
            <h3 className="mt"><Icon name="repeat" /> Fading from memory</h3>
            <ul className="tlist">{revisit.map(t => <li key={t.subject + t.id}><Link href={`/topic/${t.subject}/${t.id}`}>{t.title}</Link> <span className="muted small">· {t.subjectName}</span></li>)}</ul>
          </>}
          {nextUp.length > 1 && <>
            <h3 className="mt"><Icon name="learn" /> Up next</h3>
            <ul className="tlist">{nextUp.slice(1).map(t => <li key={t.subject + t.id}><Link href={`/topic/${t.subject}/${t.id}`}>{t.title}</Link> <span className="muted small">· {t.subjectName}</span></li>)}</ul>
          </>}
        </section>
      </div>

      </>}
      <HubCards items={PROGRESS_HUB} />
      <LockHistory />
    </div>
  );
}

// Hub cards: the places that used to sit in the header's "More" menu.
export const PROGRESS_HUB = [
  ['/weak', 'weak', 'Weak spots', 'Questions you got wrong, asked again in a new way'],
  ['/doubts', 'doubt', 'My doubts', 'Things you saved while reading, to clear later'],
  ['/notes', 'notes', 'My notes', 'Everything you wrote, page by page'],
  ['/syllabus', 'syllabus', 'Syllabus tracker', 'Every line of the syllabus and how much you have covered'],
  ['/placement', 'placement', 'Level test', 'A short Prelims-style test per subject'],
  ['/settings', 'settings', 'Settings', 'Text size and backups of your progress'],
];
export function HubCards({ items }) {
  return (
    <Grid className="hubgrid">{items.map(([href, icon, title, sub]) => (
      <Card key={href} href={href} className="hubcard"><span className="hub-ic"><Icon name={icon} size={22} /></span><span><b>{title}</b><small>{sub}</small></span></Card>
    ))}</Grid>
  );
}

// Subject grid for Today and /subjects.
export function SubjectsSection({ data, seed }) {
  const [progLocal] = useProgress();
  const p = progLocal ?? seed?.progress ?? {};
  const stateOf = t => p?.[`${t.subject}/${t.id}`]?.state || 'todo';
  return <ExamGrid subjects={data.subjects} stateOf={stateOf} />;
}

// Subjects split by exam: Prelims (GS by weightage, then CSAT) or Mains (one block per paper). Built on the design engine.
function SubjectCard({ s, stateOf, paper }) {
  // One accent and one number (UX review): icon, name, one plain line, one thin progress bar.
  const topics = (paper ? mainsChapters(s) : s.topics).filter(t => t.written);
  const n = topics.length || 1;
  const done = topics.filter(t => stateOf(t) !== 'todo').length;
  const st = subjectStyle(s.slug);
  const shared = paper && isPrelimsGS(s);
  const qs = s.avg_questions_2015_2026;
  const line = paper
    ? (shared ? `${topics.length} chapter${topics.length === 1 ? '' : 's'} for ${paperName(paper)}` : `${topics.length} chapter${topics.length === 1 ? '' : 's'}`)
    : qs != null ? `About ${Math.round(qs)} question${Math.round(qs) === 1 ? '' : 's'} a year` : isCsat(s) ? 'Qualifying paper: 66 of 200 to pass' : 'Often asked';
  return (
    <Card color={st.color} href={shared ? `/subject/${s.slug}?paper=${paper}` : `/subject/${s.slug}`} className="subjcard calm">
      <Row gap="var(--s-3)" className="nowrap">
        <SubjectIcon slug={st.slug} size={42} />
        <div className="grow"><h3 className="ui-card-title">{s.name}{!paper && s.priority === 'must' && <Badge tone="sc">Must do</Badge>}</h3>
          <p className="ui-card-sub">{line}</p>
        </div>
      </Row>
      {topics.length ? <>
        <div className="sc-bar" aria-hidden><b style={{ width: `${Math.round((done / n) * 100)}%`, background: st.color }} /></div>
        <p className="sc-count">{done} of {topics.length} chapters done</p>
      </> : <p className="sc-count">Chapters being written</p>}
    </Card>
  );
}

function ExamGrid({ subjects, stateOf }) {
  const [view, setView] = useState('prelims');
  useEffect(() => { try { const v = localStorage.getItem('upsc.exam.view'); if (v === 'mains' || v === 'prelims') setView(v); } catch {} }, []);
  const pick = v => { setView(v); try { localStorage.setItem('upsc.exam.view', v); } catch {} };
  const ex = splitByExam(subjects);
  const pct = list => { const ts = list.flat(); return ts.length ? Math.round(ts.filter(t => stateOf(t) !== 'todo').length / ts.length * 100) : 0; };
  const pre = pct([...ex.prelims, ...ex.csat].map(s => s.topics));
  const mainsTopics = new Map(); ex.mains.forEach(p => p.items.forEach(({ subject: s }) => (isPrelimsGS(s) ? mainsChapters(s) : s.topics).forEach(t => mainsTopics.set(s.slug + '/' + t.id, t))));
  const mai = pct([[...mainsTopics.values()]]);
  return (
    <div className="examgrid">
      <Section title="Your subjects" actions={<Tabs label="Exam stage" value={view} items={[{ id: 'prelims', label: 'Prelims', note: ` ${pre}%`, onClick: () => pick('prelims') }, { id: 'mains', label: 'Mains', note: ` ${mai}%`, onClick: () => pick('mains') }]} />} />
      {view === 'prelims' ? <>
        <Section title="Prelims · GS Paper 1" note="ordered by how many questions each subject gets"><Grid>{ex.prelims.map(s => <SubjectCard key={s.slug} s={s} stateOf={stateOf} />)}</Grid></Section>
        {ex.csat.length > 0 && <Section title="Prelims · Paper 2 (CSAT)" note="qualifying, you need 66 of 200"><Grid>{ex.csat.map(s => <SubjectCard key={s.slug} s={s} stateOf={stateOf} />)}</Grid></Section>}
      </> : ex.mains.map(p => (
        <Section key={p.id} title={paperName(p.id)} note={p.blurb}><Grid>{p.items.map(({ subject: s }) => <SubjectCard key={s.slug} s={s} stateOf={stateOf} paper={p.id} />)}</Grid></Section>
      ))}
    </div>
  );
}
