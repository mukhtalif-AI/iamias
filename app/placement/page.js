import { loadAll, loadPractice } from '../../lib/notes';
import { pickPlacement } from '../../lib/placementEngine';
import Placement from '../../components/Placement';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Find your level' };

export default async function PlacementPage() {
  const all = await loadAll();
  const { clozes } = await loadPractice();
  const path = all.subjects.flatMap(s => s.topics.filter(t => t.written).map(t => ({ key: `${s.slug}/${t.id}`, subject: s.slug, subjectName: s.name, id: t.id, title: t.title })));
  const sets = pickPlacement(clozes, path);
  return <Placement sets={sets} />;
}
