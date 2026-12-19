'use client';
// Multiple-choice fill-the-blank rounds built from bold terms and years in the notes.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { award } from '../lib/progress';
import { confetti } from './Celebrate';
import QuestionStem, { questionLabel, QuestionWhy } from './QuestionStem';
import { logMiss, hitIfNoted } from '../lib/weak';
import { buildQuestion, distractorsFor, unpackPool, roundOf } from '../lib/questionEngine';
import { Icon } from './Icon';

const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

const chapterOf = q => (q.subject && q.topicId ? `${q.subject}/${q.topicId}` : (q.href || '').replace(/^\/(topic|learn)\//, ''));

export default function ClozeQuiz({ items, pool: poolIn, roundSize = 10, compact = false, onFinish }) {
  const pool = useMemo(() => unpackPool(poolIn), [poolIn]);
  const [round, setRound] = useState(null);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);

  const newRound = () => {
    // every question goes through the question engine; one it cannot build well is skipped
    const all = [...(pool || []), ...items];
    // hand-written bank questions first, then generated cards that pass the strict check
    // built lazily, stopping once the round is full ("Test me on everything" has ~20,000 items: building all froze the tab)
    const order = [...shuffle(items.filter(it => it.bank)), ...shuffle(items.filter(it => !it.bank))];
    let r2 = [];
    for (const it of order) {
      if (r2.length >= roundSize) break;
      const q = buildQuestion(it, all); if (!q) continue;
      r2 = roundOf([...r2, q], roundSize);
    }
    setRound(r2); setI(0); setPicked(null); setScore(0); setStreak(0);
  };
  useEffect(newRound, [items]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!items.length) return <p className="warn">No blanks yet. Bold key terms and years in the notes turn into questions here.</p>;
  if (!round) return null;
  if (!round.length) return <p className="warn">No good questions here yet.</p>;
  if (i >= round.length) {
    const pct = score / round.length;
    return (
      <div className="panel center quizend">
        <h2>{pct === 1 ? 'Flawless!' : pct >= 0.7 ? 'Strong round' : 'Keep going'}</h2>
        <p className="bigscore">{score}/{round.length}</p>
        <button className="primary" onClick={newRound}>Another round</button>
      </div>
    );
  }
  const q = round[i];
  function choose(opt) {
    if (picked) return;
    setPicked(opt);
    if (opt === q.answer) {
      setScore(s => s + 1); setStreak(s => s + 1);
      award(streak >= 2 ? 8 : 5, streak >= 2 ? `Combo x${streak + 1}` : 'Correct', 'cloze');
      if (i === round.length - 1 && score + 1 === round.length) confetti();
      hitIfNoted(chapterOf(q), 'mcq', q.text);
    } else {
      setStreak(0);
      const more = new Set(q.options.filter(o => o !== q.answer));
      distractorsFor(q, [...(pool || []), ...items], 8).forEach(x => more.add(x));
      logMiss({ kind: 'mcq', concept: q.text, label: q.kind === 'year' ? `Year: ${q.text.replace('_____', '____')}` : q.text.replace('_____', '____'), chapter: chapterOf(q), chapterTitle: q.topic, subject: q.subject, subjectName: q.subjectName, href: q.href || `/topic/${q.subject}/${q.topicId}`, data: { text: q.text, answer: q.answer, fact: q.fact, topicId: q.topicId, scene: q.scene, distractors: [...more], explain: `You picked “${opt}”.${q.explain ? ' ' + q.explain : ''}`, ...(q.bank ? { bank: true, prompt: true, statements: q.statements, options: q.options, upsc: q.upsc, tail: q.tail, numbering: q.numbering, qkind: q.qkind, keyNote: q.keyNote } : {}) } });
    }
  }
  return (
    <div className={`cloze ${compact ? 'compact' : ''}`}>
      <div className="row">
        <div className="qbar"><i style={{ width: `${(i / round.length) * 100}%` }} /></div>
        <span className="small muted">{i + 1}/{round.length}</span>
        {streak >= 2 && <span className="combo"><Icon name="streak" /> x{streak}</span>}
      </div>
      <p className="small muted">{q.subjectName} · <Link href={q.href || `/topic/${q.subject}/${q.topicId}`}>{q.topic}</Link>{q.scene ? <> · {q.scene}</> : null} · {questionLabel(q)}</p>
      <QuestionStem q={q} picked={picked} />
      <div className="opts">
        {q.options.map(o => (
          <button key={o} onClick={() => choose(o)}
            className={picked ? (o === q.answer ? 'right' : o === picked ? 'wrongb' : 'dim') : ''}>{o}</button>
        ))}
      </div>
      <QuestionWhy q={q} picked={picked} />
      {picked && <button className="primary nextq" onClick={() => { if (i === round.length - 1) onFinish?.({ score, total: round.length }); setI(i + 1); setPicked(null); }}>{i === round.length - 1 ? 'See score' : 'Next →'}</button>}
    </div>
  );
}
