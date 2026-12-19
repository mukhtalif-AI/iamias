import { loadAtlas } from '../../lib/notes';
import Atlas from '../../components/Atlas';
import { Page, PageHead } from '../../components/ui';
import { Icon } from '../../components/Icon';

export const dynamic = 'force-dynamic';

export default async function AtlasPage() {
  const atlas = await loadAtlas();
  return (
    <Page width="wide">
      <PageHead icon={<Icon name="map" size={30} />} title="Atlas" lead={<>Every place in the notes, on one map. Tap one to see its chapters.</>} />
      <Atlas atlas={atlas} />
    </Page>
  );
}
