import { loadGraph, loadStorylines } from '../../lib/notes';
import ConnectionExplorer from '../../components/ConnectionExplorer';
import { Page, PageHead } from '../../components/ui';
import { Icon } from '../../components/Icon';

export const dynamic = 'force-dynamic';

export default async function MapPage({ searchParams }) {
  const { focus = '' } = await searchParams;
  const [graph, storylines] = await Promise.all([loadGraph(), loadStorylines()]);
  return (
    <Page width="wide">
      <PageHead icon={<Icon name="connect" size={30} />} title="Connections" lead={<>See what each topic links to, and why.</>} />
      <ConnectionExplorer graph={graph} storylines={storylines} initialFocus={focus || null} />
    </Page>
  );
}
