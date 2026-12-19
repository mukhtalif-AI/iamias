'use client';
// Environment: every chapter as one chain, problem → impact → response.
// Science & Tech: every chapter as one concept tree, root idea → technology → missions.
// Read them all on one page, then hide one and rebuild it from memory.
import { useState } from 'react';
import Link from 'next/link';
import { award } from '../lib/progress';

const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

function Rebuild({ row, onClose }) {
  const [left, setLeft] = useState(() => shuffle(row.steps.map((s, i) => ({ s, i }))));
  const [built, setBuilt] = useState([]);
  const [slips, setSlips] = useState(0);
  const [bad, setBad] = useState(null);
  const done = built.length === row.steps.length;
  const tap = c => {
    if (c.i === built.length) { const b = [...built, c]; setBuilt(b); setLeft(l => l.filter(x => x !== c)); if (b.length === row.steps.length) award(slips === 0 ? 6 : 3, slips === 0 ? 'Chain ✓' : 'Chain', 'chain'); }
    else { setSlips(x => x + 1); setBad(c); setTimeout(() => setBad(null), 400); }
  };
  return (
    <div className="cb-rebuild">
      <p className="muted small">{done ? `Rebuilt with ${slips} slip${slips === 1 ? '' : 's'}.` : `Tap the steps in order, first one first.${slips ? ` Slips: ${slips}` : ''}`}</p>
      <ol className="cb-flow">{built.map(c => <li key={c.i} className="good">{c.s}</li>)}{!done && <li className="cb-next">?</li>}</ol>
      <div className="cb-pool">{left.map(c => <button key={c.i} className={bad === c ? 'bad' : ''} onClick={() => tap(c)}>{c.s}</button>)}</div>
      <button className="sm" onClick={onClose}>{done ? 'Done' : 'Show it'}</button>
    </div>
  );
}

export default function ChainBoard({ data, kind }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="cb">
      {data.rows.map(r => (
        <section key={r.id} className="cb-row">
          <div className="cb-head">
            <Link href={r.href} className="cb-title">{r.title}</Link>
            <span className="spacer" aria-hidden />
            {open !== r.id && <button className="sm" onClick={() => setOpen(r.id)}>{kind === 'tree' ? 'Rebuild from memory' : 'Rebuild from memory'}</button>}
          </div>
          {open === r.id ? <Rebuild row={r} onClose={() => setOpen(null)} /> : (
            <>{kind === 'chain' && <p className="cb-legend"><span className="cb-p">problem</span> <span className="cb-i">impact</span> <span className="cb-r">response</span></p>}<ol className={`cb-flow cb-k-${kind}`}>{r.steps.map((s, i) => <li key={i} className={kind === 'chain' ? ['cb-p', 'cb-i', 'cb-r'][Math.min(2, i)] : i === 0 ? 'root' : ''}>{s}</li>)}</ol></>
          )}
        </section>
      ))}
    </div>
  );
}
