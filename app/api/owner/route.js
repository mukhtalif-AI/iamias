// Owner dashboard data, PC SITE ONLY and only for a browser on this same PC (user, 2026-12-18:
// "i want that to only open locally on my pc"). The public build answers 404. Phones on the home
// Wi-Fi (http://192.168.1.2:3000) get 403.
// The long owner key lives in a file on this PC, D:\UPSC\_owner_setup\owner-pc.json:
//   { "url": "https://<project>.supabase.co", "anonKey": "<publishable key>", "key": "<owner pc key>" }
// (or set OWNER_CONFIG to another path). It never goes to the browser; the database checks it.
import fs from 'fs/promises';
import path from 'path';
import { IS_PUBLIC, pcOnlyResponse } from '../../../lib/siteMode';
import { ROOT } from '../../../lib/notes';

export const dynamic = 'force-dynamic';

const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const CONFIG = process.env.OWNER_CONFIG || path.join(ROOT, '..', '_owner_setup', 'owner-pc.json');
const no = (status, error) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

export function isLocal(req) {
  const host = (req.headers.get('host') || '').replace(/:\d+$/, '').toLowerCase();
  if (!LOCAL.has(host)) return false;
  const site = req.headers.get('sec-fetch-site');
  return !site || site === 'same-origin' || site === 'none';
}

async function rpc(cfg, fn, args) {
  const r = await fetch(`${cfg.url.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
    method: 'POST', cache: 'no-store',
    headers: { apikey: cfg.anonKey, 'content-type': 'application/json' },
    body: JSON.stringify(args),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.message || `database answered ${r.status}`);
  return j;
}

export async function GET(req) {
  if (IS_PUBLIC) return pcOnlyResponse();
  if (!isLocal(req)) return no(403, 'The owner dashboard opens only on the PC itself: http://localhost:3000/owner');
  let cfg;
  try { cfg = JSON.parse(await fs.readFile(CONFIG, 'utf8')); } catch { return no(503, 'not-set-up'); }
  if (!cfg?.url || !cfg?.anonKey || !cfg?.key) return no(503, 'not-set-up');
  const days = Math.min(90, Math.max(1, +new URL(req.url).searchParams.get('days') || 30));
  try {
    const [report, security] = await Promise.all([
      rpc(cfg, 'owner_report', { days, pc_key: cfg.key }),
      rpc(cfg, 'owner_security', { lim: 200, pc_key: cfg.key }),
    ]);
    return Response.json({ report, security }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    return no(502, /owner only/i.test(e.message) ? 'The database did not accept the owner key. Run owner-setup.sql again.' : `Could not reach the database: ${e.message}`);
  }
}
