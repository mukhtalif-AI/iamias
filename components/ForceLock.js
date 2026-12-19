'use client';
// Shown on every page while "Force finish" is on: a slim progress bar on the
// chapter itself, and a "finish this first" screen everywhere else.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLock, endLock, lessonStep, startLock, extendLock, markOverrun, lockLog } from '../lib/lock';
import { useProgress } from '../lib/progress';
import { confetti } from './Celebrate';
import { Icon } from './Icon';

const HOLD_MS = 5000;

function HoldExit() {
  const [p, setP] = useState(0);
  const [ask, setAsk] = useState(false);
  const t = useRef(null), t0 = useRef(0);
  const down = () => {
    t0.current = Date.now();
    clearInterval(t.current);
    t.current = setInterval(() => {
      const v = Math.min(1, (Date.now() - t0.current) / HOLD_MS);
      setP(v);
      if (v >= 1) { clearInterval(t.current); endLock('emergency exit'); }
    }, 50);
  };
  const up = () => { clearInterval(t.current); setP(0); };
  useEffect(() => () => clearInterval(t.current), []);
  if (!ask) return <button className="linkbtn small fl-exitlink" onClick={() => setAsk(true)}>I really need to stop</button>;
  return (
    <div className="fl-exit">
      <p className="small">That&apos;s okay, it happens. Hold the button for 5 seconds to end the lock. It goes in your log, so be honest with yourself.</p>
      <button className="fl-hold" onPointerDown={down} onPointerUp={up} onPointerLeave={up} onContextMenu={e => e.preventDefault()}
        style={{ '--p': p }}>{p > 0 ? `Keep holding… ${Math.ceil((1 - p) * 5)}` : 'Hold to end the lock'}</button>
      <button className="linkbtn small" onClick={() => { up(); setAsk(false); }}>Never mind, I&apos;ll finish</button>
    </div>
  );
}

export default function ForceLock() {
  const lock = useLock();
  const path = usePathname() || '/';
  const [prog] = useProgress();
  const [step, setStep] = useState(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (lock) setStep(lessonStep(lock.key)); }, [lock, path]);
  useEffect(() => { if (!lock?.deadline) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [lock]);
  useEffect(() => { if (lock?.deadline && now > lock.deadline && !lock.overran) markOverrun(); }, [now, lock]);
  useEffect(() => {
    const on = () => lock && setStep(lessonStep(lock.key));
    window.addEventListener('upsc-lock-change', on); return () => window.removeEventListener('upsc-lock-change', on);
  }, [lock]);
  // finished: passed the chapter check
  useEffect(() => {
    if (lock && prog?.[lock.key]?.passed) { endLock('finished'); confetti(); }
  }, [lock, prog]);
  if (!lock) return null;
  const [slug, id] = lock.key.split('/');
  const allowed = path === `/learn/${slug}/${id}` || path === `/topic/${slug}/${id}` || path === '/notes';
  const pct = step ? Math.round(((step.i + 1) / step.total) * 100) : 0;
  const left = step ? step.total - step.i - 1 : null;
  const leftMs = lock.deadline ? lock.deadline - now : null;
  const over = leftMs != null && leftMs < 0;
  const clock = ms => { const a = Math.abs(Math.round(ms / 1000)); return `${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`; };
  const bar = (
    <div className={`fl-bar ${over ? 'over' : ''}`}>
      <span><Icon name="lock" /> Force finish: <b>{lock.title}</b></span>
      {leftMs != null && <span className={`fl-clock ${over ? 'over' : leftMs < 5 * 60000 ? 'low' : ''}`}><Icon name="timer" /> {over ? `${clock(leftMs)} over` : clock(leftMs)}</span>}
      <div className="fl-meter" aria-label={`${pct}% through the lesson`}><i style={{ width: `${Math.max(3, pct)}%` }} /></div>
      <span className="small muted">{step ? (left > 0 ? `${left} step${left === 1 ? '' : 's'} left · now: ${step.name}` : 'Last step: pass the check') : 'Not started yet'}</span>
      {over && <span className="fl-timesup">Time&apos;s up. Logged as over time. {!lock.extended ? <button className="sm" onClick={() => extendLock(15)}>+15 min (once)</button> : null} Keep going, finish it anyway.</span>}
    </div>
  );
  if (allowed) return <div className="fl-top">{bar}</div>;
  return (
    <div className="fl-wall" role="dialog" aria-label="Finish your chapter first">
      <div className="fl-card">
        <p className="fl-kicker"><Icon name="lock" /> You asked me to keep you on one chapter</p>
        <h2>Finish “{lock.title}” first</h2>
        <p className="muted">{lock.subjectName}. The lock opens by itself when you pass this chapter&apos;s check. Your notes stay open (<kbd>N</kbd>), and so do the chapter&apos;s own puzzles.</p>
        {bar}
        <div className="row wrap">
          <Link className="btn primary" href={`/learn/${slug}/${id}`}>Back to the lesson →</Link>
          <Link className="btn" href={`/topic/${slug}/${id}`}>Read the chapter</Link>
          <Link className="btn" href="/notes">My notes</Link>
        </div>
        <HoldExit />
      </div>
    </div>
  );
}

export function ForceFinishButton({ tkey, title, subjectName, small, mins = 45 }) {
  const lock = useLock();
  const [prog] = useProgress();
  const [pick, setPick] = useState(false);
  if (lock === undefined || !prog) return null;
  if (prog[tkey]?.passed) return null;
  if (lock?.key === tkey) return <span className="fl-on small"><Icon name="lock" /> Force finish is on</span>;
  if (lock) return null;
  const suggest = mins <= 40 ? 45 : mins <= 65 ? 60 : 90;
  if (!pick) return <button className={`fl-start ${small ? 'sm' : ''}`} title="Lock the site to this chapter until you pass its check" onClick={() => setPick(true)}><Icon name="lock" /> Force finish this</button>;
  return (
    <div className="fl-pick">
      <span className="small">Finish within</span>
      {[45, 60, 90].map(m => <button key={m} className={m === suggest ? 'primary sm' : 'sm'} onClick={() => startLock({ key: tkey, title, subjectName, minutes: m })}>{m} min</button>)}
      <button className="linkbtn small" onClick={() => setPick(false)}>Cancel</button>
      <span className="small muted">Everything else stays locked until you pass the check.</span>
    </div>
  );
}

export function LockHistory() {
  const [log, setLog] = useState([]);
  useEffect(() => { setLog(lockLog()); }, []);
  if (!log.length) return null;
  const on = log.filter(x => x.onTime).length, late = log.filter(x => x.how === 'finished' && !x.onTime).length, quit = log.filter(x => x.how !== 'finished').length;
  return (
    <div className="fl-hist">
      <p className="small"><b>Force-finish record:</b> {on} on time · {late} over time · {quit} exited</p>
      <ul>{log.slice(0, 5).map((x, k) => <li key={k} className="small"><span>{x.onTime ? <Icon name="check" /> : x.how === 'finished' ? <Icon name="timer" /> : <Icon name="back" />}</span> {x.title} <span className="muted">· {x.took} min{x.minutes ? ` of ${x.minutes}` : ''}</span></li>)}</ul>
    </div>
  );
}
