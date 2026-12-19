'use client';
import { useState } from 'react';
import { useDoubts, DoubtItem } from './Doubts';
import { downloadFile } from '../lib/exportNotes';
import { Row, Tabs } from './ui';
import { Icon } from './Icon';

function toMd(list) {
  const out = ['# My doubts', ''];
  for (const d of list) {
    out.push(`## ${(d.question || d.quote || 'Doubt').split('\n')[0].slice(0, 90)}`, '', `- Where: [${[d.chapter_title, d.scene_title].filter(Boolean).join(' · ') || d.page}](${d.href})`, `- Saved: ${d.asked_at.slice(0, 10)} · ${d.status === 'cleared' ? 'cleared' : 'to clear'}`, '');
    if (d.quote) out.push(`> ${d.quote}`, '');
    if (d.question) out.push(d.question, '');
    if (d.my_note) out.push('**What I found**', '', d.my_note, '');
  }
  return out.join('\n');
}

export default function DoubtsPage() {
  const list = useDoubts(null);
  const [view, setView] = useState('open');
  if (!list) return <p className="muted">Loading…</p>;
  const open = list.filter(d => d.status === 'open'), done = list.filter(d => d.status === 'cleared');
  const shown = (view === 'open' ? open : done).slice().sort((a, b) => b.asked_at.localeCompare(a.asked_at));
  if (!list.length) return <p className="muted">No doubts yet. Select a line while reading and tap <b><Icon name="doubt" /> Doubt</b>.</p>;
  return (
    <>
      <Row className="doubts-bar">
        <Tabs label="Doubts" value={view} items={[{ id: 'open', label: 'To clear', note: ` ${open.length}`, onClick: () => setView('open') }, { id: 'done', label: 'Cleared', note: ` ${done.length}`, onClick: () => setView('done') }]} />
        <button className="btn sm" onClick={() => downloadFile('my-doubts.md', toMd(list), 'text/markdown')}>⬇ Export (.md)</button>
      </Row>
      {shown.length ? <ul className="doubt-list big">{shown.map(d => <DoubtItem key={d.id} d={d} showWhere />)}</ul> : <p className="muted">{view === 'open' ? 'All clear. Nothing left to look up.' : 'Nothing cleared yet.'}</p>}
    </>
  );
}
