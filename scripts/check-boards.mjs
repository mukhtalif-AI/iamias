// Board check: every drawing (svg, canvas) must fit the screen and show drawn content, and no text
// may be smaller than 10.5px, on phones (360, 390) and on a PC (1440).
// Why: the money machine on phones was a blank box you had to swipe sideways; other checks passed
// because a drawing inside a sideways scroller never makes the page wider. No AI, no tokens.
// Run before every release:  node scripts/check-boards.mjs [baseUrl] [--pages /a,/b]
// Needs Chrome with remote debugging on 127.0.0.1:9222.
const args = process.argv.slice(2);
const base = (args.find(a => /^https?:/.test(a)) || 'http://localhost:3000').replace(/\/$/, '');
const PAGES = args.includes('--pages') ? args[args.indexOf('--pages') + 1].split(',') : [
  '/', '/structure/polity', '/structure/economy', '/structure/geography', '/structure/environment', '/structure/science-tech',
  '/era/modern-history', '/era/ancient-history', '/era/medieval-history', '/era/art-culture', '/era/gs1',
  '/topic/polity/03-parliament', '/topic/economy/01-money-banking-rbi', '/topic/modern-history/02-british-expansion',
  '/topic/geography/01-india-rivers-lakes-passes', '/topic/environment/02-biodiversity-protected-areas', '/topic/science-tech/01-space',
  '/learn/polity/03-parliament', '/map', '/atlas', '/progress', '/practice', '/subject/polity', '/explore',
];
const WIDTHS = [360, 390, 1440];
const MIN_TEXT = 10.5;

const PROBE = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // open folded boards ("See it on the board") so they are checked too
  for (const b of document.querySelectorAll('button')) if (/^See it on the board/.test(b.textContent.trim()) && b.getClientRects().length) { b.click(); await sleep(400); }
  const W = innerWidth, out = [];
  const vis = e => { for (let p = e; p && p.nodeType === 1; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; } return e.getClientRects().length > 0; };
  const skip = e => e.closest('[aria-hidden="true"], .sr-only, .visually-hidden, header.top, .mtabs, footer, [inert]');
  const name = e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\\s+/)[0] : (e.className?.baseVal ? '.' + e.className.baseVal.split(' ')[0] : '')) + (e.getAttribute('aria-label') ? ' "' + e.getAttribute('aria-label').slice(0, 30) + '"' : '');
  // clip box = the part of an element any clipping/scrolling ancestor actually shows
  const clipOf = e => { let r = e.getBoundingClientRect(); let L = Math.max(r.left, 0), R = Math.min(r.right, W), T = r.top, B = r.bottom;
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const q = p.getBoundingClientRect(); L = Math.max(L, q.left); R = Math.min(R, q.right); T = Math.max(T, q.top); B = Math.min(B, q.bottom); } }
    return { L, R, T, B }; };
  const swipe = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 4) return p; } return null; };
  const boards = [...document.querySelectorAll('main svg, main canvas')].filter(e => !e.parentElement.closest('svg') && vis(e) && !skip(e)).filter(e => { const r = e.getBoundingClientRect(); return r.width >= 120 && r.height >= 80; });
  for (const b of boards) {
    const r = b.getBoundingClientRect();
    if (getComputedStyle(b).position === 'absolute' && b.closest('.pm-grid, .pm-pillars')) continue; // overlay arrows, no own content
    if (b.closest('.leaflet-container')) continue; // slippy map pane: moves under a fixed, clipped frame
    if (r.left < -1 || r.right > W + 1) out.push('drawing runs off the screen: ' + name(b) + ' (' + Math.round(r.left) + '..' + Math.round(r.right) + ' in ' + W + 'px)');
    const sc = swipe(b); if (sc) out.push('drawing needs a sideways swipe: ' + name(b) + ' inside ' + name(sc));
    if (b.tagName === 'canvas') continue;
    const c = clipOf(b);
    if (c.R - c.L < 60) { out.push('drawing has almost no visible width: ' + name(b)); continue; }
    let seen = 0;
    for (const k of b.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon, text, image, use')) {
      if (k.closest('defs, marker, clipPath, mask, symbol')) continue;
      const q = k.getBoundingClientRect(); if (q.width < 1 && q.height < 1) continue;
      const cx = (q.left + q.right) / 2, cy = (q.top + q.bottom) / 2;
      if (cx >= c.L && cx <= c.R && cy >= c.T && cy <= c.B && vis(k)) seen++;
      if (seen >= 3) break;
    }
    if (seen < 3) out.push('drawing looks blank (under 3 visible shapes): ' + name(b));
  }
  // text size: HTML text and svg text as actually drawn
  const small = new Map();
  const tw = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode());) {
    if (!n.textContent.trim()) continue;
    const e = n.parentElement; if (!e || skip(e)) continue;
    let px = parseFloat(getComputedStyle(e).fontSize);
    const svg = e.closest('svg'); if (svg) { const m = e.getScreenCTM?.() || svg.getScreenCTM(); if (m) px *= Math.hypot(m.a, m.b); }
    if (px >= ${MIN_TEXT} - 0.05) continue;
    const range = document.createRange(); range.selectNodeContents(n); const q = range.getBoundingClientRect();
    if (q.width < 1 || q.right < 0 || q.left > W || !vis(e)) continue;
    const key = name(e) + ' ' + px.toFixed(1) + 'px';
    if (!small.has(key)) small.set(key, '"' + n.textContent.trim().slice(0, 24) + '"');
  }
  for (const [k, t] of small) out.push('text under ${MIN_TEXT}px: ' + k + ' ' + t);
  return [...new Set(out)];
})()`;

const tab = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id = 0; const wait = {}; let loaded = null;
const send = (m, p = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method: m, params: p })); });
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m.error); delete wait[m.id]; } if (m.method === 'Page.loadEventFired' && loaded) loaded(); };
await new Promise(r => (ws.onopen = r));
await send('Page.enable'); await send('Runtime.enable');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async url => { const p = new Promise(r => (loaded = r)); await send('Page.navigate', { url }); await Promise.race([p, sleep(15000)]); await sleep(1500); };

let fails = 0;
for (const page of PAGES) for (const w of WIDTHS) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 860, deviceScaleFactor: 1, mobile: w <= 700 });
  await go(base + page);
  let r = await send('Runtime.evaluate', { expression: PROBE, awaitPromise: true, returnByValue: true });
  // a map whose outline is still loading looks blank for a moment: look again once before failing
  if ((r.result?.value || []).some(x => /looks blank/.test(x))) { await sleep(3000); r = await send('Runtime.evaluate', { expression: PROBE, awaitPromise: true, returnByValue: true }); }
  const list = r.result?.value || ['probe failed: ' + JSON.stringify(r).slice(0, 160)];
  if (list.length) { fails += list.length; console.log(`✗ ${page} @ ${w}px\n   ` + list.slice(0, 8).join('\n   ') + (list.length > 8 ? `\n   …and ${list.length - 8} more` : '')); }
}
await send('Page.close').catch(() => {});
console.log(fails ? `\n${fails} board/text problems across ${PAGES.length} pages x ${WIDTHS.length} widths` : `\nBoards clean: ${PAGES.length} pages x ${WIDTHS.length} widths (drawings fit, show content, text >= ${MIN_TEXT}px)`);
process.exit(fails ? 1 : 0);
