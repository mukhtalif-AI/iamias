import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { IS_PUBLIC } from '../../lib/siteMode';
import OwnerDashboard from '../../components/OwnerDashboard';
import '../design/owner.css';

// Private owner dashboard: PC site only, and only opened on the PC itself (http://localhost:3000/owner).
// Not on the public site at all (404), not linked from any menu. Data comes from /api/owner (same checks).
export const metadata = IS_PUBLIC ? {} : { title: 'Owner', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const LOCAL = ['localhost', '127.0.0.1', '[::1]', '::1'];
async function LocalOnly() {
  const host = ((await headers()).get('host') || '').replace(/:\d+$/, '').toLowerCase();
  if (!LOCAL.includes(host)) notFound();
  return <OwnerDashboard />;
}

export default function OwnerPage() {
  if (IS_PUBLIC) notFound();
  return <LocalOnly />;
}
