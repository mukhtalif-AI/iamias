import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Page, PageHead } from '../../components/ui';
import { SHOW_DONATE, UPI_ID, UPI_NAME, SITE_NAME } from '../../lib/siteMode';
import ChaiPay from '../../components/ChaiPay';
import { Icon } from '../../components/Icon';

export const metadata = { title: 'Support us', description: `Help keep ${SITE_NAME} free for every aspirant.` };

export default function SupportPage() {
  if (!SHOW_DONATE) notFound();
  return (
    <Page className="support">
      <PageHead icon={<Icon name="heart" size={30} />} title="Support us" lead={<>{SITE_NAME} is free, with no ads. A small gift keeps it running.</>} />
      <div className="sup-grid">
        <section className="sup-card">
          <h2>Choose an amount</h2>
          <ChaiPay upi={UPI_ID} name={UPI_NAME} note={`Support for ${SITE_NAME}`} />
        </section>
      </div>
    </Page>
  );
}
