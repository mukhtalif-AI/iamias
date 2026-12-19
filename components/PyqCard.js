import Link from 'next/link';
import { IS_PUBLIC } from '../lib/siteMode';

const nice = s => String(s || '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());

// One past question. Prelims: statements + options. Mains: marks and word limit.
export default function PyqCard({ q, subjectName, compact = false }) {
  const isMains = q.exam === 'mains';
  return (
    <li className={`pyqcard ${isMains ? 'mains' : 'prelims'} ${compact ? 'compact' : ''}`}>
      <div className="pqmeta">
        <span className={`examtag ${isMains ? 'm' : 'p'}`}>{isMains ? 'Mains' : 'Prelims'} {q.year}</span>
        <span className="muted small">{q.paper} · Q{q.q_no}</span>
        {q.subject && <Link className="small" href={`/pyq/questions?subject=${q.subject}`}>{subjectName || nice(q.subject)}</Link>}
        {q.qtype && <span className="muted small">{nice(q.qtype)}</span>}
        {!IS_PUBLIC && q.needs_review && <span className="ocrflag" title={(q.issues || []).join('; ') || 'The text was read by OCR and may have mistakes'}>OCR check needed{q.page ? `, see PDF p.${q.page}` : ''}</span>}
        <span className="spacer" />
        {isMains && q.marks && <span className="chip">{q.marks} marks{q.word_limit ? ` · ${q.word_limit} words` : ''}</span>}
      </div>
      <p className="pq">{q.question}</p>
      {!compact && q.statements?.length > 0 && <ol className="stmts">{q.statements.map((s, i) => <li key={i}>{s.replace(/^\s*\d+\s*[.)]\s*/, '')}</li>)}</ol>}
      {!compact && q.question_tail && <p className="pq pqtail">{q.question_tail}</p>}
      {!compact && q.options && Object.values(q.options).some(Boolean) && (
        <div className="pqopts">{Object.entries(q.options).map(([k, v]) => <span key={k}><b>({k})</b> {v}</span>)}</div>
      )}
    </li>
  );
}
