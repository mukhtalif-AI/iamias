import { IS_PUBLIC } from '../lib/siteMode';
import { SITE_URL } from '../lib/seo';

// Search engines (Google, Bing, DuckDuckGo, Yandex...) may read the notes: that is how students find them.
// AI training crawlers and bulk scrapers are asked to stay out. robots.txt is a request that honest bots obey;
// the Vercel Firewall (Bot Protection + AI Bots rules, see SEO.md) actually blocks the rest.
const NO_AI = [
  'GPTBot', 'ClaudeBot', 'anthropic-ai', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Bytespider',
  'meta-externalagent', 'Meta-ExternalFetcher', 'FacebookBot', 'Amazonbot', 'cohere-ai', 'cohere-training-data-crawler',
  'Diffbot', 'YouBot', 'AI2Bot', 'Ai2Bot-Dolma', 'omgili', 'omgilibot', 'Timpibot', 'ImagesiftBot', 'PetalBot',
  'DataForSeoBot', 'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'BLEXBot', 'img2dataset', 'Scrapy',
];

// AI answer engines that fetch a page when a student asks, and link back to it. They send readers, so they
// stay allowed unless NEXT_PUBLIC_BLOCK_AI_SEARCH=on. (Google-Extended above only stops Gemini training;
// it does not touch Google Search ranking.)
const AI_SEARCH = ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User'];
const BLOCK_AI_SEARCH = process.env.NEXT_PUBLIC_BLOCK_AI_SEARCH === 'on';

// Personal pages and API calls: nothing a search result should point to.
const PRIVATE = ['/api/', '/account', '/settings', '/doubts', '/weak', '/search', '/notes', '/revise', '/placement', '/practice', '/checker', '/owner', '/_next/data/'];

export default function robots() {
  if (!IS_PUBLIC) return { rules: [{ userAgent: '*', disallow: '/' }] };
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVATE },
      { userAgent: BLOCK_AI_SEARCH ? [...NO_AI, ...AI_SEARCH] : NO_AI, disallow: '/' },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
