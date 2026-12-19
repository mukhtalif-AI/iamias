// Visitor tracker inbox (public site only). The browser sends small batches from lib/track.js; this adds
// the host's city-level location guess and a coarse device/OS/browser, then stores them through the
// database function log_events. The visitor's IP address is NOT stored or passed on.
// Needs the server-only setting EVENTS_SECRET (same text as in supabase/owner.sql). Without it: does nothing.
import { IS_PUBLIC } from '../../../lib/siteMode';

export const dynamic = 'force-dynamic';

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|preview|headless|lighthouse|pagespeed|python|curl|wget|httpclient|go-http/i;
const str = (v, n) => (typeof v === 'string' && v ? v.slice(0, n) : undefined);
const int = v => (Number.isFinite(+v) ? Math.round(+v) : undefined);
const dec = s => { if (!s) return undefined; try { return decodeURIComponent(s).slice(0, 60); } catch { return s.slice(0, 60); } };
const NAME = /^[a-z_]{2,40}$/;

function device(ua) {
  const tablet = /iPad|Tablet|(Android(?!.*Mobile))/i.test(ua);
  const phone = !tablet && /Mobi|iPhone|Android/i.test(ua);
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iOS/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows'
    : /Mac OS X/i.test(ua) ? 'macOS' : /CrOS/i.test(ua) ? 'ChromeOS' : /Linux/i.test(ua) ? 'Linux' : 'Other';
  const browser = /SamsungBrowser/i.test(ua) ? 'Samsung' : /UCBrowser/i.test(ua) ? 'UC' : /OPR|Opera/i.test(ua) ? 'Opera'
    : /Edg\//i.test(ua) ? 'Edge' : /MiuiBrowser/i.test(ua) ? 'Mi' : /Firefox|FxiOS/i.test(ua) ? 'Firefox'
    : /CriOS|Chrome/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : 'Other';
  return { device: tablet ? 'tablet' : phone ? 'phone' : 'desktop', os, browser };
}

export async function POST(req) {
  if (!IS_PUBLIC) return new Response(null, { status: 404 });
  const secret = process.env.EVENTS_SECRET, url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!secret || !url || !key) return new Response(null, { status: 204 });

  const origin = req.headers.get('origin');
  try { if (origin && new URL(origin).host !== req.headers.get('host')) return new Response(null, { status: 403 }); } catch { return new Response(null, { status: 403 }); }
  const ua = req.headers.get('user-agent') || '';
  if (!ua || BOT.test(ua)) return new Response(null, { status: 204 });

  const text = await req.text();
  if (text.length > 40000) return new Response(null, { status: 413 });
  let ev; try { ev = JSON.parse(text).ev; } catch { return new Response(null, { status: 400 }); }
  if (!Array.isArray(ev) || !ev.length) return new Response(null, { status: 204 });

  const where = {
    country: str(req.headers.get('x-vercel-ip-country'), 4),
    region: str(req.headers.get('x-vercel-ip-country-region'), 60),
    city: dec(req.headers.get('x-vercel-ip-city')),
  };
  const dev = device(ua);
  const rows = ev.slice(0, 60).filter(e => e && NAME.test(e.name || '')).map(e => ({
    visitor: str(e.visitor, 40), visit: str(e.visit, 40), seq: int(e.seq), name: e.name,
    path: str(e.path, 200)?.split(/[?#]/)[0], ref: str(e.ref, 120), src: str(e.src, 80),
    ms: int(e.ms), depth: int(e.depth),
    props: e.props && typeof e.props === 'object' && !Array.isArray(e.props) ? e.props : undefined,
    lang: str(e.lang, 12), signed_in: e.signed_in === true,
    gender: str(e.gender, 8),
    ...where, ...dev,
  }));
  if (!rows.length) return new Response(null, { status: 204 });

  try {
    await fetch(`${url}/rest/v1/rpc/log_events`, {
      method: 'POST',
      headers: { apikey: key, 'content-type': 'application/json' },
      body: JSON.stringify({ secret, rows }),
    });
  } catch {}
  return new Response(null, { status: 204 });
}
