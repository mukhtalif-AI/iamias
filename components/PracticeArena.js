'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useProgress } from '../lib/progress';
import Flashcards from './Flashcards';
import ChainGame from './ChainGame';
import ClozeQuiz from './ClozeQuiz';
import { Page, PageHead } from './ui';
import { Icon } from './Icon';
import { track } from '../lib/track';

const MODES = [
  { id: 'cards', icon: 'cards', name: 'Flashcards', desc: 'Spaced repetition' },
  { id: 'chains', icon: 'puzzle', name: 'Chain builder', desc: 'Put cause → effect in order' },
  { id: 'cloze', icon: 'bolt', name: 'Quick questions', desc: 'Prelims-style questions from the chapters' },
];

const EMPTY = { cards: [], chains: [], clozes: [] };
export default function PracticeArena({ subjects, initialMode, initialSubject }) {
  const [mode, setMode] = useState(MODES.some(m => m.id === initialMode) ? initialMode : 'cards');
  const [subject, setSubject] = useState(initialSubject || 'all');
  const [scope, setScope] = useState('studied'); // studied | all
  const [prog] = useProgress();
  const studiedKey = Object.entries(prog || {}).filter(([, v]) => v.state && v.state !== 'todo').map(([k]) => k).sort().join('|');
  const studied = useMemo(() => new Set(studiedKey ? studiedKey.split('|') : []), [studiedKey]);
  // load only what this screen shows: one mode, one subject, studied chapters only unless "everything" (was 8 MB)
  const want = prog ? `${subject}|${mode}|${scope}|${scope === 'studied' ? studiedKey : ''}` : null;
  const [loaded, setLoaded] = useState({ key: null, data: EMPTY, counts: {} });
  useEffect(() => {
    if (!want) return;
    if (scope === 'studied' && !studiedKey) { setLoaded({ key: want, data: EMPTY, counts: {} }); return; }
    let on = true;
    const qs = new URLSearchParams({ subject, mode, scope });
    if (scope === 'studied') qs.set('topics', studiedKey.split('|').join(','));
    fetch(`/api/practice?${qs}`).then(r => r.json()).then(d => {
      if (on) setLoaded({ key: want, counts: d.counts || {}, data: { cards: d.cards || [], chains: d.chains || [], clozes: (d.clozes || []).map(c => ({ ...c, href: `/topic/${c.subject}/${c.topicId}` })) } });
    }).catch(() => on && setLoaded({ key: want, data: EMPTY, counts: {} }));
    return () => { on = false; };
  }, [want]); // eslint-disable-line react-hooks/exhaustive-deps
  const data = loaded.data, loading = loaded.key !== want;
  const lists = useMemo(() => {
    const topicKey = x => x.topicId ? `${x.subject}/${x.topicId}` : String(x.id).split('#')[0];
    const f = list => list.filter(x => (subject === 'all' || x.subject === subject) && (scope === 'all' || studied.has(topicKey(x))));
    return { cards: f(data.cards), chains: f(data.chains), cloze: f(data.clozes) };
  }, [data, subject, scope, studied]);
  const counts = { cards: loaded.counts.cards || 0, chains: loaded.counts.chains || 0, cloze: loaded.counts.cloze || 0 };
  return (
    <Page>
      <PageHead icon={<Icon name="practice" size={30} />} title="Practice arena" />
      <div className="modes">
        {MODES.map(m => (
          <button key={m.id} className={`mode ${mode === m.id ? 'on' : ''}`} onClick={() => setMode(m.id)}>
            <span className="micon"><Icon name={m.icon} size={22} /></span>
            <b>{m.name}</b><small>{m.desc}{counts[m.id] ? (m.id === 'cards' && counts[m.id] > 20 ? ' · 20 a day to start' : ` · ${counts[m.id].toLocaleString('en-IN')} ready`) : ''}</small>
          </button>
        ))}
      </div>
      <div className="row wrap filters">
        <div className="seg">
          <button className={scope === 'studied' ? 'on' : ''} onClick={() => setScope('studied')}><Icon name="learn" /> Only what I&apos;ve studied ({studied.size})</button>
          <button className={scope === 'all' ? 'on' : ''} onClick={() => setScope('all')}><Icon name="dice" /> Test me on everything</button>
        </div>
        <select aria-label="Subject" value={subject} onChange={e => setSubject(e.target.value)}>
          <option value="all">All subjects</option>
          {subjects.map(s => <option key={s.slug} value={s.slug}>{s.name}</option>)}
        </select>
      </div>
      {prog && scope === 'studied' && studied.size === 0 ? (
        <div className="panel center">
          <h2>Nothing studied yet</h2>
          <p className="muted">Only chapters you have read, or pick “Test me on everything”.</p>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            <Link className="btn primary" href="/learn">Start today&apos;s lesson →</Link>
            <button onClick={() => setScope('all')}><Icon name="dice" /> Test me on everything</button>
          </div>
        </div>
      ) : loading ? <p className="muted">Loading questions…</p> : prog && <>
        {mode === 'cards' && <Flashcards key={subject + scope} cards={lists.cards} />}
        {mode === 'chains' && <ChainGame key={subject + scope} chains={lists.chains} />}
        {mode === 'cloze' && <ClozeQuiz key={subject + scope} items={lists.cloze} pool={data.clozes} onFinish={({ score, total }) => track('quiz_done', { chapter: subject || 'all', pct: total ? Math.round(100 * score / total) : null })} />}
      </>}
    </Page>
  );
}
