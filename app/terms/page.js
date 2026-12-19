import Link from 'next/link';
import { notFound } from 'next/navigation';
import { IS_PUBLIC } from '../../lib/siteMode';
import { Page, PageHead, Section } from '../../components/ui';

const NAME = process.env.NEXT_PUBLIC_SITE_NAME || 'Mission UPSC 2027';
const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL || '';
export const metadata = { title: 'Terms of Use' };

// Short, general terms (user, 2026-12-18: keep it short, don't overpromise). Notes are original work.
export default function Terms() {
  if (!IS_PUBLIC) notFound();
  return (
    <Page width="narrow">
      <PageHead icon="©" title="Terms of Use" lead={`${NAME} offers free study material for UPSC Civil Services preparation. By using the site, you agree to these terms.`} meta={<span>Last updated 18 December 2026</span>} />
      <Section title="1. Use of the material">
        <p>You may read, study and share links to the material for your own non-commercial preparation. You may not copy, republish, sell or bulk-download it, or use it to train automated systems, without our written permission.</p>
      </Section>
      <Section title="2. Ownership">
        <p>© 2026 {NAME}. All rights reserved. UPSC question papers belong to the Union Public Service Commission; maps and photos from open sources keep their own licences.</p>
      </Section>
      <Section title="3. No guarantee">
        <p>We work to keep the material accurate, but it is provided &ldquo;as is&rdquo; and may contain errors. Check exam details with official UPSC notices. We are not affiliated with UPSC or any government body.</p>
      </Section>
      <Section title="4. Accounts">
        <p>Accounts are for people aged 18 or older and are personal. We may suspend or remove accounts that misuse the service. See our <Link href="/privacy">Privacy Policy</Link>.</p>
      </Section>
      <Section title="5. Contributions">
        <p>Contributions are voluntary support for the site, not payment for any service, and are generally non-refundable.</p>
      </Section>
      <Section title="6. Changes and law">
        <p>We may change the site or these terms at any time. These terms are governed by the laws of India.{CONTACT ? <> Questions: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</> : null}</p>
      </Section>
    </Page>
  );
}
