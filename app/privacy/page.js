import Link from 'next/link';
import SoftDeleteNote from '../../components/SoftDeleteNote';
import { notFound } from 'next/navigation';
import { IS_PUBLIC } from '../../lib/siteMode';
import { Page, PageHead, Section } from '../../components/ui';
import { Icon } from '../../components/Icon';

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL || '';

export const metadata = { title: 'Privacy Policy' };

// Short, general privacy note (user, 2026-12-18: "promise only what is known ... don't overpromise,
// 2 3 up to 4 lines"). No exact retention periods, mechanisms or providers in public text.
export default function Privacy() {
  if (!IS_PUBLIC) notFound();
  return (
    <Page width="narrow">
      <PageHead icon={<Icon name="lock" size={30} />} title="Privacy Policy" lead="We collect only what we need to run and improve this free service, and we do not sell your data." meta={<span>Last updated 18 December 2026</span>} />
      <Section title="1. What we collect">
        <p>If you create an account: your email address (and, with Google sign-in, your name and photo) and your study records. When anyone uses the site, we may also collect usage and technical information such as pages visited, device and browser, approximate location and IP address.</p>
      </Section>
      <Section title="2. Why we use it">
        <p>To provide the service and save your progress, keep the site and accounts secure, understand how the site is used so we can improve it, and meet legal requirements. We do not use your data for advertising.</p>
      </Section>
      <Section title="3. Sharing">
        <p>We share data only with service providers that help us run the site (such as hosting, database and email), and where the law requires it. We do not sell or rent personal data.</p>
      </Section>
      <Section title="4. Security and retention">
        <p>We take reasonable steps to protect your data. We keep it only as long as needed for the purposes above or as required by law.</p>
      </Section>
      <Section title="5. Your choices and rights">
        <p>Under India&apos;s Digital Personal Data Protection Act, 2023, you may access, correct or delete your data and withdraw consent. You can download or delete your account from <Link href="/account">Your account</Link>, and turn off usage statistics in <Link href="/settings">Settings</Link>.<SoftDeleteNote /></p>
      </Section>
      <Section title="6. Children">
        <p>Accounts are for people aged 18 or older. Anyone can read and practise without an account.</p>
      </Section>
      <Section title="7. Contact and changes">
        <p>{CONTACT ? <>Questions or concerns: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. </> : null}We may update this policy from time to time; the date above shows the latest version.</p>
      </Section>
    </Page>
  );
}
