import { readProgress, writeProgress } from '../../../lib/progressStore';
import { IS_PUBLIC, pcOnlyResponse } from '../../../lib/siteMode';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (IS_PUBLIC) return pcOnlyResponse();
  return Response.json({ keys: await readProgress() }, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(req) {
  if (IS_PUBLIC) return pcOnlyResponse();
  try {
    const body = await req.json();
    return Response.json({ keys: await writeProgress(body.changes) });
  } catch (e) { return Response.json({ error: String(e.message || e) }, { status: 400 }); }
}
