'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useCards, today } from '../lib/progress';
import { confetti } from './Celebrate';
import { subjectStyle } from '../lib/subjectStyle';
import { SubjectIcon, Icon } from './Icon';

const KINDS = { oneline: 'Core idea', hook: 'Memory hook', chain: 'Causation', pyq: 'Past question' };

// "Due today" = cards you have seen that are due, plus at most 20 new ones a day,
// so a first visit starts with a set of 20 instead of every card at once.
const NEW_PER_DAY = 20;
function dueList(cards, state, t) {
  const seen = cards.filter(c => state[c.id] && (state[c.id].due || '') <= t);
  const fresh = cards.filter(c => !state[c.id]).slice(0, NEW_PER_DAY);
  return [...seen, ...fresh];
}

export default function Flashcards({ cards }) {
  const [state, grade] = useCards();
  const [mode, setMode] = useState('due'); // due | all
  const [queue, setQueue] = useState(null);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(0);

  const dueCount = useMemo(() => {
    if (!state) return 0;
    const t = today();
    return dueList(cards, state, t).length;
  }, [cards, state]);

  useEffect(() => {
    if (!state) return;
    const t = today();
    const list = mode === 'all' ? [...cards] : dueList(cards, state, t);
    list.sort((a, b) => (state[a.id] ? state[a.id].box : 9) - (state[b.id] ? state[b.id].box : 9));
    setQueue(list.map(c => c.id)); setFlipped(false); setDone(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, state === null, cards]);

  const byId = useMemo(() => Object.fromEntries(cards.map(c => [c.id, c])), [cards]);
  const card = queue && queue.length ? byId[queue[0]] : null;

  function answer(ok) {
    if (!card) return;
    grade(card.id, ok);
    setFlipped(false);
    setTimeout(() => {
      setQueue(q => {
        const n = ok ? q.slice(1) : [...q.slice(1), q[0]];
        if (!n.length) confetti();
        return n;
      });
      if (ok) setDone(d => d + 1);
    }, 180);
  }

  useEffect(() => {
    const onKey = e => {
      if (/input|textarea|select/i.test(document.activeElement?.tagName || '')) return;
      if (e.key === ' ') { e.preventDefault(); setFlipped(f => !f); }
      if (flipped && (e.key === '1' || e.key === 'ArrowLeft')) answer(false);
      if (flipped && (e.key === '2' || e.key === 'ArrowRight')) answer(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const box = card && state?.[card.id]?.box;
  const st = card ? subjectStyle(card.subject) : null;
  return (
    <div>
      <div className="row wrap">
        <div className="seg">
          <button className={mode === 'due' ? 'on' : ''} onClick={() => setMode('due')}>Due today ({state ? dueCount : '…'})</button>
          <button className={mode === 'all' ? 'on' : ''} onClick={() => setMode('all')}>Practice all</button>
        </div>
        <span className="muted small">“Got it” sends a card 1 → 3 → 7 → 14 → 30 days away. “Forgot” brings it back today. {done} remembered this session.</span>
      </div>

      {!cards.length && <p className="warn">No cards yet. They appear as soon as notes with a one-line answer, memory hook or past questions are written.</p>}
      {cards.length > 0 && queue && !card && <div className="panel center"><h2>All caught up</h2><p className="muted">Nothing else due. Try the Chain builder or Fill the blanks, or switch to “Practice all”.</p></div>}

      {card && (
        <div className="flash" style={{ '--sc': st.color }}>
          <div className="meta">
            <span className="chip" style={{ background: st.hex, color: '#fff' }}><SubjectIcon slug={st.slug} size={18} className="inl" />{card.subjectName}</span>
            <span className="chip">{KINDS[card.kind] || 'Card'}</span>
            {box ? <span className="chip">Box {box}/5</span> : <span className="chip new">New</span>}
            <span className="spacer" /><span className="muted small">{queue.length} left</span>
          </div>
          <div className={`flip3d ${flipped ? 'flipped' : ''}`} onClick={() => setFlipped(f => !f)}>
            <div className="side sfront">
              <p className="q">{card.front}</p>
              <p className="muted small">Say the answer in your head, then tap (or Space) to flip</p>
            </div>
            <div className="side sback md">
              <p className="small muted">{card.front}</p>
              <div dangerouslySetInnerHTML={{ __html: card.back }} />
            </div>
          </div>
          <div className={`answer ${flipped ? '' : 'hidden'}`}>
            <button className="bad" onClick={() => answer(false)}><Icon name="close" /> Forgot <kbd>1</kbd></button>
            <button className="good" onClick={() => answer(true)}><Icon name="check" /> Got it <kbd>2</kbd></button>
          </div>
          <p className="small center"><Link href={card.href}>Open the note: {card.topic}</Link></p>
        </div>
      )}
    </div>
  );
}
