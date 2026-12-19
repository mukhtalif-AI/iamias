import { notFound } from 'next/navigation';
import { IS_PUBLIC } from '../../lib/siteMode';
import AccountPage from '../../components/AccountPage';
import { Page } from '../../components/ui';

export const metadata = { title: 'Your account' };

export default function Account() {
  if (!IS_PUBLIC) notFound(); // the PC site has no accounts: progress is shared through the PC itself
  return (
    <Page>
      <AccountPage />
    </Page>
  );
}
