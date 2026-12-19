import { readDoubts, addDoubt, updateDoubt, pageKey } from '../../../lib/doubts';
import { IS_PUBLIC, pcOnlyResponse } from '../../../lib/siteMode';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  if (IS_PUBLIC) return pcOnlyResponse();
  const page = new URL(req.url).searchParams.get('page');
  const all = (await readDoubts()).filter(d => d.status !== 'withdrawn');
  return Response.json({ doubts: page ? all.filter(d => d.page === pageKey(page)) : all });
}
export async function POST(req) {
  if (IS_PUBLIC) return pcOnlyResponse();
  try { return Response.json(await addDoubt(await req.json())); } catch (e) { return Response.json({ error: String(e.message || e) }, { status: 400 }); }
}
export async function PATCH(req) {
  if (IS_PUBLIC) return pcOnlyResponse();
  try { const b = await req.json(); return Response.json(await updateDoubt(b.id, b)); } catch (e) { return Response.json({ error: String(e.message || e) }, { status: 400 }); }
}
