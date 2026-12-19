'use client';
import { secId } from '../lib/secId';
// Topic page body with two ways to study:
//  Read   – the full note.
//  Recall – key terms and years become tap-to-reveal blanks, and whole
//           sections hide behind "try to recall first" covers.
// Plus a chain puzzle and a quick quiz built from the same note.
import { useEffect, useRef, useState } from 'react';
import { award } from '../lib/progress';
import ChainGame from './ChainGame';
import ClozeQuiz from './ClozeQuiz';
import { SectionPlaces } from './PlaceLayer';
import StoryBoard from './StoryBoard';

import { ICON } from '../lib/icons';
import { Icon } from './Icon';
const COVER = { oneline: 'What is the core idea, in one line?', hook: 'What was the memory hook?', mains: 'What angles would you write for Mains?', pyq: 'How does UPSC ask this?' };

function Chain({ blocks }) {
  return blocks.map((b, i) => b.type === 'md'
    ? <div key={i} className="md" dangerouslySetInnerHTML={{ __html: b.html }} />
    : <ol key={i} className="chain">{b.steps.map((s, j) => (
        <li key={j} style={{ animationDelay: `${j * 80}ms` }} className={s.label ? 'lab-' + s.label.toLowerCase().replace(/[^a-z]+/g, '-') : ''}>
          {s.arrow
            ? <div className="flow">{s.label && <strong className="steplabel">{s.label}</strong>}{s.parts.map((p, k) => <span key={k}><em dangerouslySetInnerHTML={{ __html: p }} />{k < s.parts.length - 1 && <b>→</b>}</span>)}</div>
            : <>{s.label && <strong className="steplabel">{s.label}</strong>}<span dangerouslySetInnerHTML={{ __html: s.html }} /></>}
        </li>))}
      </ol>);
}

function Covered({ k, children, recall }) {
  const [open, setOpen] = useState(false);
  const [graded, setGraded] = useState(false);
  useEffect(() => { setOpen(false); setGraded(false); }, [recall]);
  if (!recall || !COVER[k]) return children;
  if (!open) return <button className="cover" onClick={() => setOpen(true)}><b><Icon name="doubt" /> {COVER[k]}</b><small>Answer in your head first, then tap to check</small></button>;
  return (
    <>
      {children}
      {!graded && (
        <div className="selfgrade">
          <span className="small muted">Did you get it?</span>
          <button className="good" onClick={() => { award(3, 'Recalled', 'recall'); setGraded(true); }}>Yes</button>
          <button onClick={() => { award(1, 'Reviewed', 'recall'); setGraded(true); }}>Not yet</button>
        </div>
      )}
    </>
  );
}

export default function TopicStudy({ sections, chain, clozes, pool }) {
  const [mode, setMode] = useState('read');
  const [revealed, setRevealed] = useState(0);
  const [game, setGame] = useState(false);
  const [quiz, setQuiz] = useState(false);
  const ref = useRef(null);
  const recall = mode === 'recall';

  // In recall mode every <strong> and year inside the note is a blank: tap to reveal.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.querySelectorAll('.blanked').forEach(el => el.classList.remove('blanked', 'shown'));
    if (!recall) return;
    const targets = root.querySelectorAll('.sec-facts strong, .sec-chain .chain span strong, .sec-chain .yr, .sec-facts .yr, .sec-chain .flow em, .sec-story .scenebody strong');
    targets.forEach(el => { if (!/^\s*UPSC asked/i.test(el.textContent)) el.classList.add('blanked'); });
    setRevealed(0);
    const onClick = e => {
      const el = e.target.closest('.blanked');
      if (!el || el.classList.contains('shown')) return;
      el.classList.add('shown'); setRevealed(r => r + 1);
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, [recall]);

  const blanks = recall && ref.current ? ref.current.querySelectorAll('.blanked').length : 0;

  return (
    <div ref={ref} className={recall ? 'recall' : ''}>
      {recall && <p className="recallhint">Recall mode: blanks hide the key names, terms and years, inside the story too. Say each one before you tap it. {blanks > 0 && <b>{revealed}/{blanks} revealed</b>} <button className="linkish" onClick={() => setMode('read')}>Back to normal reading</button></p>}

      {sections.map(s => (
        <section key={s.name} id={secId(s.name)} className={`sec sec-${s.key}`}>
          <h2><span className="ico"><Icon name={ICON[s.key]} size={20} /></span>{s.name}</h2>
          <Covered k={s.key} recall={recall}>
            {s.key === 'chain' ? <Chain blocks={s.chain} /> : s.scenes ? <StoryBoard scenes={s.scenes} vis={s.vis} /> : <div className="md" dangerouslySetInnerHTML={{ __html: s.html }} />}
            {s.key !== 'pyq' && s.key !== 'story' && <SectionPlaces ids={s.places} />}
          </Covered>
        </section>
      ))}
      {/* One place for practice, after the chapter: the top of the page has one start (the guided lesson) */}
      <section className="sec practise-end" id="s-practise">
        <h2><span className="ico"><Icon name="puzzle" size={20} /></span>Practise this chapter</h2>
        <div className="pe-row">
          {clozes.length > 0 && <button className={quiz ? 'on' : ''} onClick={() => setQuiz(q => !q)}><Icon name="bolt" /> <span><b>Quick quiz</b><small>{Math.min(clozes.length, 6)} Prelims-style questions</small></span></button>}
          {chain && chain.steps.length >= 3 && <button className={game ? 'on' : ''} onClick={() => setGame(g => !g)}><Icon name="chain" /> <span><b>Rebuild the chain</b><small>Put cause and effect in order</small></span></button>}
          <button className={recall ? 'on' : ''} onClick={() => { setMode(recall ? 'read' : 'recall'); if (!recall) ref.current?.scrollIntoView({ behavior: 'smooth' }); }}><Icon name="bulb" /> <span><b>Recall mode</b><small>Read it again with key words hidden</small></span></button>
          <button onClick={() => window.dispatchEvent(new Event('upsc-open-puzzles'))}><Icon name="puzzle" /> <span><b>Puzzles</b><small>Timeline, matching, map and more</small></span></button>
        </div>
        {quiz && <div className="playbox"><ClozeQuiz items={clozes} pool={pool} roundSize={Math.min(clozes.length, 6)} compact /></div>}
        {game && chain && <div className="playbox"><ChainGame chains={[chain]} single /></div>}
      </section>
    </div>
  );
}
