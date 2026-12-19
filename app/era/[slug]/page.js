import { notFound } from 'next/navigation';
import { loadEra } from '../../../lib/notes';
import EraExplorer from '../../../components/EraExplorer';
import { subjectStyle } from '../../../lib/subjectStyle';
import { Page, PageHead } from '../../../components/ui';
import { SubjectIcon, Icon } from '../../../components/Icon';

export const dynamic = 'force-dynamic';

export default async function EraPage({ params, searchParams }) {
  const { slug } = await params;
  const { y = '' } = await searchParams;
  const era = await loadEra(slug);
  if (!era) notFound();
  const st = subjectStyle(slug);
  return (
    <Page width="wide" color={st.color}>
      <PageHead icon={<SubjectIcon slug={st.slug} size={64} />} title={<>{era.name}: the whole story on one line</>} lead={<>Tap any dot to see what happened.</>} />
      <EraExplorer era={era} focusYear={+y || null} />
    </Page>
  );
}
