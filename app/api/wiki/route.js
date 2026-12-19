import { wikiSummary } from '../../../lib/wiki';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const title = new URL(req.url).searchParams.get('title');
  if (!title) return Response.json({ error: 'title needed' }, { status: 400 });
  try {
    const s = await wikiSummary(title);
    if (!s || s.missing) return Response.json({ missing: true }, { status: 404 });
    const { thumb, orig, ...rest } = s;
    return Response.json({ ...rest, hasImage: !!(thumb || orig) }, { headers: { 'cache-control': 'public, max-age=86400' } });
  } catch (e) {
    return Response.json({ offline: true, error: String(e.message || e) }, { status: 502 });
  }
}
