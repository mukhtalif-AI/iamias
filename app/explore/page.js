import { Page, PageHead } from '../../components/ui';
import { HubCards } from '../../components/Dashboard';
import { Icon } from '../../components/Icon';
import { pageMeta } from '../../lib/seo';
import { IS_PUBLIC, isPcOnlyPage } from '../../lib/siteMode';

export const metadata = pageMeta('Explore', 'Past UPSC questions, the connections between topics, the atlas of places and the library.', '/explore');

const ITEMS = [
  [IS_PUBLIC ? '/pyq/questions' : '/pyq', 'pyq', 'Past questions', 'UPSC Prelims papers, question by question'],
  ['/map', 'connect', 'Connections', 'How one topic leads to another, across subjects'],
  ['/atlas', 'map', 'Atlas', 'Every place, river and species from the notes, on one map'],
  ['/library', 'library', 'Library', 'Strategy, Mains notes, revision sheets and current affairs'],
].filter(([h]) => !IS_PUBLIC || !isPcOnlyPage(h));

export default function Explore() {
  return (
    <Page className="explore">
      <PageHead icon={<Icon name="compass" size={30} />} title="Explore" lead="Everything beyond today's lesson: past papers, links between topics, maps and the library." />
      <HubCards items={ITEMS} />
    </Page>
  );
}
