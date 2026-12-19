import { IS_PUBLIC } from '../lib/siteMode';
import { SITE_URL } from '../lib/seo';
import { loadAll } from '../lib/notes';

// Every written chapter and subject, so Google finds pages the home dashboard only links to after JS runs.
// Most-asked subjects and chapters get a higher priority (a hint only; Google may ignore it).
const P = { must: 0.9, good: 0.7, low: 0.5 };

export default async function sitemap() {
  if (!IS_PUBLIC) return [];
  const { subjects } = await loadAll();
  const out = [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/subjects`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/upsc-preparation`, changeFrequency: 'monthly', priority: 0.95 },
    { url: `${SITE_URL}/syllabus`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/explore`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/library`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${SITE_URL}/pyq/questions`, changeFrequency: 'monthly', priority: 0.7 },
  ];
  for (const s of subjects) {
    const written = s.topics.filter(t => t.written);
    if (!written.length) continue;
    out.push({ url: `${SITE_URL}/subject/${s.slug}`, changeFrequency: 'weekly', priority: P[s.priority] || 0.7 });
    for (const t of written) {
      out.push({ url: `${SITE_URL}/topic/${s.slug}/${encodeURIComponent(t.id)}`, changeFrequency: 'monthly', priority: Math.max(0.4, (P[t.priority] || 0.6) - 0.1) });
    }
  }
  return out;
}
