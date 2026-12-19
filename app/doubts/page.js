import DoubtsPage from '../../components/DoubtsPage';
import { Page, PageHead } from '../../components/ui';
import { Icon } from '../../components/Icon';

export const metadata = { title: 'My doubts' };

export default function Page_() {
  return (
    <Page width="narrow">
      <PageHead icon={<Icon name="doubt" size={30} />} title="My doubts" lead="Doubts you saved while reading. Clear them after the chapter." />
      <DoubtsPage />
    </Page>
  );
}
