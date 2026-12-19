import { wikiImage } from '../../../../lib/wiki';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const u = new URL(req.url);
  const title = u.searchParams.get('title');
  const w = Number(u.searchParams.get('w')) || 480;
  if (!title) return new Response('title needed', { status: 400 });
  try {
    const img = await wikiImage(title, w);
    if (!img) return new Response('no image', { status: 404 });
    return new Response(img.data, { headers: { 'content-type': img.type, 'cache-control': 'public, max-age=2592000, immutable' } });
  } catch (e) {
    return new Response('offline', { status: 502 });
  }
}
