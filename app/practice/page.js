import { loadAll } from '../../lib/notes';
import PracticeArena from '../../components/PracticeArena';

export const dynamic = 'force-dynamic';

export default async function Practice({ searchParams }) {
  const { mode = 'cards', subject = 'all' } = await searchParams;
  const { subjects } = await loadAll();
  return <PracticeArena subjects={subjects.map(s => ({ slug: s.slug, name: s.name }))} initialMode={mode} initialSubject={subject} />;
}
