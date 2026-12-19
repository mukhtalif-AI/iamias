import { loadAll } from '../../lib/notes';
import { SubjectsSection } from '../../components/Dashboard';
import { readSeed } from '../../lib/progressStore';
import { pageMeta } from '../../lib/seo';
import { Page } from '../../components/ui';

export const dynamic = 'force-dynamic';
export const metadata = pageMeta('All UPSC subjects', 'Every Prelims and Mains subject, ordered by how many marks it carries.', '/subjects');

export default async function Subjects() {
  const all = await loadAll();
  const data = { ...all, subjects: all.subjects.map(s => ({ ...s, topics: s.topics.map(({ oneline, hook, file, pyq_years, missing, ...t }) => t) })) };
  return <Page className="subjects"><SubjectsSection data={data} seed={await readSeed()} /></Page>;
}
