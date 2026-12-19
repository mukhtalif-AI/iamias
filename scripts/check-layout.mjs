// Layout check: no page may be wider than the window, and no button or link may be cut off,
// at any width from 320 to 2560 px and at 125% / 150% browser zoom.
// Run before every release:  node scripts/check-layout.mjs [baseUrl] [--pages /,/learn]
// Needs Chrome with remote debugging on 127.0.0.1:9222 (chrome --headless --remote-debugging-port=9222).
const args = process.argv.slice(2);
const base = (args.find(a => /^https?:/.test(a)) || 'http://localhost:3000').replace(/\/$/, '');
const pagesArg = args[args.indexOf('--pages') + 1];
const PAGES = args.includes('--pages') ? pagesArg.split(',') : [
  '/', '/progress', '/explore', '/subjects', '/upsc-preparation', '/practice', '/subject/polity', '/subject/polity?paper=gs2', '/topic/polity/03-parliament',
  '/learn/polity/03-parliament', '/weak', '/doubts', '/notes', '/settings', '/placement', '/pyq', '/map', '/atlas',
  '/library', '/syllabus', '/search?q=parliament', '/era/modern-history', '/structure/polity', '/structure/economy', '/structure/geography', '/structure/environment', '/structure/science-tech', '/checker',
];
// plain widths (zoom 100%) + common screens at 125% and 150% zoom (CSS width = screen / zoom)
const WIDTHS = [320, 360, 390, 414, 480, 600, 700, 701, 768, 820, 900, 960, 1024, 1060, 1100, 1180, 1280, 1366, 1440, 1536, 1600, 1693, 1760, 1920, 2048, 2560].map(w => ({ w, z: 1 }));
for (const s of [1280, 1366, 1440, 1536, 1600, 1693, 1920, 2560]) for (const z of [1.25, 1.5]) WIDTHS.push({ w: Math.round(s / z), z, s });
if (args.includes('--phones')) WIDTHS.splice(0, WIDTHS.length, ...[320, 360, 390, 414].map(w => ({ w, z: 1 })));

// a long "continue" chip and progress, so the header is at its fullest
// --textsize 1.3: run with the biggest reading text size (it scales the whole site from the root)
const TEXTSIZE = args.includes('--textsize') ? args[args.indexOf('--textsize') + 1] : null;
const SEED = (TEXTSIZE ? `localStorage.setItem('upsc.textsize','${TEXTSIZE}');` : `localStorage.removeItem('upsc.textsize');`) + `localStorage.setItem('upsc.focus','off'); localStorage.setItem('upsc.last', JSON.stringify({title:'Making of the Constitution, salient features and the Preamble', href:'/topic/polity/01-making', kind:'topic', at:Date.now()}));`;

const PROBE = `(() => {
  const W = innerWidth, out = [];
  const name = e => (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : '')) + ' "' + (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 30) + '"';
  const sw = document.documentElement.scrollWidth;
  if (sw > W + 1) out.push('page is ' + sw + 'px wide in a ' + W + 'px window');
  // hidden overflow (QA, .57): body clipped by overflow-x:clip still wobbles sideways on touch
  const bw = document.body.scrollWidth; if (bw > W + 1) out.push('page body is ' + bw + 'px wide in a ' + W + 'px window (clipped, still wobbles on touch)');
  for (const e of document.querySelectorAll('main *, header *, footer *')) {
    const r = e.getBoundingClientRect(); if (r.width < 10 || (r.right <= W + 1 && r.left >= -1)) continue;
    const st = getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden' || st.position === 'fixed' || e.closest('.leaflet-container, [inert]')) continue;
    let a = e.parentElement, ok = false;
    for (; a && a !== document.body && a !== document.documentElement; a = a.parentElement) { const ox = getComputedStyle(a).overflowX; if (ox !== 'visible') { const q = a.getBoundingClientRect(); const inside = q.right <= W + 1 && q.left >= -1; if (inside) { ok = true; break; } if (/(auto|scroll)/.test(ox)) break; } }
    if (!ok && r.right > 0 && r.left < W) { out.push('sticks out past the window (hidden overflow): ' + name(e)); }
  }
  const scroller = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowX)) return p; } return null; };
  for (const e of document.querySelectorAll('a, button, input, select, textarea, [role=button], header.top > *')) {
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const st = getComputedStyle(e);
    if (st.visibility === 'hidden' || e.closest('[inert],[aria-hidden="true"]')) continue;
    if (r.right <= 0 || r.left >= W) continue;              // wholly off-screen = a closed drawer, not a cut
    if (scroller(e)) continue;                               // inside a sideways scroller: meant to scroll
    if (r.right > W + 1 || r.left < -1) { out.push('cut at the window edge: ' + name(e) + ' (' + Math.round(r.left) + '..' + Math.round(r.right) + ')'); continue; }
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (/(hidden|clip)/.test(s.overflowX + s.overflowY) && !/(auto|scroll)/.test(s.overflowY)) {
        const pr = p.getBoundingClientRect();
        if (r.right > pr.right + 2 || r.left < pr.left - 2) { out.push('clipped by ' + name(p) + ': ' + name(e)); break; }
      }
    }
  }
  // header controls must not sit on top of each other (search over the sign-in chip, etc.)
  const hk = [...document.querySelectorAll('header.top > *, header.top .topnav > *')].filter(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.position !== 'absolute' && !e.contains(document.activeElement); });
  for (let i = 0; i < hk.length; i++) for (let j = i + 1; j < hk.length; j++) {
    if (hk[i].contains(hk[j]) || hk[j].contains(hk[i])) continue;
    const a = hk[i].getBoundingClientRect(), b = hk[j].getBoundingClientRect();
    const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 2 && oy > 2) out.push('header items overlap: ' + name(hk[i]) + ' and ' + name(hk[j]));
  }
  const h = document.querySelector('header.top');
  if (h) { const hr = h.getBoundingClientRect(); if (hr.height > 130) out.push('header is ' + Math.round(hr.height) + 'px tall (wrapped into many rows)'); }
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
const go = async url => { const p = new Promise(r => (loaded = r)); await send('Page.navigate', { url }); await Promise.race([p, sleep(15000)]); await sleep(900); };
const size = ({ w, z }) => send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: z, mobile: w <= 700 });

await size({ w: 1440, z: 1 }); await go(base + '/'); await send('Runtime.evaluate', { expression: SEED });
let fails = 0;
for (const page of PAGES) {
  await size({ w: 1440, z: 1 });
  await go(base + page);
  for (const v of WIDTHS) {
    await size(v); await sleep(120);
    const r = await send('Runtime.evaluate', { expression: PROBE, returnByValue: true });
    const list = r.result?.value || ['probe failed: ' + JSON.stringify(r).slice(0, 120)];
    if (list.length) { fails += list.length; console.log(`✗ ${page} @ ${v.w}px${v.z !== 1 ? ` (${v.s}px screen at ${v.z * 100}% zoom)` : ''}\n   ` + list.slice(0, 6).join('\n   ') + (list.length > 6 ? `\n   …and ${list.length - 6} more` : '')); }
  }
}
// Menus and focus mode (user: the Subjects list opened under the page, focus mode squeezed the chapter):
// on a PC, with focus mode off and on, the Subjects and More menus must open fully on screen, and a
// chapter in focus mode must keep a comfortable reading column (at least 600px, centred).
const MENU = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms)), out = [], W = innerWidth, H = innerHeight;
  for (const [btn, panel] of [['.smenu-btn', '.smenu-panel'], ['.nmore-btn', '.nmore-panel']]) {
    const b = document.querySelector(btn); if (!b || !b.getClientRects().length) continue;
    b.click(); await sleep(250);
    const p = document.querySelector(panel);
    if (!p) out.push(btn + ' opens nothing');
    else { const r = p.getBoundingClientRect(); if (r.top < -1 || r.bottom > H + 1 || r.left < -1 || r.right > W + 1) out.push(panel + ' runs off the screen (' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(',') + ')');
      const mid = document.elementFromPoint(Math.min(W - 2, Math.max(1, r.left + 30)), Math.min(H - 2, Math.max(1, r.top + 30))); if (mid && !p.contains(mid)) out.push(panel + ' is covered by ' + mid.tagName + '.' + mid.className); }
    b.click(); await sleep(150);
  }
  const main = document.querySelector('.topicmain, .lessoncard, .storyroot');
  if (document.documentElement.dataset.focus === 'on' && main && W >= 1100) { const r = main.getBoundingClientRect(); if (r.width < 600) out.push('focus mode reading column is only ' + Math.round(r.width) + 'px wide'); }
  return out;
})()`;
for (const focus of ['off', 'on']) for (const page of ['/topic/polity/03-parliament', '/learn/polity/03-parliament', '/subject/polity', '/']) for (const w of [1100, 1385, 1920]) {
  await size({ w, z: 1 });
  await send('Runtime.evaluate', { expression: `localStorage.setItem('upsc.focus','${focus}')` });
  await go(base + page);
  const r = await send('Runtime.evaluate', { expression: MENU, awaitPromise: true, returnByValue: true });
  const list = r.result?.value || ['menu probe failed'];
  if (list.length) { fails += list.length; console.log(`✗ ${page} @ ${w}px, focus ${focus}\n   ` + list.join('\n   ')); }
}
await send('Runtime.evaluate', { expression: "localStorage.setItem('upsc.focus','off'); localStorage.removeItem('upsc.textsize')" });
await send('Page.close').catch(() => {});
console.log(fails ? `\n${fails} layout problems across ${PAGES.length} pages x ${WIDTHS.length} widths` : `\nLayout clean: ${PAGES.length} pages x ${WIDTHS.length} widths (320-2560 px, 125%/150% zoom)`);
process.exit(fails ? 1 : 0);
