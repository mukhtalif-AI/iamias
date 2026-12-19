'use client';
// First-visit home: show what the site does by letting people do it, not by describing it.
// 1) answer a real UPSC question (a wrong one is really saved to weak spots),
// 2) tap through a story timeline. Both link into the real thing.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { logMiss } from '../lib/weak';
import { Icon, SubjectIcon } from './Icon';
import { subjectStyle } from '../lib/subjectStyle';

const LINE = [
  { year: 1885, label: 'Congress is founded', why: 'Educated Indians want a say in how they are ruled.' },
  { year: 1905, label: 'Bengal is partitioned', why: 'Curzon splits the nationalist hub, and the Swadeshi boycott answers back.' },
  { year: 1919, label: 'Jallianwala Bagh', why: 'Protest against the Rowlatt Act ends in a massacre, and trust in British justice breaks.' },
  { year: 1920, label: 'Non-Cooperation begins', why: 'Gandhi turns that anger into a mass movement.' },
  { year: 1930, label: 'Salt March', why: 'After the Purna Swaraj call, Civil Disobedience starts with a fistful of salt.' },
  { year: 1942, label: 'Quit India', why: 'The Cripps offer fails, so Congress asks the British to leave now.' },
  { year: 1947, label: 'Independence', why: 'War-weary Britain hands over power, with Partition.' },
];

export default function TryIt({ questions = [] }) {
  const [qi, setQi] = useState(0);
  // a different question on each visit
  useEffect(() => { if (questions.length > 1) setQi(Math.floor(Math.random() * questions.length)); }, [questions.length]);
  const [picked, setPicked] = useState(null);
  const [ev, setEv] = useState(5);
  const q = questions[qi % Math.max(questions.length, 1)];
  const st = q ? subjectStyle(q.subject) : null;
  const right = picked != null && picked === q?.answer;

  const pick = opt => {
    if (picked != null) return;
    setPicked(opt);
    if (opt !== q.answer) logMiss({ kind: 'mcq', concept: q.text, label: q.text, chapter: q.topicId, chapterTitle: q.chapterTitle, subject: q.subject, subjectName: q.subjectName, href: q.href,
      data: { text: q.text, answer: q.answer, fact: 'bank', topicId: q.topicId, distractors: q.options.filter(o => o !== q.answer), explain: `You picked “${opt}”. ${q.explain}`, bank: true, prompt: true, options: q.options, upsc: q.upsc } }, { quiet: true });
  };
  const next = () => { setPicked(null); setQi(i => i + 1); };
  const e = LINE[ev];

  return (
    <section className="tryit" aria-label="Try it">
      {q && (
        <div className="try-card try-q" style={{ '--sc': st.color }}>
          <p className="try-tag"><SubjectIcon slug={st.slug} size={22} className="inl" /> {q.subjectName} <span className="ui-badge">UPSC {q.upsc}</span></p>
          <h2 className="try-stem">{q.text}</h2>
          <div className="try-opts">
            {q.options.map(o => (
              <button key={o} type="button" onClick={() => pick(o)} disabled={picked != null && o !== picked && o !== q.answer}
                className={`try-opt ${picked == null ? '' : o === q.answer ? 'ok' : o === picked ? 'bad' : 'dim'}`}>
                {o}{picked != null && o === q.answer && <Icon name="check" />}
              </button>
            ))}
          </div>
          {picked != null && (
            <div className="try-after">
              <p><b>{right ? 'Right.' : 'Not quite.'}</b> {q.explain}</p>
              {!right && <p className="try-saved"><Icon name="weak" /> Saved to your weak spots. It comes back later, asked a new way.</p>}
              <div className="try-acts">
                <Link className="btn primary" href={`/topic/${q.subject}/${q.topicId}`}><Icon name="play" /> Learn the story behind it</Link>
                {questions.length > 1 && <button type="button" className="btn" onClick={next}>Another question</button>}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="try-card try-tl" style={{ '--sc': subjectStyle('modern-history').color }}>
        <p className="try-tag"><Icon name="timeline" /> Freedom struggle, tap a year</p>
        <div className="try-line" role="tablist" aria-label="Years">
          {LINE.map((x, i) => (
            <button key={x.year} type="button" role="tab" aria-selected={i === ev} className={`try-dot ${i === ev ? 'on' : ''} ${i < ev ? 'past' : ''}`} onClick={() => setEv(i)}>
              <i aria-hidden /><span>{x.year}</span>
            </button>
          ))}
        </div>
        <div className="try-ev" key={ev}>
          <h3>{e.year} · {e.label}</h3>
          <p className="muted">{ev > 0 ? <>Because: </> : null}{e.why}</p>
        </div>
        <div className="try-acts">
          <Link className="btn" href="/era/modern-history">Open the full timeline</Link>
        </div>
      </div>

      <div className="try-cta">
        <Link className="btn primary big" href="/placement"><Icon name="placement" /> Find my level</Link>
        <Link className="btn big" href="/subjects"><Icon name="learn" /> Pick a subject</Link>
      </div>
    </section>
  );
}
