import { listNotes } from '../../lib/myNotes';
import { loadAll, renderMd } from '../../lib/notes';
import { subjectStyle } from '../../lib/subjectStyle';
import NotesBrowser from '../../components/NotesBrowser';
import { Page, PageHead } from '../../components/ui';
import PublicNotes from '../../components/PublicNotes';
import { IS_PUBLIC } from '../../lib/siteMode';
import { Icon } from '../../components/Icon';

export const dynamic = 'force-dynamic';

const EXTRA = { general: ['General pages', 'folder'], pyq: ['Past questions', 'pyq'], 'current-affairs': ['Current affairs', 'news'] };

export default async function NotesPage() {
  if (IS_PUBLIC) {
    let names = {};
    try { const { subjects } = await loadAll(); names = Object.fromEntries(subjects.map(s => [s.slug, s.name])); } catch {}
    return (
      <Page width="wide">
        <PageHead icon={<Icon name="notes" size={30} />} title="My notes" lead={<>Everything you wrote in the notepad, by chapter.</>} />
        <PublicNotes names={names} />
      </Page>
    );
  }
  const notes = await listNotes();
  let names = {};
  try { const { subjects } = await loadAll(); names = Object.fromEntries(subjects.map(s => [s.slug, s.name])); } catch {}
  const folders = [...new Set(notes.map(n => n.folder))].map(f => ({ id: f, name: names[f] || EXTRA[f]?.[0] || f, icon: EXTRA[f]?.[1] || null, color: subjectStyle(f).color }));
  folders.sort((a, b) => a.name.localeCompare(b.name));
  const items = notes.map(n => ({ ...n, html: renderMd(n.text) }));
  return (
    <Page width="wide">
      <PageHead icon={<Icon name="notes" size={30} />} title="My notes" lead={<>Everything you wrote in the notepad, by chapter.</>} />
      <NotesBrowser folders={folders} items={items} />
    </Page>
  );
}
