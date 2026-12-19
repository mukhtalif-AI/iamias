import Settings from '../../components/Settings';
import { loadAll } from '../../lib/notes';
export const dynamic = 'force-dynamic';
export default async function Page() { const all = await loadAll(); return <Settings exam={all.exam} />; }
