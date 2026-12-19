import { listPapers } from '../../lib/pyq';
import PyqReader from '../../components/PyqReader';
import { redirect } from 'next/navigation';
import { IS_PUBLIC } from '../../lib/siteMode';

export const dynamic = 'force-dynamic';

export default async function PyqPage() {
  // Public site: no paper PDFs or uploads, only the question browser.
  if (IS_PUBLIC) redirect('/pyq/questions');
  const papers = await listPapers();
  return <PyqReader papers={papers} />;
}
