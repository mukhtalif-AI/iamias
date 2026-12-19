// One question's stem, the same everywhere: a bank question (stem + numbered statements),
// a real past question, or a fill-the-blank card.
export function questionLabel(q) {
  if (q.upsc) return `UPSC Prelims ${q.upsc}`;
  if (q.bank) return q.statements ? 'Prelims style · statements' : 'Prelims style';
  if (q.prompt) return 'UPSC asked';
  return q.kind === 'year' ? 'Which year?' : 'Fill the blank';
}

export default function QuestionStem({ q, picked }) {
  if (q.bank) return (
    <div className="qstem">
      <p className="clozetext qtext">{q.text}</p>
      {q.statements && <ol className="qstatements" type={q.numbering === 'roman' ? 'I' : '1'}>{q.statements.map((s, i) => <li key={i}>{s}</li>)}</ol>}
      {(q.tail || q.statements) && <p className="clozetext qask">{q.tail || 'Which of the statements given above is/are correct?'}</p>}
    </div>
  );
  if (q.prompt) return <p className="clozetext">{q.text}{picked && <> <span className={`blank ${picked === q.answer ? 'right' : 'wrongb'}`}>{q.answer}</span></>}</p>;
  const parts = q.text.split('_____');
  return <p className="clozetext">{parts[0]}<span className={`blank ${picked ? (picked === q.answer ? 'right' : 'wrongb') : ''}`}>{picked ? q.answer : '?'}</span>{parts.slice(1).join('_____')}</p>;
}

export function QuestionWhy({ q, picked }) {
  if (!picked || !q.explain) return null;
  const ok = picked === q.answer;
  return <p className={`qwhy ${ok ? 'ok' : 'no'}`}><b>{ok ? 'Right.' : `Answer: ${q.answer}.`}</b>{q.keyNote && <small className="qkeynote"> ({q.keyNote})</small>} {q.explain}</p>;
}
