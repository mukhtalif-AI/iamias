'use client';
// Rebuild a causation chain: tap the steps in the order they happened.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { award } from '../lib/progress';
import { confetti } from './Celebrate';
import { subjectStyle } from '../lib/subjectStyle';
import { logMiss, plain } from '../lib/weak';
import { SubjectIcon, Icon } from './Icon';

const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export default function ChainGame({ chains, single = false, onSolved }) {
  const [idx, setIdx] = useState(0);
  const [order, setOrder] = useState(null);
  const [placed, setPlaced] = useState([]);
  const [wrong, setWrong] = useState(null);
  const [mistakes, setMistakes] = useState(0);
  const deck = useMemo(() => (single ? chains : shuffle(chains)), [chains, single]);
  const chain = deck.length ? deck[idx % deck.length] : null;

  useEffect(() => {
    if (!chain) return;
    let o = shuffle(chain.steps.map((_, i) => i));
    if (o.every((v, i) => v === i) && o.length > 1) o = [...o.slice(1), o[0]];
    setOrder(o); setPlaced([]); setMistakes(0); setWrong(null);
  }, [chain]);

  if (!chain) return <p className="warn">No causation chains yet. They appear when notes have a causation chain with 3 or more steps.</p>;
  if (!order) return null;
  const done = placed.length === chain.steps.length;

  function pick(i) {
    if (done || placed.includes(i)) return;
    if (i === placed.length) {
      const next = [...placed, i];
      setPlaced(next);
      if (next.length === chain.steps.length) {
        const xp = Math.max(5, 20 - mistakes * 3);
        award(xp, mistakes ? `Chain rebuilt (${mistakes} slips)` : 'Perfect chain!', 'chains');
        if (!mistakes) confetti();
        onSolved?.({ mistakes, steps: chain.steps.length });
      }
    } else {
      setWrong(i); setMistakes(m => m + 1);
      const txt = chain.steps.map(x => plain(x.html || x.text || x));
      const k = placed.length;
      const pool = txt.slice(1).map((b, j) => ({ a: txt[j], b }));
      logMiss({ kind: 'pair', concept: 'chain ' + txt[k], label: k ? `Chain: what comes after “${txt[k - 1].slice(0, 60)}”` : `Chain: what starts it (${chain.topic})`, chapter: String(chain.id || '').split('#')[0], chapterTitle: chain.topic, subject: chain.subject, subjectName: chain.subjectName, href: chain.href && chain.href !== '#' ? chain.href : `/topic/${String(chain.id || '').split('#')[0]}`,
        data: k ? { rel: 'chain', a: txt[k - 1], b: txt[k], pool } : { rel: 'chain', a: '(the very start)', b: txt[0], pool, prompt: `What is the first cause in “${chain.topic}”?`, answer: txt[0] } });
      setTimeout(() => setWrong(null), 450);
    }
  }
  const st = subjectStyle(chain.subject);
  return (
    <div className="chaingame" style={{ '--sc': st.color }}>
      <div className="row wrap">
        <span className="chip" style={{ background: st.hex, color: '#fff' }}><SubjectIcon slug={st.slug} size={18} className="inl" />{chain.subjectName}</span>
        <h2 style={{ margin: 0 }}>{chain.topic}</h2>
        <span className="spacer" />
        <span className="muted small">Slips: {mistakes}</span>
      </div>
      <p className="muted">Tap the steps in the order they happened: the first cause first.</p>
      <div className="cg-grid">
        <ol className="cg-built">
          {chain.steps.map((s, i) => i < placed.length ? (
            <li key={i} className="in">{s.label && <strong className="steplabel">{s.label}</strong>}<span dangerouslySetInnerHTML={{ __html: s.html }} /></li>
          ) : i === placed.length && !done ? (
            <li key={i} className="slot next" style={{ '--n': `"${i + 1}"` }}><span>Step {i + 1} of {chain.steps.length}: tap it below</span></li>
          ) : null)}
        </ol>
        <div className="cg-pool">
          {order.filter(i => !placed.includes(i)).map(i => (
            <button key={i} className={`cg-step ${wrong === i ? 'shake' : ''}`} onClick={() => pick(i)} dangerouslySetInnerHTML={{ __html: chain.steps[i].html }} />
          ))}
          {done && (
            <div className="cg-done">
              <h3>{mistakes ? 'Chain rebuilt' : 'Perfect!'}</h3>
              <p className="muted">Say the chain out loud once: why → what → led to. That is what makes the dates stick.</p>
              <div className="row wrap">
                {!single && deck.length > 1 && <button className="primary" onClick={() => setIdx(i => i + 1)}>Next chain →</button>}
                <button onClick={() => { setPlaced([]); setMistakes(0); setOrder(shuffle(chain.steps.map((_, i) => i))); }}>Play again</button>
                {!single && <Link className="btn" href={chain.href}>Open the note</Link>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
