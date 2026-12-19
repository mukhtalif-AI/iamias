import { readNote, writeNote, listNotes } from '../../../lib/myNotes';
import { IS_PUBLIC, pcOnlyResponse } from '../../../lib/siteMode';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  if (IS_PUBLIC) return pcOnlyResponse();
  const u = new URL(req.url);
  if (u.searchParams.get('all')) return Response.json({ notes: await listNotes() });
  return Response.json(await readNote(u.searchParams.get('page') || '/'));
}

export async function PUT(req) {
  if (IS_PUBLIC) return pcOnlyResponse();
  try {
    const b = await req.json();
    if (String(b.text || '').length > 200000) return Response.json({ error: 'Note too long' }, { status: 413 });
    return Response.json(await writeNote(b));
  } catch (e) { return Response.json({ error: String(e.message || e) }, { status: 400 }); }
}
