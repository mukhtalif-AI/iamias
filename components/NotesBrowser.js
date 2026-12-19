'use client';
import { useEffect, useMemo, useState } from 'react';
import { marked } from 'marked';
import { readHighlights } from './SelectNote';
import { mdToHtml, tagsIn, todosIn } from '../lib/noteFormat';
import { exportMarkdown, exportWord, notesMarkdown, downloadFile } from '../lib/exportNotes';
import Link from 'next/link';
import { IS_PUBLIC } from '../lib/siteMode';
import { SubjectIcon, Icon } from './Icon';

export default function NotesBrowser({ folders, items }) {
  const [q, setQ] = useState('');
  const [folder, setFolder] = useState('all');
  const [hl, setHl] = useState({});
  const [tag, setTag] = useState('');
  const [view, setView] = useState('notes'); // notes | revise
  const [rich, setRich] = useState('');
  const allTags = useMemo(() => { const c = {}; items.forEach(n => tagsIn(n.text).forEach(t => { c[t] = (c[t] || 0) + 1; })); return Object.entries(c).sort((a, b) => b[1] - a[1]); }, [items]);
  const todos = useMemo(() => items.flatMap(n => todosIn(n.text).filter(t => !t.done).map(t => ({ ...t, n }))), [items]);
  useEffect(() => setHl(readHighlights()), []);
  const [printing, setPrinting] = useState(false);
  const named = useMemo(() => items.map(n => ({ ...n, folderName: (folders.find(f => f.id === n.folder) || {}).name || n.folder })), [items, folders]);
  const nHl = Object.values(hl).reduce((a, l) => a + l.length, 0);
  const doPrint = () => { setPrinting(true); setTimeout(() => { window.print(); setPrinting(false); }, 150); };
  const exportBar = (
    <div className="nb-export" role="group" aria-label="Export">
      <span className="small muted">Export {items.length} note{items.length === 1 ? '' : 's'}{nHl ? ` and ${nHl} highlight${nHl === 1 ? '' : 's'}` : ''}:</span>
      <button className="sm" onClick={() => exportMarkdown(named, hl)}>⬇ Markdown (.md)</button>
      <button className="sm" onClick={() => exportWord(named, hl)}>⬇ Word (.doc)</button>
      <button className="sm" onClick={doPrint}><Icon name="print" /> Print / PDF</button>
    </div>
  );
  const printView = printing && <div className="nb-print md" dangerouslySetInnerHTML={{ __html: marked.parse(notesMarkdown(named, hl)) }} />;
  const [openId, setOpenId] = useState(items[0] ? items[0].folder + '/' + items[0].file : null);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items.filter(n => (folder === 'all' || n.folder === folder) && (!tag || tagsIn(n.text).includes(tag)) && (!t || n.title.toLowerCase().includes(t) || n.text.toLowerCase().includes(t)));
  }, [items, q, folder, tag]);
  const cur = shown.find(n => n.folder + '/' + n.file === openId) || shown[0];
  useEffect(() => { setRich(cur ? mdToHtml(cur.text) : ''); }, [cur?.text]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items.length && !nHl) return (
    <div className="panel center">
      <h2>No notes yet</h2>
      <p className="muted">Open any chapter, tap Note and write. It saves by itself.</p>
    </div>
  );
  const flat = x => x.replace(/<[^>]+>/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s*(>|-|\d+\.)\s*(\[[ x]\]\s*)?/gim, '').replace(/[*#_`]+/g, '').replace(/\s+/g, ' ').trim();
  const snippet = n => {
    const txt = flat(n.text);
    const t = q.trim().toLowerCase(); if (!t) return txt.slice(0, 110);
    const i = txt.toLowerCase().indexOf(t); return i < 0 ? txt.slice(0, 110) : '…' + txt.slice(Math.max(0, i - 40), i + 80) + '…';
  };
  return (
    <>
    {exportBar}
    {printView}
    <div className="nb">
      <aside className="nb-side">
        <input className="nb-search" placeholder="Search my notes…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search my notes" />
        <div className="nb-views">
          <button className={view === 'notes' ? 'on' : ''} onClick={() => setView('notes')}><Icon name="notes" /> Notes</button>
          <button className={view === 'revise' ? 'on' : ''} onClick={() => setView('revise')}><Icon name="syllabus" /> To revise <span>{todos.length}</span></button>
        </div>
        {allTags.length > 0 && (
          <div className="nb-tags">{allTags.map(([t, c]) => <button key={t} className={`ntag${tag === t ? ' on' : ''}`} onClick={() => setTag(tag === t ? '' : t)}>#{t} <small>{c}</small></button>)}</div>
        )}
        <button className={`nb-folder ${folder === 'all' ? 'on' : ''}`} onClick={() => setFolder('all')}><Icon name="folder" /> All <span>{items.length}</span></button>
        {folders.map(f => (
          <div key={f.id}>
            <button className={`nb-folder ${folder === f.id ? 'on' : ''}`} style={{ '--sc': f.color }} onClick={() => setFolder(f.id)}>{f.icon ? <Icon name={f.icon} size={18} /> : <SubjectIcon slug={f.id} size={20} className="inl" />} {f.name} <span>{items.filter(n => n.folder === f.id).length}</span></button>
            {(folder === f.id || folder === 'all') && (
              <ul className="nb-files">
                {shown.filter(n => n.folder === f.id).map(n => (
                  <li key={n.file}><button className={cur === n ? 'on' : ''} onClick={() => setOpenId(n.folder + '/' + n.file)}><b>{n.title}</b><small>{snippet(n)}</small></button></li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </aside>
      <section className="nb-main">
        {view === 'revise' ? (
          <>
            <h2 style={{ marginTop: 0 }}><Icon name="syllabus" /> To revise</h2>
            <p className="small muted">Every unticked checkbox from all your notes. Tick them inside the page&apos;s notepad when done.</p>
            {todos.length ? <ul className="nb-todos">{todos.map((t, i) => <li key={i}><span className="nb-box" aria-hidden /> <span>{t.text}</span> <Link className="small" href={t.n.page}>{t.n.title}</Link></li>)}</ul> : <p className="muted">Nothing to revise yet. In any notepad press Revise (or type [] and a space) to add a checkbox.</p>}
          </>
        ) : cur ? (
          <>
            <div className="row wrap">
              <h2 style={{ margin: 0 }}>{cur.title}</h2>
              <span className="spacer" />
              <button className="sm" onClick={() => downloadFile(`${cur.title.replace(/[^\w\- ]+/g, '').trim().slice(0, 60) || 'note'}.md`, notesMarkdown([{ ...cur, folderName: '' }], hl[cur.page] ? { [cur.page]: hl[cur.page] } : {}), 'text/markdown')}>⬇ This note</button>
              <Link className="btn primary sm" href={cur.page}>Open the page →</Link>
            </div>
            <p className="small muted">{!IS_PUBLIC && <code>my-notes/{cur.folder}/{cur.file}</code>}{cur.updated ? ` · last edited ${new Date(cur.updated).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</p>
            <div className="md nb-body np-edit" dangerouslySetInnerHTML={{ __html: rich || cur.html }} />
          </>
        ) : <p className="muted">{items.length ? <>Nothing matches “{q}”.</> : 'No written notes yet; your highlights are in the export.'}</p>}
        {cur && hl[cur.page]?.length > 0 && (
          <div className="nb-hl"><h3><Icon name="highlight" /> Highlights on this page</h3><ul>{hl[cur.page].map(h => <li key={h.t}>{h.t}{h.s ? <small> · {h.s}</small> : null}</li>)}</ul></div>
        )}
      </section>
    </div>
    </>
  );
}
