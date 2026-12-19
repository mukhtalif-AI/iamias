'use client';
import Link from 'next/link';
import { useProgress, STUDY_STATES } from '../lib/progress';
import { Icon } from './Icon';

export default function TopicTracker({ tkey, written }) {
  const [prog, setTopic] = useProgress();
  if (!written) return null;
  if (!prog) return <div className="tracker" />;
  const cur = (prog || {})[tkey] || {};
  const state = cur.state || 'todo';
  // A chapter only counts as done after its check is solved in the lesson.
  const locked = false; // quick study: mark a chapter read straight away (user: the teach method "hinders the quick study")
  return (
    <div className="tracker">
      <div className="seg" role="group" aria-label="Your study status">
        {STUDY_STATES.map(s => (
          <button key={s.id} className={state === s.id ? `on st-${s.id}` : ''} disabled={locked && s.id !== 'todo'} title={locked && s.id !== 'todo' ? 'Pass the chapter check first' : ''} onClick={() => setTopic(tkey, { state: s.id })}>{locked && s.id !== 'todo' ? '' : ''}{s.label}</button>
        ))}
      </div>
      {state === 'todo' && !cur.passed && <p className="lockhint"><Link href={`/learn/${tkey}?step=check`}>Check yourself →</Link></p>}
      {cur.passed && <span className="ok small">✓ Check passed on {cur.passed}</span>}
      {cur.history?.length > 0 && (
        <span className="muted small">Last: {cur.history[cur.history.length - 1].state} on {cur.history[cur.history.length - 1].date} · {cur.history.length} sessions</span>
      )}
      <details className="mynote" open={!!cur.note}>
        <summary>My note on this topic</summary>
        <textarea
          defaultValue={cur.note || ''}
          placeholder="Your own doubts, mnemonics or links. Saved in this browser only."
          onBlur={e => { if (e.target.value !== (cur.note || '')) setTopic(tkey, { note: e.target.value }); }}
        />
      </details>
    </div>
  );
}
