import fs from 'fs/promises';
import { pyqAbs } from '../../../../lib/pyq';
import { IS_PUBLIC, pcOnlyResponse } from '../../../../lib/siteMode';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  if (IS_PUBLIC) return pcOnlyResponse();
  const rel = new URL(req.url).searchParams.get('path') || '';
  const abs = pyqAbs(rel);
  if (!abs || !/\.pdf$/i.test(abs)) return new Response('Not found', { status: 404 });
  try {
    const buf = await fs.readFile(abs);
    return new Response(buf, { headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store' } });
  } catch { return new Response('Not found', { status: 404 }); }
}
