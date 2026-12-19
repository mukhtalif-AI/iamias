import Link from 'next/link';
import { notFound } from 'next/navigation';
import { IS_PUBLIC } from '../../lib/siteMode';
import { ROOT } from '../../lib/notes';
import { checkAll } from '../../lib/noteCheck';
import { Page, PageHead } from '../../components/ui';
import { Icon } from '../../components/Icon';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Note checker' };

// Thin page: the note checker (lib/noteReader.js checkNote + engines' rules) over every chapter.
export default function Checker({ searchParams }) {
  if (IS_PUBLIC) notFound(); // the note checker is a tool for the PC only
  const r = checkAll(ROOT);
  const rows = r.rows.filter(x => x.issues.length).sort((a, b) => b.issues.filter(i => i.level === 'error').length - a.issues.filter(i => i.level === 'error').length);
  return (
    <Page width="wide" className="checker">
      <PageHead icon={<Icon name="check" size={30} />} title="Note checker" lead={<>Every chapter checked. <b>Errors</b> break a page, <b>warnings</b> weaken it.</>} />
      <p className="ck-sum"><b>{r.chapters}</b> chapters · <b className="ck-err">{r.errors} errors</b> · <b className="ck-warn">{r.warns} warnings</b> · {r.rows.reduce((n, x) => n + x.questions, 0).toLocaleString('en-IN')} quiz questions</p>
      {rows.map(row => {
        const id = row.file.replace(/\.md$/, '');
        return (
          <details key={row.rel} className="ck-row" open={row.issues.some(i => i.level === 'error')}>
            <summary>
              <span className="ck-title">{row.title || row.file}</span>
              <span className="small muted" style={{ overflowWrap: "anywhere" }}> {row.rel}</span>
              {row.issues.some(i => i.level === 'error') && <span className="ck-pill err">{row.issues.filter(i => i.level === 'error').length} errors</span>}
              <span className="ck-pill">{row.issues.filter(i => i.level === 'warn').length} warnings</span>
            </summary>
            <p className="small"><Link href={`/topic/${row.subject}/${id}`}>Open the chapter</Link> · {row.format} format · {row.questions} questions</p>
            <ul className="ck-list">
              {row.issues.map((i, k) => <li key={k} className={i.level}><code>L{i.line}</code> <span className="ck-rule">{i.rule}</span> {i.msg}</li>)}
            </ul>
          </details>
        );
      })}
    </Page>
  );
}
