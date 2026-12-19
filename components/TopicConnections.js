'use client';
// "How this connects": the reason comes first. Links are grouped by subject;
// each card says WHY the two topics are linked. Tapping a card opens the full
// explanation in place, with separate buttons to open the other note.
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { subjectStyle } from '../lib/subjectStyle';
import { SubjectIcon, Icon } from './Icon';

function short(t, n = 34) { return t.length > n ? t.slice(0, n - 1) + '…' : t; }

export default function TopicConnections({ center, links }) {
  const [open, setOpen] = useState(null);
  const groups = useMemo(() => {
    const m = new Map();
    for (const l of links) {
      if (!m.has(l.subject)) m.set(l.subject, { subject: l.subject, name: l.subjectName, items: [] });
      m.get(l.subject).items.push(l);
    }
    // this topic's own subject first, then bigger groups
    return [...m.values()].sort((a, b) => (b.subject === center.subject) - (a.subject === center.subject) || b.items.length - a.items.length);
  }, [links, center.subject]);
  if (!links.length) return null;
  const cs = subjectStyle(center.subject);
  const cross = links.filter(l => l.subject !== center.subject).length;

  return (
    <section className="sec sec-connects">
      <h2><span className="ico"><Icon name="connect" /></span>How this connects</h2>
      <p className="cx2-lead">This topic links to <b>{links.length}</b> other{links.length === 1 ? '' : 's'}{cross ? <>, <b>{cross}</b> in other subjects</> : ''}. Tap one to see why.</p>
      {groups.map(g => {
        const st = subjectStyle(g.subject);
        return (
          <div key={g.subject} className="cx2-group" style={{ '--sc': st.color }}>
            <h3 className="cx2-ghead"><SubjectIcon slug={st.slug} size={24} />{g.name}{g.subject === center.subject ? ' (same subject)' : ''}<small>{g.items.length}</small></h3>
            <ul className="cx2-list">
              {g.items.map(l => {
                const isOpen = open === l.key;
                const reason = l.reasons[0];
                const from = l.dir === 'in' ? short(l.title) : center.title ? short(center.title) : 'This topic';
                const to = l.dir === 'in' ? (center.title ? short(center.title) : 'this topic') : short(l.title);
                return (
                  <li key={l.key} className={`cx2-card ${isOpen ? 'open' : ''} ${l.written ? '' : 'ghost'}`}>
                    <button className="cx2-main" onClick={() => setOpen(isOpen ? null : l.key)} aria-expanded={isOpen}>
                      <span className="cx2-title">{l.title}</span>
                      <span className="cx2-why">{reason || 'Listed as a related topic in this note.'}</span>
                      <span className="cx2-more">{isOpen ? 'Hide' : 'How exactly? ↓'}</span>
                    </button>
                    {isOpen && (
                      <div className="cx2-detail">
                        <div className="cx2-flow" style={{ '--c1': l.dir === 'in' ? st.color : cs.color, '--c2': l.dir === 'in' ? cs.color : st.color }}>
                          <span>{from}</span><b aria-hidden>→</b><span>{to}</span>
                        </div>
                        {l.reasons.length > 0
                          ? l.reasons.map((r, i) => <p key={i} className="cx2-reason">{r}</p>)
                          : <p className="cx2-reason muted">The note lists this as related but doesn&apos;t say why yet. Open both and ask: what does one cause in the other?</p>}
                        <div className="cx2-actions">
                          {l.written ? <Link className="btn primary" href={l.href}>Open “{short(l.title, 28)}” →</Link> : <span className="muted small">That note isn&apos;t written yet.</span>}
                          {l.written && <Link className="btn" href={l.href}><Icon name="learn" /> Read</Link>}
                          <Link className="btn" href={`/map?focus=${l.key}`}><Icon name="connect" /> Its links</Link>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      <p className="small"><Link href={`/map?focus=${center.subject}/${center.id}`}>Walk through connections one topic at a time →</Link></p>
    </section>
  );
}
