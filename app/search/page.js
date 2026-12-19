import Link from 'next/link';
import { search, loadSubjectsJson } from '../../lib/notes';
import { loadQuestions } from '../../lib/pyq';
import PyqCard from '../../components/PyqCard';
import { Page, PageHead } from '../../components/ui';
import { Icon } from '../../components/Icon';

export const dynamic = 'force-dynamic';

function hl(text, q) {
  const terms = q.toLowerCase().split(/\s+/).filter(t => t.length > 1).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!terms.length) return text;
  const re = new RegExp(`(${terms.join('|')})`, 'gi');
  return text.split(re).map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p));
}

export default async function SearchPage({ searchParams }) {
  const { q = '', in: where = 'all' } = await searchParams;
  const results = q ? await search(q) : [];
  const { subjects = [] } = await loadSubjectsJson();
  const FOLDERS = { '00_Strategy': 'Strategy', '02_Mains': 'Mains', '05_PYQ': 'Past questions', '06_Current_Affairs': 'Current affairs', '03_Revision': 'Revision' };
  const whereName = w => { const parts = String(w || '').split(' / ').filter(Boolean); const last = parts[parts.length - 1] || ''; return subjects.find(x => x.slug === last)?.name || FOLDERS[last] || FOLDERS[parts[0]] || last.replace(/^\d+_/, '').replace(/[-_]/g, ' '); };
  const notes = results.filter(r => r.href.startsWith('/topic/'));
  const other = results.filter(r => !r.href.startsWith('/topic/'));
  let pyqs = [];
  if (q) {
    const terms = q.toLowerCase().split(/\s+/).filter(t => t.length > 1);
    pyqs = (await loadQuestions()).filter(x => terms.every(t => [x.question, ...(x.statements || []), ...Object.values(x.options || {})].join(' ').toLowerCase().includes(t)));
  }
  const tabs = [['all', 'Everything', results.length + pyqs.length], ['notes', 'Topic notes', notes.length], ['pyq', 'Past questions', pyqs.length], ['other', 'Library', other.length]];
  const show = k => where === 'all' || where === k;
  const Item = ({ r }) => (
    <li><Link href={r.href}>{hl(r.title, q)}</Link> <span className="muted small">{whereName(r.where)}</span><p>{hl(r.snippet, q)}</p></li>
  );
  return (
    <Page>
      <PageHead icon={<Icon name="search" size={30} />} title="Search" />
      <form action="/search" className="bigsearch"><input name="q" defaultValue={q} placeholder="e.g. Article 21, repo rate, Harappan" autoFocus /></form>
      {q && (
        <nav className="tabs">
          {tabs.map(([k, label, n]) => <Link key={k} href={`/search?q=${encodeURIComponent(q)}&in=${k}`} className={where === k ? 'on' : ''}>{label} <small>{n}</small></Link>)}
        </nav>
      )}
      {q && !results.length && !pyqs.length && <p className="muted">Nothing found for “{q}”. Try a shorter word.</p>}
      {show('notes') && notes.length > 0 && <><h2 className="sectionhead">Topic notes</h2><ul className="results">{notes.map(r => <Item key={r.rel} r={r} />)}</ul></>}
      {show('pyq') && pyqs.length > 0 && (
        <>
          <h2 className="sectionhead">Past questions <span className="sr-only">. </span><span className="muted small">{pyqs.length}</span></h2>
          <ul className="pyqlist">{pyqs.slice(0, where === 'pyq' ? 60 : 5).map(x => <PyqCard key={x.id} q={x} />)}</ul>
          {where === 'all' && pyqs.length > 5 && <Link href={`/search?q=${encodeURIComponent(q)}&in=pyq`}>See all {pyqs.length} →</Link>}
        </>
      )}
      {show('other') && other.length > 0 && <><h2 className="sectionhead">Library</h2><ul className="results">{other.map(r => <Item key={r.rel} r={r} />)}</ul></>}
    </Page>
  );
}
