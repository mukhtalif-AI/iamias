import { notFound } from 'next/navigation';
import Link from 'next/link';
import { loadDoc } from '../../../lib/notes';
import ScrollProgress from '../../../components/ScrollProgress';
import { IS_PUBLIC } from '../../../lib/siteMode';

export const dynamic = 'force-dynamic';

const slugify = s => s.replace(/<[^>]+>/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default async function DocPage({ params }) {
  const { path } = await params;
  const d = await loadDoc(path);
  if (!d) notFound();
  const toc = [];
  const html = d.html.replace(/<h2>([\s\S]*?)<\/h2>/g, (m, inner) => {
    const id = slugify(inner) || 's' + toc.length;
    toc.push({ id, text: inner.replace(/<[^>]+>/g, '') });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).length;
  return (
    <div className="page topic2">
      <ScrollProgress />
      <p className="crumbs"><Link href="/library">Library</Link> / {d.rel.split('/').slice(0, -1).join(' / ')}</p>
      <div className="topicgrid">
        <article className="md doc">
          <p className="muted small">{Math.max(1, Math.round(words / 200))} min read</p>
          <div dangerouslySetInnerHTML={{ __html: html }} />
          {!IS_PUBLIC && <p className="muted small">File: UPSC_Calude/{d.rel}</p>}
        </article>
        {toc.length > 2 && (
          <aside className="topicside">
            <nav className="sidebox sidetoc docs">
              <h3>On this page</h3>
              {toc.map(t => <a key={t.id} href={`#${t.id}`}>{t.text}</a>)}
            </nav>
          </aside>
        )}
      </div>
    </div>
  );
}
