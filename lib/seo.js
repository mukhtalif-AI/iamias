// Search-engine basics for the public site (titles, descriptions, canonical links, JSON-LD).
// PC site: nothing here changes how it looks; robots.js tells crawlers to stay out of it.
import { IS_PUBLIC, SITE_NAME } from './siteMode';
export { SITE_NAME };

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://iamias.vercel.app').replace(/\/+$/, '');
export const SITE_TAGLINE = 'Free UPSC notes for every aspirant';
export const SITE_DESCRIPTION = 'Free UPSC CSE 2027 notes in simple English: Prelims and Mains chapters written as stories, PYQ-linked facts, quizzes and revision sheets. Works on any phone, even offline.';

export const OG_IMAGES = [{ url: '/og.png', width: 1200, height: 630, alt: `${SITE_NAME}: ${SITE_TAGLINE}` }];

// Simple page metadata with its own canonical link (pages without one would not get any).
export const pageMeta = (title, description, url) => ({ title, description: clip(description), alternates: { canonical: url }, openGraph: { title, description: clip(description), url, siteName: SITE_NAME, images: OG_IMAGES } });

// Plain text, trimmed at a word boundary, for <meta name="description"> (Google shows ~155 chars).
export function clip(text, max = 158) {
  const s = String(text || '').replace(/\s+/g, ' ').replace(/[*_`#>]/g, '').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), 80)).replace(/[,;:.\-–\s]+$/, '') + '…';
}

const years = ys => {
  const y = (ys || []).map(Number).filter(Boolean).sort((a, b) => a - b);
  if (!y.length) return '';
  return y.length === 1 ? `asked in ${y[0]}` : `asked ${y.length} times (${y[0]}-${y[y.length - 1]})`;
};

// Exam label used in titles: people search "polity notes for upsc", "gs3 disaster management upsc".
const examWord = subject => (subject?.mains ? 'UPSC Mains' : 'UPSC');

export function topicMeta({ subject, title, meta = {}, oneline = '', hook = '', slug, id }) {
  const name = subject?.name || slug;
  const pageTitle = `${title}: ${examWord(subject)} ${name} Notes and PYQs`;
  const pyq = years(meta.pyq_years);
  const lead = oneline || hook || `${title}, explained simply for ${examWord(subject)} ${name}.`;
  const description = clip(`${lead}${pyq ? ` PYQ: ${pyq}.` : ''} Free notes, quiz and revision.`);
  const url = `/topic/${slug}/${id}`;
  return {
    title: pageTitle,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'article', title: pageTitle, description, url, siteName: SITE_NAME, locale: 'en_IN', images: OG_IMAGES },
    twitter: { card: 'summary_large_image', title: pageTitle, description, images: ['/og.png'] },
  };
}

export function subjectMeta(subject) {
  const n = subject.topics?.filter(t => t.written).length || 0;
  const pageTitle = `${subject.name} notes for ${examWord(subject)} 2027`;
  const description = clip(`Free ${subject.name} notes for ${examWord(subject)}: ${n} chapters ordered by how often UPSC asks them, each with a story, key facts, PYQs and a quiz.`);
  const url = `/subject/${subject.slug}`;
  return {
    title: pageTitle,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', title: pageTitle, description, url, siteName: SITE_NAME, locale: 'en_IN', images: OG_IMAGES },
  };
}

// <script type="application/ld+json">. "<" is escaped so note text can never close the tag.
export function jsonLd(obj) {
  return { __html: JSON.stringify(obj).replace(/</g, '\\u003c') };
}

export const siteLd = () => ({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon-512.png` },
    {
      '@type': 'WebSite', '@id': `${SITE_URL}/#site`, name: SITE_NAME, url: SITE_URL, description: SITE_DESCRIPTION, inLanguage: 'en-IN',
      publisher: { '@id': `${SITE_URL}/#org` },
    },
  ],
});

export function topicLd({ subject, title, description, slug, id }) {
  const url = `${SITE_URL}/topic/${slug}/${id}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LearningResource', '@id': `${url}#page`, name: title, headline: title, description, url, inLanguage: 'en-IN',
        learningResourceType: 'Study notes', educationalLevel: 'UPSC Civil Services Examination', isAccessibleForFree: true,
        about: subject?.name, teaches: title, publisher: { '@id': `${SITE_URL}/#org` }, isPartOf: { '@id': `${SITE_URL}/#site` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: subject?.name || slug, item: `${SITE_URL}/subject/${slug}` },
          { '@type': 'ListItem', position: 3, name: title, item: url },
        ],
      },
    ],
  };
}
