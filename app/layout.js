import SelectNote from '../components/SelectNote';
import { DoubtBox, PageDoubts } from '../components/Doubts';
import { isCsat, isMainsOnly, papersOf } from '../lib/examMap';
import { BackButton, Crumbs, Contents } from '../components/PageNav';
import '@fontsource-variable/literata/wght.css';
import '@fontsource-variable/funnel-display/wght.css';
import '@fontsource-variable/funnel-sans/wght.css';
import './design/tokens.css';
import './globals.css';
import './design/ui.css';
import './design/account.css';
import Link from 'next/link';
import ThemeToggle from '../components/ThemeToggle';
import TextSize from '../components/TextSize';
import DisplayMenu from '../components/DisplayMenu';
import OfflineReady from '../components/OfflineReady';
import SearchBox from '../components/SearchBox';
import Celebrate from '../components/Celebrate';
import NavLinks from '../components/NavLinks';
import FocusToggle from '../components/FocusToggle';
import SubjectsMenu from '../components/SubjectsMenu';
import ContinueChip from '../components/ContinueChip';
import WeakToast from '../components/WeakToast';
import NotePad from '../components/NotePad';
import ForceLock from '../components/ForceLock';
import SyncStatus from '../components/SyncStatus';
import MobileTabs from '../components/MobileTabs';
import PublicBoot from '../components/PublicBoot';
import AccountChip from '../components/AccountChip';
import CopyGuard from '../components/CopyGuard';
import { IS_PUBLIC, COPY_GUARD, SITE_NAME, SITE_SHORT, SHOW_DONATE } from '../lib/siteMode';
import { loadAll, eraConfig } from '../lib/notes';
import { subjectStyle } from '../lib/subjectStyle';
import { SITE_URL, SITE_TAGLINE, SITE_DESCRIPTION, jsonLd, siteLd } from '../lib/seo';
import { Icon } from '../components/Icon';

export const dynamic = 'force-dynamic';

async function buildNav() {
  try {
    const { subjects } = await loadAll();
    return await Promise.all(subjects.map(async s => ({
      slug: s.slug, name: s.name, ...subjectStyle(s.slug), era: !!(await eraConfig(s.slug)), group: isCsat(s) ? 'csat' : isMainsOnly(s) ? 'mains' : 'prelims', papers: papersOf(s.slug),
      topics: s.topics.map(t => ({ id: t.id, title: t.title, written: t.written })),
    })));
  } catch { return []; }
}

export const metadata = IS_PUBLIC
  ? {
      metadataBase: new URL(SITE_URL),
      title: { default: `${SITE_NAME}: ${SITE_TAGLINE} (UPSC CSE 2027)`, template: `%s · ${SITE_NAME}` },
      description: SITE_DESCRIPTION,
      applicationName: SITE_NAME,
      manifest: '/manifest.webmanifest',
      keywords: ['UPSC notes', 'free UPSC notes', 'UPSC 2027', 'UPSC Prelims notes', 'UPSC Mains notes', 'IAS preparation', 'UPSC PYQ', 'NCERT based notes'],
      robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-snippet': -1, 'max-image-preview': 'large' } },
      openGraph: { type: 'website', siteName: SITE_NAME, locale: 'en_IN', url: '/', title: `${SITE_NAME}: ${SITE_TAGLINE}`, description: SITE_DESCRIPTION, images: [{ url: '/og.png', width: 1200, height: 630, alt: `${SITE_NAME}: ${SITE_TAGLINE}` }] },
      twitter: { card: 'summary_large_image', title: `${SITE_NAME}: ${SITE_TAGLINE}`, description: SITE_DESCRIPTION, images: ['/og.png'] },
      icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/icon-32.png', sizes: '32x32' }, { url: '/icon-192.png', sizes: '192x192' }], apple: '/icon-180.png' },
      // Google Search Console "HTML tag" check: put only the content="..." value in NEXT_PUBLIC_GSC_VERIFICATION.
      ...(process.env.NEXT_PUBLIC_GSC_VERIFICATION && { verification: { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION, ...(process.env.NEXT_PUBLIC_BING_VERIFICATION && { other: { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_VERIFICATION } }) } }),
    }
  : { title: { default: SITE_NAME, template: '%s · Mission UPSC' }, description: 'Interactive notes from UPSC_Calude', robots: { index: false, follow: false } };

// Applies the saved theme before paint on EVERY route. If React ever re-renders <html> (a hydration
// mismatch on one page re-creates the root and drops these attributes: the user saw /progress turn
// light on refresh), the observer puts them straight back.
const themeScript = `(function(){function A(){try{var d=document.documentElement,t=localStorage.getItem('upsc.theme');var q=/[?&]theme=(light|dark|night)/.exec(location.search);if(q)t=q[1];if(!t)t='light';if(t==='black')t='night';var th=t==='light'?'light':'dark';if(d.dataset.theme!==th)d.dataset.theme=th;if(t==='night'){if(d.dataset.night!=='on')d.dataset.night='on'}else if(d.dataset.night)delete d.dataset.night;var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',t==='night'?'#121110':t==='dark'?'#121a1e':'#f7f9fa');if(!d.dataset.focus)d.dataset.focus=localStorage.getItem('upsc.focus')||'off';var z=+localStorage.getItem('upsc.textsize');if(z&&!d.style.getPropertyValue('--read-scale'))d.style.setProperty('--read-scale',String(z))}catch(e){}}window.__upscTheme=A;A();try{new MutationObserver(function(){if(!document.documentElement.dataset.theme||!document.documentElement.dataset.focus)A()}).observe(document.documentElement,{attributes:true})}catch(e){}})()`;

export default async function RootLayout({ children }) {
  const nav = await buildNav();
  return (
    <html lang="en" data-radius="round" suppressHydrationWarning>
      <head><meta name="color-scheme" content="light dark" /><meta name="theme-color" content="#f7f9fa" /><script dangerouslySetInnerHTML={{ __html: themeScript }} /><link rel="stylesheet" href="/vendor/leaflet/leaflet.css" />{IS_PUBLIC && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(siteLd())} />}</head>
      <body>
        <a className="skip-link" href="#content">Skip to content</a>
        {IS_PUBLIC && <PublicBoot />}
        {COPY_GUARD && <CopyGuard />}
        <header className="top">
          <BackButton />
          <Link className="brand" href="/" aria-label={SITE_NAME}>{IS_PUBLIC
            ? <><img className="brand-icon" src="/brand/icon.svg" width="30" height="30" alt="" /><img className="brand-logo light" src="/brand/logo.svg" width="138" height="32" alt="" /><img className="brand-logo dark" src="/brand/logo-dark.svg" width="138" height="32" alt="" /></>
            : <>{SITE_SHORT}{SITE_NAME !== SITE_SHORT && <span> {SITE_NAME.slice(SITE_SHORT.length).trim()}</span>}</>}</Link>
          <SubjectsMenu nav={nav} />
          <NavLinks />
          <ContinueChip />
          <SearchBox nav={nav} />
          {SHOW_DONATE && <Link className="donatebtn" href="/support" aria-label="Support us"><Icon name="heart" size={18} /><span className="donate-t"> Support us</span></Link>}
          {IS_PUBLIC && <AccountChip />}
          <FocusToggle />
          <TextSize />
          <ThemeToggle />
          <DisplayMenu />
        </header>
        <ForceLock />
        <main id="content" tabIndex={-1}><Crumbs subjects={Object.fromEntries(nav.map(s => [s.slug, s.name]))} />{children}<PageDoubts /></main>
        <Contents nav={nav.map(s => ({ slug: s.slug, name: s.name, topics: s.topics }))} />
        <Celebrate />
        <WeakToast />
        <MobileTabs />
        <NotePad />
        <SelectNote />
        <DoubtBox />
        <OfflineReady />
        <footer className="foot">
          {IS_PUBLIC
            ? <span className="foot-in">Free UPSC preparation for every aspirant. <SyncStatus /></span>
            : <span className="foot-in">Reads your notes live from the UPSC_Calude folder. <SyncStatus /></span>}
          {IS_PUBLIC && <><Link href="/upsc-preparation">UPSC preparation guide</Link><Link href="/account">Account</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link>{SHOW_DONATE && <Link href="/support">Support us</Link>}</>}
          <Link href="/settings">Backup progress</Link>
          {IS_PUBLIC && <span className="foot-copy">© 2026 {SITE_NAME}. All rights reserved.</span>}
        </footer>
      </body>
    </html>
  );
}
