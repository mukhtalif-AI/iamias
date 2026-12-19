import WeakSpots from '../../components/WeakSpots';
import { Page, PageHead } from '../../components/ui';
import { Icon } from '../../components/Icon';

export const dynamic = 'force-dynamic';

export default async function WeakPage() {
  let map = null;
  try { const { indiaLand } = await import('../../lib/indiaMap.js'); map = await indiaLand(); } catch {}
  return (
    <Page width="wide">
      <PageHead icon={<Icon name="weak" size={30} />} title="My weak spots" lead={<>Questions you got wrong come back here. Three right in a row clears one.</>} />
      <WeakSpots map={map} />
    </Page>
  );
}
