// Wikipedia summaries and pictures for places/species, fetched by this PC on
// first use and kept in website/.cache so later loads are instant and offline.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { IS_PUBLIC } from './siteMode.js';
import crypto from 'node:crypto';

// Kept outside the app folder (releases are replaced on update): SITE_CACHE_DIR is set by the front server.
// Public build (serverless): the app folder is read-only, so the cache goes to the temp folder.
const DIR = path.join(process.env.SITE_CACHE_DIR || (IS_PUBLIC ? path.join(os.tmpdir(), 'upsc-site-cache') : path.join(process.cwd(), '.cache')), 'wiki');
const UA = 'UPSC-notes-study-site/1.0 (personal offline study tool)';
const h = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 20);
const pending = new Map();

async function readJson(f) { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return null; } }

export async function wikiSummary(title) {
  const t = String(title || '').trim().slice(0, 200);
  if (!t) return null;
  const file = path.join(DIR, `${h(t)}.json`);
  const hit = await readJson(file);
  if (hit && (!hit.missing || Date.now() - hit.at < 7 * 864e5)) return hit;
  if (pending.has(t)) return pending.get(t);
  const job = (async () => {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, '_'))}?redirect=true`;
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
    let out;
    if (r.status === 404) out = { title: t, missing: true, at: Date.now() };
    else if (!r.ok) throw new Error(`wikipedia ${r.status}`);
    else {
      const j = await r.json();
      out = {
        title: j.title, description: j.description || '', extract: j.extract || '',
        thumb: j.thumbnail?.source || null, thumbW: j.thumbnail?.width || 0,
        origW: j.originalimage?.width || 0, orig: j.originalimage?.source || null,
        page: j.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(t)}`,
        coords: j.coordinates ? [j.coordinates.lat, j.coordinates.lon] : null,
        at: Date.now(),
      };
    }
    await fs.mkdir(DIR, { recursive: true });
    await fs.writeFile(file, JSON.stringify(out));
    return out;
  })().finally(() => pending.delete(t));
  pending.set(t, job);
  return job;
}

// Pick a thumbnail URL of about `w` pixels wide.
function sized(s, w) {
  if (!s.thumb) return s.orig;
  if (s.origW && w >= s.origW) return s.orig || s.thumb;
  return /\/\d+px-/.test(s.thumb) ? s.thumb.replace(/\/\d+px-/, `/${w}px-`) : s.thumb;
}

export async function wikiImage(title, w = 480) {
  const width = [160, 320, 480, 640, 960].reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));
  const s = await wikiSummary(title);
  if (!s || s.missing || !(s.thumb || s.orig)) return null;
  const src = sized(s, width);
  const ext = (src.match(/\.(jpe?g|png|gif|webp|svg)(?:\.png)?$/i)?.[0] || '.jpg').toLowerCase();
  const file = path.join(DIR, 'img', `${h(src)}${ext.endsWith('.png') && ext.includes('.svg') ? '.png' : ext}`);
  try { return { file, data: await fs.readFile(file), type: mime(file) }; } catch {}
  const r = await fetch(src, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) {
    if (src !== s.thumb && s.thumb) return fetchSave(s.thumb, file);
    throw new Error(`image ${r.status}`);
  }
  const data = Buffer.from(await r.arrayBuffer());
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
  return { file, data, type: r.headers.get('content-type') || mime(file) };
}
async function fetchSave(src, file) {
  const r = await fetch(src, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`image ${r.status}`);
  const data = Buffer.from(await r.arrayBuffer());
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
  return { file, data, type: r.headers.get('content-type') || mime(file) };
}
function mime(f) {
  const e = f.split('.').pop().toLowerCase();
  return { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' }[e] || 'application/octet-stream';
}
