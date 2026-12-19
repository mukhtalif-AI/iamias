import { pageMeta } from '../../lib/seo';
import { loadSyllabus } from '../../lib/notes';
import SyllabusTracker from '../../components/SyllabusTracker';
import { Page, PageHead } from '../../components/ui';
import { Icon } from '../../components/Icon';

export const dynamic = 'force-dynamic';
export const metadata = pageMeta('UPSC CSE syllabus 2027, line by line, with free notes', 'Every line of the official UPSC Prelims and Mains syllabus, linked to the free chapter that covers it and to how often UPSC has asked it.', '/syllabus');

export default async function SyllabusPage() {
  const data = await loadSyllabus();
  return (
    <Page width="wide">
      <PageHead icon={<Icon name="syllabus" size={30} />} title="The whole syllabus, line by line" lead={<>Every line of the UPSC syllabus, and how much you have studied.</>} />
      {!data ? <p className="muted">The syllabus file (_data/syllabus-coverage.json) is not in the notes folder yet.</p> : data.error ? <p className="muted">{data.error}</p> : <SyllabusTracker data={data} />}
    </Page>
  );
}
