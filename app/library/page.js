import { pageMeta } from '../../lib/seo';
import Link from 'next/link';
import { loadLibrary } from '../../lib/notes';
import { Page, PageHead } from '../../components/ui';
import { SubjectIcon, Icon } from '../../components/Icon';

export const dynamic = 'force-dynamic';
export const metadata = pageMeta('UPSC notes library: revision sheets, strategy and PYQ analysis', 'All free UPSC notes in one place: subject guides, revision sheets, strategy pages and previous-year question analysis.', '/library');

const ICONS = { '00_Strategy': 'compass', '02_Mains': 'pen', '03_Optional': 'placement', '04_Revision_Sheets': 'sheet', '05_PYQ': 'pyq', '06_Current_Affairs': 'news' };

export default async function Library() {
  const groups = await loadLibrary();
  const filled = groups.filter(g => g.docs.some(d => !d.empty));
  const empty = groups.filter(g => !g.docs.some(d => !d.empty));
  return (
    <Page>
      <PageHead icon={<Icon name="library" size={30} />} title="Library" lead={<>Strategy, Mains, revision sheets and current affairs.</>} />
      <div className="libgrid">
        {filled.map(g => {
          const docs = g.docs.filter(d => !d.empty);
          return (
            <section key={g.dir} className="libgroup">
              <h2><span className="semoji sm"><Icon name={ICONS[g.dir] || 'folder'} size={18} /></span>{g.name} <span className="muted small">{docs.length} {docs.length === 1 ? "file" : "files"}</span></h2>
              <ul className="docrows">
                {docs.map(d => (
                  <li key={d.rel}><Link href={d.href}><span className="docname">{d.title}</span>{d.folder && <span className="muted small">{d.folder}</span>}<span className="arrow">→</span></Link></li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {empty.length > 0 && <p className="muted small">Nothing written yet in: {empty.map(g => g.name).join(', ')}.</p>}
    </Page>
  );
}
