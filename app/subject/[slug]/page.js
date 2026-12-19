import { notFound } from 'next/navigation';
import { loadSubject, eraConfig } from '../../../lib/notes';
import { subjectPyqStats } from '../../../lib/pyq';
import SubjectView from '../../../components/SubjectView';
import { loadAll } from '../../../lib/notes';
import { subjectMeta } from '../../../lib/seo';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const s = (await loadAll()).subjects.find(x => x.slug === slug);
  return s ? subjectMeta(s) : { title: 'Subject not found', robots: { index: false } };
}

export const dynamic = 'force-dynamic';

export default async function SubjectPage({ params, searchParams }) {
  const { slug } = await params;
  const sp = (await searchParams) || {};
  const data = await loadSubject(slug);
  if (!data) notFound();
  const pyq = await subjectPyqStats(slug);
  return <SubjectView subject={data.subject} introHtml={data.introHtml} pyq={pyq} hasEra={!!(await eraConfig(slug))} paper={typeof sp.paper === 'string' ? sp.paper : null} />;
}
