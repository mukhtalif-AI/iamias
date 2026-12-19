const PLABEL = { must: 'Must do', good: 'Good to do', low: 'Low' };

export function PriorityBadge({ p }) {
  return <span className={`badge p-${p}`}>{PLABEL[p] || p || '—'}</span>;
}

export function NoteBadge({ written, status }) {
  if (!written) return <span className="badge ghost">Note not written yet</span>;
  return <span className="badge ok">Note: {status === 'done' ? 'ready' : status}</span>;
}

export function StatusDot({ written, state, title }) {
  const cls = !written ? 'empty' : state === 'todo' ? 'unread' : state;
  return <i className={`dot ${cls}`} title={`${title}: ${!written ? 'note not written' : state}`} />;
}
