'use client';
// One tap: which year's exam are you aiming for? The plan pace and countdowns follow it.
import { setTarget, useTarget, yearChoices } from '../lib/target';

export default function TargetPicker({ exam, compact = false }) {
  const cur = useTarget();
  const years = yearChoices(exam);
  return (
    <div className={`targetpick ${compact ? 'compact' : ''}`} role="group" aria-label="Target attempt year">
      {!compact && <p className="tp-q"><b>Which year are you aiming for?</b> <span className="muted small">Your plan follows it.</span></p>}
      <div className="tp-chips">
        {years.map(y => <button key={y} type="button" className={`tp-chip ${cur === y ? 'on' : ''}`} aria-pressed={cur === y} onClick={() => setTarget(y)}>{y}</button>)}
      </div>
    </div>
  );
}
