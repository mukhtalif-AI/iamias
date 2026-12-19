'use client';
import { planToday, warmUpFrom } from '../lib/mentorEngine';
// "Today's plan" from the mentor: warm-up on what you've already learned,
// the next new lesson in syllabus order, and one topic that is due for revision.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useProgress, today, addDays } from '../lib/progress';
import { subjectStyle } from '../lib/subjectStyle';
import ClozeQuiz from './ClozeQuiz';
import { ForceFinishButton, LockHistory } from './ForceLock';
import { useWeak, dueItems, openItems } from '../lib/weak';
import { usePlacement } from '../lib/placementStore';
import { LEVELS } from '../lib/placementEngine';
import { Page, PageHead, Tabs } from './ui';
import { SubjectIcon, Icon } from './Icon';
import { SITE_NAME } from '../lib/siteMode';
import TryIt from './TryIt';
import TargetPicker from './TargetPicker';
import { useTarget, examFor } from '../lib/target';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function MentorPlan({ path: allPath, pending, exam: baseExam, seed, demo, children }) {
  const target = useTarget();
  const exam = examFor(baseExam, target);
  const [progLocal] = useProgress();
  // until this browser's copy is read, draw from the synced copy the server sent (first paint without JS)
  const prog = progLocal ?? seed?.progress ?? null;
  // Prelims or Mains: the same switch as the dashboard grid (remembered in upsc.exam.view)
  const [stage, setStage] = useState('prelims');
  useEffect(() => { try { const v = localStorage.getItem('upsc.exam.view'); if (v === 'mains' || v === 'prelims') setStage(v); } catch {} }, []);
  const pickStage = v => { setStage(v); try { localStorage.setItem('upsc.exam.view', v); } catch {} };
  const path = useMemo(() => allPath.filter(t => (stage === 'mains' ? t.mains : t.prelims)), [allPath, stage]);
  const [warm, setWarm] = useState(false);
  const weak = useWeak();
  const weakDue = weak ? dueItems(weak) : [];
  const weakOpen = weak ? openItems(weak) : [];
  const p = prog || {};
  const stateOf = k => p[k]?.state || 'todo';
  // what to do today comes from the mentor engine
  const placementLocal = usePlacement();
  const placement = placementLocal === undefined ? (seed ? seed.placement : undefined) : placementLocal;
  const plan = planToday({ path, progress: p, weakDue, exam, pending, today: today(), placement });
  const { next, upcoming, due, prove, days, pace, studiedKeys } = plan;
  const studiedSig = studiedKeys.join('|');
  const [clozes, setClozes] = useState(null);
  const startWarm = () => {
    setWarm(true);
    if (!clozes) fetch('/api/warmup?keys=' + encodeURIComponent(studiedSig.split('|').join(','))).then(r => r.json()).then(d => setClozes(d.clozes || [])).catch(() => setClozes([]));
  };
  const warmItems = useMemo(() => (clozes ? warmUpFrom(clozes, studiedSig ? studiedSig.split('|') : []) : []), [clozes, studiedSig]);
  const FirstHead = () => <PageHead title={<>Free and hand-crafted UPSC preparation for all</>} />;
  if (!prog) return <Page className="learn"><FirstHead /><TryIt questions={demo} />{children}</Page>;
  const first = !studiedKeys.length && !placement;
  if (first) return <Page className="learn"><FirstHead /><TryIt questions={demo} />{children}</Page>;
  return (
    <Page className="learn">
      <PageHead icon={<Icon name="learn" size={30} />} kicker={<span suppressHydrationWarning>{greeting()}.</span>} title="Today"
        lead={<>
          {studiedKeys.length
            ? <><b>{studiedKeys.length}</b> topic{studiedKeys.length === 1 ? '' : 's'} done. </>
            : <>Short story-first notes for the whole syllabus. </>}
          {days > 0 && <><b>{days}</b> days to Prelims {exam.year}{exam.approx ? ' (expected)' : ''}. </>}
          {pace && <>Aim for <b>{pace} topic{pace === 1 ? '' : 's'} a day</b>.</>}
        </>}>
        <Tabs label="Plan for" value={stage} items={[{ id: 'prelims', label: 'Prelims', onClick: () => pickStage('prelims') }, { id: 'mains', label: 'Mains', onClick: () => pickStage('mains') }]} />
      </PageHead>

      {target === null && <TargetPicker exam={baseExam} />}
      {placement === null && (
        <div className="plancard">
          <span className="semoji big" aria-hidden><Icon name="placement" size={30} /></span>
          <div className="grow"><h2 className="small-h">Find your level first</h2><p className="muted">A short test per subject, so the plan starts where you are.</p></div>
          <Link className="btn primary" href="/placement">Take the placement test</Link>
        </div>
      )}
      {placement && (
        <div className="plancard">
          <div className="grow">
            <p className="muted small">Placement ({placement.date}). Weak subjects come first; chapters you already know are quick checks.</p>
            <p className="plc-chips">{Object.entries(placement.subjects).sort((a, b) => a[1].pct - b[1].pct).map(([slug, s]) => { const st = subjectStyle(slug); return <span key={slug} className={`plc-chip lv-${s.level}`} style={{ '--sc': st.color }}><SubjectIcon slug={st.slug} size={18} className="inl" />{path.find(t => t.subject === slug)?.subjectName || slug} <b>{LEVELS[s.level].label}</b></span>; })}</p>
          </div>
          <Link className="btn" href="/placement">Retake</Link>
        </div>
      )}
      <ol className="plansteps">
        {studiedKeys.length > 0 && (warm ? clozes === null || warmItems.length > 0 : true) && (
          <li className="planstep">
            <span className="pnum">1</span>
            <div className="pbody">
              <h2>Warm-up: 5 quick questions</h2>
              <p className="muted">Recall what you learned before starting new.</p>
              {!warm ? <button className="primary" onClick={startWarm}>Start the warm-up</button> : clozes === null ? <p className="muted">Loading questions…</p> : <ClozeQuiz items={warmItems} pool={clozes} roundSize={warmItems.length} compact />}
            </div>
          </li>
        )}
        <li className="planstep main">
          <span className="pnum">{warmItems.length ? 2 : 1}</span>
          <div className="pbody">
            <h2>New lesson</h2>
            {next ? (() => { const st = subjectStyle(next.subject); return (<>
              <div className="nextlesson" style={{ '--sc': st.color }}>
                <SubjectIcon slug={st.slug} size={60} />
                <div className="grow">
                  <p className="muted small">{next.subjectName}{stage === 'mains' && next.paper ? ` · for ${next.paper}` : ''}{next.priority === 'must' ? ' · Must do' : ''}</p>
                  <h3>{next.title}</h3>
                  {next.oneline && <p className="muted">{next.oneline}</p>}
                </div>
                <Link className={`btn ${placement === null ? '' : 'primary'}`} href={`/topic/${next.subject}/${next.id}`}>Start reading →</Link>
              </div>
              {placement?.chapters?.[next.key] === 'gap' && <p className="muted small">You missed this one in the placement test, so it comes first.</p>}
            </>); })() : <p className="muted">{path.length ? 'You’ve learned every note written so far. New ones are being written; until then, revise.' : 'Notes are still being written. Check back soon.'}</p>}
          </div>
        </li>
        {prove && (
          <li className="planstep">
            <span className="pnum">✓</span>
            <div className="pbody">
              <h2>Prove it</h2>
              <div className="row wrap">
                <p className="grow">You got “<b>{prove.title}</b>” right in the level test. Pass its check to finish it.</p>
                <Link className="btn" href={`/learn/${prove.subject}/${prove.id}?step=check`}>Take the check</Link>
              </div>
            </div>
          </li>
        )}
        <li className="planstep">
          <span className="pnum">{warmItems.length ? 3 : 2}</span>
          <div className="pbody">
            <h2>Revise</h2>
            {weakDue.length > 0 && (
              <div className="row wrap wk-plan">
                <p className="grow"><Icon name="weak" /> <b>{weakDue.length} weak spot{weakDue.length === 1 ? '' : 's'}</b> due. Fix these first.</p>
                <Link className="btn primary" href="/weak?go=1">Fix them now</Link>
              </div>
            )}
            {!weakDue.length && weakOpen.length > 0 && <p className="muted small"><Icon name="weak" /> {weakOpen.length} weak spot{weakOpen.length === 1 ? '' : 's'} waiting; none due yet. <Link href="/weak">See them</Link></p>}
            {due ? (
              <div className="row wrap">
                <p className="grow">“<b>{due.title}</b>” was last touched on {p[due.key]?.updated}. Open it in Recall mode and try to fill every blank from memory.</p>
                <Link className="btn" href={`/topic/${due.subject}/${due.id}`}>Revise it</Link>
              </div>
            ) : <p className="muted">Nothing due yet. Topics come back here 3 days after you learn them.</p>}
          </div>
        </li>
      </ol>

      {upcoming.length > 0 && (
        <section className="panel">
          <h2>Coming up after that</h2>
          <ol className="roadmap">
            {upcoming.map(t => { const st = subjectStyle(t.subject); return (
              <li key={t.key} style={{ '--sc': st.color }}><SubjectIcon slug={st.slug} size={22} /><Link href={`/topic/${t.subject}/${t.id}`}>{t.title}</Link><span className="muted small">{t.subjectName}</span></li>
            ); })}
          </ol>
          <p className="muted small">Order: highest-weightage subjects first, topics in the order they build on each other.</p>
        </section>
      )}
      {children}
    </Page>
  );
}
