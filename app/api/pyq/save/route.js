import { saveExtraction } from '../../../../lib/pyq';
import { IS_PUBLIC, pcOnlyResponse } from '../../../../lib/siteMode';

export async function POST(req) {
  if (IS_PUBLIC) return pcOnlyResponse();
  try {
    const body = await req.json();
    const r = await saveExtraction(body);
    return Response.json(r, { status: r.conflict ? 409 : 200 });
  } catch (e) { return Response.json({ error: String(e.message || e) }, { status: 400 }); }
}
