'use client';
// A guided lesson, taught like a coaching class, one small idea at a time:
// big idea → learn it (bite-size cards, think-first prompts, quick checks)
// → the cause-and-effect flow → timeline → facts → memory hook
// → check yourself (must pass to finish) → how UPSC asks → done.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useProgress, award, today } from '../lib/progress';
import { subjectStyle } from '../lib/subjectStyle';
import ChainGame from './ChainGame';
import ClozeQuiz from './ClozeQuiz';
import PyqCard from './PyqCard';
import PlaceLayer, { SectionPlaces } from './PlaceLayer';
import { confetti } from './Celebrate';
import { judge, VERDICT } from '../lib/judge';
import { saveLessonStep, lessonStep } from '../lib/lock';
import { fmtYear } from '../lib/years';
import { ForceFinishButton } from './ForceLock';
import { logMiss, hitIfNoted } from '../lib/weak';
import { SubjectIcon, Icon } from './Icon';
import { track } from '../lib/track';

const WeakCtx = createContext(null);

const PASS = 0.6;
const ORDER = ['todo', 'read', 'revised', 'confident'];

const LABEL_TALK = {
  why: 'First, the cause. Ask yourself: what problem were people facing?',
  what: 'So what was actually done about it?',
  'led to': 'And here is the consequence. This is the part UPSC loves to test.',
  'still evolving': 'The story isn’t over. This is where current affairs connects.',
};
const NUDGES = [
  'Read this bit, then say it back in your own words before moving on.',
  'Don’t memorise. Ask “why?” and see if the text answers it.',
  'Picture it. If there’s a map or a photo, look at it, it sticks better.',
  'Connect it to what you read a minute ago. What changed?',
  'Short and slow beats long and fast. One card at a time.',
];

function Mentor({ children }) {
  return (
    <div className="mentor">
      <span className="mentorface" aria-hidden><Icon name="learn" /></span>
      <div className="bubble">{children}</div>
    </div>
  );
}

function thinkPrompt(title) {
  const t = title.replace(/^(part|step)\s*\d+[:.]\s*/i, '').trim();
  if (/\?$/.test(t)) return t;
  return `What do you already know about “${t}”? Guess for ten seconds before you read.`;
}

const base = w => ({ chapter: w.chapter, chapterTitle: w.chapterTitle, subject: w.subject, subjectName: w.subjectName, href: w.href });

function noteCheck(w, check, o) {
  if (!w) return;
  if (o === check.answer) return hitIfNoted(w.chapter, 'mcq', check.text);
  logMiss({ kind: 'mcq', concept: check.text, label: check.text.replace('_____', '____'), ...base(w), data: { text: check.text, answer: check.answer, fact: check.fact, topicId: (w.chapter || '').split('/')[1], distractors: [...check.options.filter(x => x !== check.answer), ...(w.terms || [])].filter(x => x !== check.answer).slice(0, 10) } });
}

function QuickCheck({ check, onDone }) {
  const w = useContext(WeakCtx);
  const [picked, setPicked] = useState(null);
  const ok = picked === check.answer;
  const parts = check.text.split('_____');
  return (
    <div className={`quickcheck ${picked ? (ok ? 'right' : 'wrong') : ''}`}>
      <p className="qc-kicker"><Icon name="bolt" /> Quick check</p>
      {check.prompt
        ? <p className="qc-q">{check.text}{picked && <> <span className="qc-blank">{check.answer}</span></>}</p>
        : <p className="qc-q">{parts[0]}<span className="qc-blank">{picked ? check.answer : '_____'}</span>{parts[1]}</p>}
      <div className="qc-opts">
        {check.options.map(o => (
          <button key={o} disabled={!!picked} className={picked ? (o === check.answer ? 'good' : o === picked ? 'bad' : '') : ''}
            onClick={() => { setPicked(o); award(o === check.answer ? 4 : 1, o === check.answer ? 'Quick check ✓' : 'Quick check', 'cloze'); noteCheck(w, check, o); }}>{o}</button>
        ))}
      </div>
      {picked && (
        <div className="row wrap">
          <span>{ok ? 'Nice, you got it.' : <>Not quite: it’s <b>{check.answer}</b>. Read that line once more in your head.</>}</span>
          <span className="spacer" />
          <button className="primary" onClick={onDone}>Continue →</button>
        </div>
      )}
    </div>
  );
}

// Shows how close a typed answer was to the key points of this part.
function AnswerCheck({ answer, keys, title, again }) {
  const r = judge(answer, keys);
  if (r.verdict === 'empty' || !keys?.length) return null;
  const [head, sub] = VERDICT[r.verdict];
  return (
    <div className={`ansfb v-${r.verdict}`}>
      <div className="ansfb-top">
        <div className="ansfb-meter" aria-label={`${Math.round(r.score * 100)}% of key points`}><i style={{ width: `${Math.max(4, r.score * 100)}%` }} /></div>
        <b>{head}</b><span className="muted small">{r.hit.length} of {r.hit.length + r.miss.length} key points {again ? 'this time' : ''}</span>
      </div>
      <p className="small">{sub}{!r.causal && r.words > 12 ? ' Tip: try linking ideas with “because” or “so”: that is how this subject is asked.' : ''}</p>
      {r.hit.length > 0 && <p className="ansfb-row"><span className="muted small">You had:</span>{r.hit.map(k => <span key={k} className="kp hit">✓ {k}</span>)}</p>}
      {r.miss.length > 0 && <p className="ansfb-row"><span className="muted small">{again ? 'Still missing:' : 'Look out for:'}</span>{r.miss.map(k => <span key={k} className="kp miss">{k}</span>)}</p>}
    </div>
  );
}

// Bite-size reading: one block at a time, a think-first prompt per part,
// pictures/maps for the part, and one quick check before moving on.
function noteRetell(w, p, r) {
  if (!w || !r.miss.length) return;
  if (r.verdict === 'close') return hitIfNoted(w.chapter, 'points', p.title);
  logMiss({ kind: 'points', concept: p.title, label: `Explain: ${p.title}`, ...base(w), data: { title: p.title, keys: p.keys, missed: r.miss, pool: w.keyPool.filter(k => !p.keys.includes(k)).slice(0, 30), prompt: `Explain “${p.title}” in 2-3 lines, then check the key points.`, answer: p.keys.join(', ') } });
}

function Beats({ parts, onDone }) {
  const w = useContext(WeakCtx);
  const [pi, setPi] = useState(0);
  const [bi, setBi] = useState(-1); // -1 = think-first prompt
  const [checked, setChecked] = useState(false);
  const [guess, setGuess] = useState({});
  const [retell, setRetell] = useState({});
  const [retellDone, setRetellDone] = useState({});
  const endRef = useRef(null);
  const p = parts[pi];
  const allShown = bi >= p.blocks.length - 1;
  const needCheck = allShown && p.check && !checked;
  const last = pi === parts.length - 1;
  useEffect(() => { if (bi >= 0) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [bi, checked]);
  useEffect(() => { if (last && allShown && (!p.check || checked)) onDone(); }, [last, allShown, checked]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => { setPi(pi + 1); setBi(-1); setChecked(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (
    <div className="beats">
      <div className="beatdots" aria-label={`Part ${pi + 1} of ${parts.length}`}>
        {parts.map((x, k) => <button key={x.id} className={k === pi ? 'on' : k < pi ? 'done' : ''} disabled={k > pi} onClick={() => { setPi(k); setBi(x.blocks.length - 1); setChecked(true); }} title={x.title}><i /></button>)}
        <span className="small muted">Part {pi + 1} of {parts.length}</span>
      </div>
      <h3 className="beattitle">{p.title}</h3>
      {bi === -1 ? (
        <div className="thinkfirst">
          <p><b><Icon name="doubt" /> Think first.</b> {thinkPrompt(p.title)}</p>
          <textarea className="answerbox" rows={3} placeholder="Type what you think, even one line. I'll tell you how close you were after you read." value={guess[p.id] || ''} onChange={e => setGuess(g => ({ ...g, [p.id]: e.target.value }))} />
          <div className="row wrap">
            <button className="primary" onClick={() => setBi(0)}>{(guess[p.id] || '').trim() ? 'Check against the notes →' : 'Skip, show me'}</button>
            <span className="muted small">Typing helps it stick, even if you're wrong.</span>
          </div>
        </div>
      ) : (
        <>
          <Mentor>{NUDGES[pi % NUDGES.length]}</Mentor>
          <div className="beatcards">
            {p.blocks.slice(0, bi + 1).map((h, k) => <div key={k} className={`beatcard md ${k === bi ? 'fresh' : ''}`} dangerouslySetInnerHTML={{ __html: h }} />)}
          </div>
          {allShown && (guess[p.id] || '').trim() && <AnswerCheck answer={guess[p.id]} keys={p.keys} title={p.title} />}
          {allShown && p.keys?.length >= 3 && (
            <div className="retell">
              <p><b><Icon name="pen" /> Say it back.</b> Without scrolling up, explain this part in 2-3 lines. Use “because” and “so”.</p>
              <textarea className="answerbox" rows={3} value={retell[p.id] || ''} onChange={e => setRetell(r => ({ ...r, [p.id]: e.target.value }))} placeholder="In my own words…" />
              {!retellDone[p.id] ? <button className="sm" disabled={!(retell[p.id] || '').trim()} onClick={() => { setRetellDone(d => ({ ...d, [p.id]: true })); const r = judge(retell[p.id], p.keys); noteRetell(w, p, r); award(r.verdict === 'close' ? 6 : r.verdict === 'partly' ? 3 : 1, 'Explained it', 'recall'); }}>How close am I?</button>
                : <AnswerCheck answer={retell[p.id]} keys={p.keys} title={p.title} again />}
            </div>
          )}
          {allShown && <SectionPlaces ids={p.places} />}
          {needCheck && <QuickCheck key={p.id} check={p.check} onDone={() => setChecked(true)} />}
          <div ref={endRef} className="beatnav">
            {!allShown && <button className="primary big" onClick={() => setBi(bi + 1)}>Got it, next card →</button>}
            {allShown && !needCheck && !last && <button className="primary big" onClick={next}>Next part: {parts[pi + 1].title} →</button>}
            {allShown && !needCheck && last && <p className="ok">✓ You’ve read the whole story. Tap Next below.</p>}
          </div>
        </>
      )}
    </div>
  );
}

// The cause → effect flow, revealed one link at a time.
function Story({ steps, extra, places, onDone }) {
  const [shown, setShown] = useState(1);
  const done = shown >= steps.length;
  useEffect(() => { if (done) onDone(); }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  const cur = steps[shown - 1];
  const talk = cur?.label ? LABEL_TALK[cur.label.toLowerCase()] : null;
  return (
    <div>
      <Mentor>{talk || (shown === 1 ? 'Now let’s see the whole thing as one chain. Each box causes the next one.' : 'Follow the arrow: this happened because of the box above it.')}</Mentor>
      <ol className="flowchain">
        {steps.slice(0, shown).map((s, i) => (
          <li key={i} className={`${s.label ? 'lab-' + s.label.toLowerCase().replace(/[^a-z]+/g, '-') : ''} ${i === shown - 1 ? 'fresh' : ''}`}>
            {s.label && <strong className="steplabel">{s.label}</strong>}<span dangerouslySetInnerHTML={{ __html: s.html }} />
          </li>
        ))}
        {!done && <li className="flow-next"><button className="primary" onClick={() => setShown(n => n + 1)}><Icon name="doubt" /> What happened next? Guess, then tap</button></li>}
      </ol>
      {done && extra && <div className="md" dangerouslySetInnerHTML={{ __html: extra }} />}
      {done && <SectionPlaces ids={places} />}
    </div>
  );
}

// A recap of the story, not a cold list: the big arc, the key moments joined by
// "because" links, and the smaller moments on tap.
function Timeline({ items, arc }) {
  const [all, setAll] = useState(false);
  const key = items.filter(t => t.weight >= 3);
  const main = key.length >= 2 ? key : items.slice(0, 8);
  const rest = items.filter(t => !main.includes(t));
  const shown = all ? items : main;
  const yr = t => `${t.approx ? 'c. ' : ''}${fmtYear(t.year)}`;
  return (
    <div className="tl2">
      {arc && <p className="tl-arc">{arc}</p>}
      <ol className="tl-chain">
        {shown.map((t, i) => (
          <li key={t.year + '-' + i} className={t.weight >= 3 ? 'key' : ''} style={{ animationDelay: `${i * 70}ms` }}>
            {i > 0 && <p className="tl-why">{t.why ? <>↓ {t.why}</> : '↓'}</p>}
            <div className="tl-ev"><span className="tl-year">{yr(t)}</span><span className="tl-text">{t.label}{t.detail ? <small className="tl-detail">{t.detail}</small> : null}</span></div>
          </li>
        ))}
      </ol>
      {rest.length > 0 && <button className="linkbtn small" onClick={() => setAll(v => !v)}>{all ? 'Show only the key moments' : `+ ${rest.length} more moment${rest.length === 1 ? '' : 's'} in between`}</button>}
    </div>
  );
}

export default function Lesson({ lesson: L, path }) {
  const [prog, setTopic] = useProgress();
  const st = subjectStyle(L.slug);
  const [learnDone, setLearnDone] = useState(false);
  const [storyDone, setStoryDone] = useState(false);
  const hasChainCheck = L.chainGame.length >= 3;
  const hasQuiz = L.clozes.length > 0;
  const [chainOk, setChainOk] = useState(false);
  const [quizBest, setQuizBest] = useState(null);
  // Chapters with no quiz or chain (Ethics, Essay): the check is a short written answer, judged by length only.
  const hasWrite = !hasChainCheck && !hasQuiz;
  const [written, setWritten] = useState('');
  const writeOk = !hasWrite || written.trim().split(/\s+/).filter(Boolean).length >= 40;

  const steps = useMemo(() => {
    const s = [{ id: 'intro', name: 'Start' }];
    if (L.oneline) s.push({ id: 'idea', name: 'Big idea' });
    if (L.parts.length) s.push({ id: 'learn', name: 'Learn it' });
    if (L.chain.length) s.push({ id: 'story', name: 'Cause → effect' });
    if (L.timeline.length >= 3) s.push({ id: 'timeline', name: 'Recap in order' });
    if (L.facts) s.push({ id: 'facts', name: 'Key facts' });
    if (L.hook) s.push({ id: 'hook', name: 'Memory hook' });
    s.push({ id: 'check', name: 'Check yourself' });
    if (L.pyqHtml || L.mains || L.pyqs.length) s.push({ id: 'exam', name: 'How UPSC asks' });
    s.push({ id: 'wrap', name: 'Done' });
    return s;
  }, [L, hasChainCheck, hasQuiz]);
  const [i, setI] = useState(() => Math.max(0, steps.findIndex(s => s.id === L.startStep)));
  const step = steps[i];
  const go = n => { setI(Math.max(0, Math.min(steps.length - 1, n))); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  useEffect(() => { track('lesson_start', { chapter: L.key }); }, [L.key]); // eslint-disable-line react-hooks/exhaustive-deps
  // a refresh comes back to the step you were on (QA: it restarted from Start); a ?step= link still wins
  const restored = useRef(false);
  useEffect(() => {
    if (!L.startStep) {
      const sv = lessonStep(L.key);
      if (sv && sv.i > 0 && sv.i < steps.length - 1 && steps[sv.i]?.name === sv.name && Date.now() - (sv.at || 0) < 14 * 864e5) setI(sv.i);
    }
    restored.current = true;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (restored.current) saveLessonStep(L.key, i, steps.length, steps[i]?.name); }, [i, steps.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const blocked = (step.id === 'story' && !storyDone);

  const alreadyPassed = !!prog?.[L.key]?.passed;
  const quizOk = !hasQuiz || (quizBest != null && quizBest >= PASS);
  const passedNow = (!hasChainCheck || chainOk) && quizOk && writeOk;
  const passed = passedNow || alreadyPassed;
  const noQuestions = false; // every chapter now has a check (a written one where there are no questions)

  // Finishing only counts once the check is solved (or the chapter has no questions).
  const marked = useRef(false);
  useEffect(() => {
    if (!prog || marked.current) return;
    if (!(passedNow || (noQuestions && step.id === 'wrap'))) return;
    marked.current = true;
    const cur = prog[L.key]?.state || 'todo';
    setTopic(L.key, { passed: today(), ...(ORDER.indexOf(cur) < 1 ? { state: 'read' } : {}) });
    award(10, 'Chapter finished', 'lesson');
    confetti();
  }, [passedNow, noQuestions, step.id, prog]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const on = e => {
      if (/input|textarea|select/i.test(document.activeElement?.tagName || '')) return;
      if (e.key === 'ArrowRight' && !blocked) go(i + 1);
      if (e.key === 'ArrowLeft') go(i - 1);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const studied = new Set(Object.entries(prog || {}).filter(([, v]) => v.state && v.state !== 'todo').map(([k]) => k));
  const nextTopic = path.find(p => p.key !== L.key && !studied.has(p.key));
  const quizItems = useMemo(() => { const mix = a => [...a].sort(() => Math.random() - .5); return [...mix(L.clozes.filter(c => c.bank)), ...mix(L.clozes.filter(c => !c.bank))].slice(0, 5); }, [L.clozes]);
  const checkIdx = steps.findIndex(s => s.id === 'check');

  const weakCtx = useMemo(() => ({ chapter: L.key, chapterTitle: L.title, subject: L.slug, subjectName: L.subject?.name, href: `/learn/${L.slug}/${L.id}`, keyPool: L.parts.flatMap(p => p.keys || []), terms: L.clozes.filter(c => c.kind !== 'year').map(c => c.answer).slice(0, 20) }), [L]);

  return (
    <WeakCtx.Provider value={weakCtx}>
    <PlaceLayer places={L.places}>
    <div className="page lesson" style={{ '--sc': st.color }}>
      <div className="lessontop">
        <Link href="/learn" className="small">← Today&apos;s plan</Link>
        <div className="lessonsteps">
          {steps.map((s, k) => (
            <button key={s.id} className={`ls ${k === i ? 'on' : ''} ${k < i ? 'done' : ''}`} onClick={() => go(k)} disabled={k > i && blocked} title={s.name}>
              <i /> <span>{s.name}</span>
            </button>
          ))}
        </div>
        <div className="lessonbar"><span style={{ width: `${(i / (steps.length - 1)) * 100}%` }} /></div>
      </div>

      <div className="lessoncard" key={step.id}>
        <p className="lessonkicker"><SubjectIcon slug={st.slug} size={18} className="inl" />{L.subject.name} · {step.name}</p>

        {step.id === 'intro' && <>
          <h1>{L.heading}</h1>
          <Mentor>
            <p>Today: <b>{L.title}</b>, one idea at a time.</p>
            {L.years.length > 0 && <p>{L.years.length === 1 ? <>UPSC asked this in <b>{L.years[0]}</b>.</> : <>UPSC asked this in <b>{L.years.length} years</b> ({Math.min(...L.years.map(Number))}-{Math.max(...L.years.map(Number))}).</>}</p>}
            <p className="muted small">About {Math.max(8, L.parts.reduce((a, p) => a + p.blocks.length, 0) + steps.length * 2)} minutes. Pass the check at the end to finish.</p>
          </Mentor>
          <ForceFinishButton tkey={L.key} title={L.title} subjectName={L.subject.name} mins={Math.max(8, L.parts.reduce((a, p) => a + p.blocks.length, 0) + steps.length * 2)} />
          <ul className="lessonmapout">
            {steps.slice(1, -1).map(s => <li key={s.id}>{s.name}</li>)}
          </ul>
        </>}

        {step.id === 'idea' && <>
          <h2>The big idea</h2>
          <Mentor>If you remember only one sentence from today, make it this one. Everything else hangs on it.</Mentor>
          <div className="bigidea md" dangerouslySetInnerHTML={{ __html: L.oneline }} />
          <SectionPlaces ids={L.ideaPlaces} />
        </>}

        {step.id === 'learn' && <Beats parts={L.parts} onDone={() => setLearnDone(true)} />}

        {step.id === 'story' && <>
          <h2>Cause → effect</h2>
          <Story steps={L.chain} extra={L.chainExtra} places={L.chainPlaces} onDone={() => setStoryDone(true)} />
        </>}

        {step.id === 'timeline' && <>
          <h2>Recap: how it unfolded</h2>
          <Mentor>You&apos;ve read the story. Now see it as one chain: each step happened <i>because</i> of the one before. Read the “because” lines aloud; the years then stick by themselves.</Mentor>
          <Timeline items={L.timeline} arc={L.arc} />
        </>}

        {step.id === 'facts' && <>
          <h2>Facts UPSC actually asks</h2>
          <Mentor>Only what shows up in the exam. For each fact, ask: <i>which part of the story does this belong to?</i></Mentor>
          <div className="md lessonfacts" dangerouslySetInnerHTML={{ __html: L.facts }} />
          <SectionPlaces ids={L.factsPlaces} />
        </>}

        {step.id === 'hook' && <>
          <h2>Lock it in</h2>
          <Mentor>Say this out loud twice. Silly is good: the sillier the hook, the longer it stays.</Mentor>
          <div className="hookcard md" dangerouslySetInnerHTML={{ __html: L.hook }} />
        </>}

        {step.id === 'check' && <>
          <h2>Check yourself</h2>
          <Mentor>Don&apos;t scroll back. Solve these to finish the chapter. Getting something wrong here is fine, it&apos;s the cheapest place to make the mistake.</Mentor>
          <ul className="gate">
            {hasChainCheck && <li className={chainOk ? 'ok' : ''}>{chainOk ? '✓' : '○'} Rebuild the cause → effect chain</li>}
            {hasQuiz && <li className={quizOk ? 'ok' : ''}>{quizOk ? '✓' : '○'} Score at least {Math.ceil(PASS * quizItems.length)}/{quizItems.length} in the quiz{quizBest != null && !quizOk && <span className="muted"> · last round {Math.round(quizBest * quizItems.length)}/{quizItems.length}, try another round</span>}</li>}
          </ul>
          {hasChainCheck && <div className="sec playbox"><ChainGame chains={[{ id: L.key + '#chain', steps: L.chainGame, subject: L.slug, subjectName: L.subject.name, topic: L.title, href: '#' }]} single onSolved={() => setChainOk(true)} /></div>}
          {hasWrite && <div className="sec playbox writecheck">
            <p><b>Write it in your own words.</b> In about 60 words, answer as you would in Mains: what is the core idea of “{L.title}”, and how would you apply it to one real case from public life or administration?</p>
            <textarea className="inp" rows={6} value={written} onChange={e => setWritten(e.target.value)} placeholder="Your answer" aria-label="Your answer" />
            <p className="small muted">{written.trim().split(/\s+/).filter(Boolean).length} words{writeOk ? '. Good: compare it with the Mains angle on the next step.' : ' (40 or more to finish)'}</p>
          </div>}
          {hasQuiz && <div className="sec playbox"><ClozeQuiz items={quizItems} pool={L.pool} roundSize={quizItems.length} compact onFinish={({ score, total }) => { setQuizBest(b => Math.max(b ?? 0, score / total)); track(score / total >= PASS ? 'lesson_pass' : 'lesson_fail', { chapter: L.key, pct: Math.round(100 * score / total) }); }} /></div>}
          {passedNow && <p className="ok big"><Icon name="star" /> Passed! This chapter is now marked finished.</p>}
        </>}

        {step.id === 'exam' && <>
          <h2>How UPSC asks this</h2>
          <Mentor>Now see it from the examiner&apos;s side. Notice the pattern of the questions, not just the answers.</Mentor>
          {L.pyqHtml && <div className="md" dangerouslySetInnerHTML={{ __html: L.pyqHtml }} />}
          {L.pyqs.length > 0 && <><h3>Real past questions on this</h3><ul className="pyqlist">{L.pyqs.map(q => <PyqCard key={q.id} q={q} />)}</ul></>}
          {L.mains && <><h3><Icon name="pen" /> Mains angle</h3><div className="md" dangerouslySetInnerHTML={{ __html: L.mains }} /></>}
        </>}

        {step.id === 'wrap' && <>
          {passed || noQuestions ? <>
            <h2><Icon name="star" /> Chapter finished: {L.title}</h2>
            <Mentor>
              <p>Well done. You {noQuestions ? 'finished the lesson' : 'passed the check'}, so I&apos;ve marked this chapter as <b>finished</b>. It will now show up in your quizzes and flashcards, and I&apos;ll bring it back for revision in a few days.</p>
              {L.links.length > 0 && <p>Before you go, notice how this connects to other topics:</p>}
            </Mentor>
          </> : <>
            <h2>Almost there</h2>
            <Mentor>
              <p>You&apos;ve read it, but the chapter isn&apos;t <b>finished</b> until you solve the check. It takes two minutes and it&apos;s what makes it stick.</p>
              <button className="primary" onClick={() => go(checkIdx)}>Take the check →</button>
            </Mentor>
          </>}
          {L.links.length > 0 && (
            <ul className="connlist">{L.links.map(l => { const s2 = subjectStyle(l.subject); return (
              <li key={l.key} style={{ '--sc': s2.color }}><Link href={l.href}><SubjectIcon slug={s2.slug} size={26} /><b>{l.title}</b> <span className="muted small">{l.subjectName}</span></Link>{l.reason && <p className="small">{l.reason}</p>}</li>
            ); })}</ul>
          )}
          <div className="row wrap lessonnext">
            {nextTopic && (passed || noQuestions) && <Link className="btn primary" href={`/learn/${nextTopic.subject}/${nextTopic.id}`}>Next lesson: {nextTopic.title} →</Link>}
            <Link className="btn" href="/">Back to Today</Link>
            <Link className="btn" href={`/topic/${L.slug}/${L.id}`}>Open the full note</Link>
          </div>
        </>}
      </div>

      <div className="lessonnav">
        <button onClick={() => go(i - 1)} disabled={i === 0}>← Back</button>
        <span className="muted small">{step.id === 'learn' && !learnDone ? 'Reading…' : step.name}</span>
        {i < steps.length - 1 && <button className="primary" onClick={() => go(i + 1)} disabled={blocked}>{blocked ? 'Finish the chain first' : 'Next →'}</button>}
      </div>
    </div>
    </PlaceLayer>
    </WeakCtx.Provider>
  );
}
