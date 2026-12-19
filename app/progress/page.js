import { loadAll } from '../../lib/notes';
import Dashboard from '../../components/Dashboard';
import { readSeed } from '../../lib/progressStore';
import { pageMeta } from '../../lib/seo';

export const dynamic = 'force-dynamic';
export const metadata = pageMeta('Your progress', 'Your streak, daily goal, weak spots, doubts, notes and syllabus coverage in one place.', '/progress');

export default async function Progress() {
  const all = await loadAll();
  const data = { ...all, subjects: all.subjects.map(s => ({ ...s, topics: s.topics.map(({ oneline, hook, file, pyq_years, missing, ...t }) => t) })) };
  return <Dashboard data={data} seed={await readSeed()} />;
}
