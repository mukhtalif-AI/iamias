import { saveUpload } from '../../../../lib/pyq';
import { IS_PUBLIC, pcOnlyResponse } from '../../../../lib/siteMode';

export async function POST(req) {
  if (IS_PUBLIC) return pcOnlyResponse();
  try {
    const form = await req.formData();
    const saved = [];
    for (const f of form.getAll('files')) {
      if (typeof f === 'string') continue;
      saved.push(await saveUpload(f.name, Buffer.from(await f.arrayBuffer())));
    }
    return Response.json({ saved });
  } catch (e) { return Response.json({ error: String(e.message || e) }, { status: 400 }); }
}
