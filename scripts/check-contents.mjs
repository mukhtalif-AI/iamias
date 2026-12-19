// Contents check: every link in the Contents panel, and every in-page "#..." link, must have a
// target on the page, and clicking it must bring that target to the top of the screen.
// Run before every release:  node scripts/check-contents.mjs [baseUrl] [--pages /,/learn]
// Needs Chrome with remote debugging on 127.0.0.1:9222.
const args = process.argv.slice(2);
const base = (args.find(a => /^https?:/.test(a)) || 'http://localhost:3000').replace(/\/$/, '');
const PAGES = args.includes('--pages') ? args[args.indexOf('--pages') + 1].split(',') : [
  '/', '/learn', '/practice', '/subject/polity', '/subject/economy', '/subject/modern-history', '/subject/polity?paper=gs2',
  '/topic/polity/03-parliament', '/topic/economy/00-how-the-economy-works', '/learn/polity/03-parliament', '/weak', '/doubts',
  '/notes', '/settings', '/placement', '/pyq', '/library', '/syllabus', '/era/modern-history', '/structure/polity', '/checker',
];
const WIDTHS = [1440, 390];

const PROBE = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const bad = [];
  // 1. plain in-page links must point at something
  for (const a of document.querySelectorAll('main a[href^="#"], #content a[href^="#"]')) {
    const id = decodeURIComponent(a.getAttribute('href').slice(1));
    if (id && !document.getElementById(id)) bad.push('link "' + a.textContent.trim().slice(0, 40) + '" points at #' + id + ', which is not on the page');
  }
  // 2. every Contents entry, clicked, must land its target near the top
  const tab = document.querySelector('.toc-tab');
  const links = () => [...document.querySelectorAll('.toc-panel a[href^="#"]')];
  let n = 0;
  for (let i = 0; i < links().length; i++) {
    const panel = document.querySelector('.toc-panel');
    if (panel && !panel.classList.contains('open') && tab) { tab.click(); await sleep(350); }
    // open folded groups so their parts are clickable too
    document.querySelectorAll('.toc-panel .toc-fold:not(.open):not(.none)').forEach(b => b.click()); await sleep(50);
    const a = links()[i]; if (!a) break;
    const id = decodeURIComponent(a.getAttribute('href').slice(1)), label = a.textContent.trim().slice(0, 50);
    const el = document.getElementById(id);
    if (!el) { bad.push('Contents "' + label + '" has no target (#' + id + ')'); continue; }
    window.scrollTo(0, 0); await sleep(60);
    a.click();
    // wait until smooth scrolling settles (scroll position steady for 300 ms, at most 5 s)
    for (let t = 0, last = -1, still = 0; t < 5000 && still < 300; t += 100) { await sleep(100); if (scrollY === last) still += 100; else { still = 0; last = scrollY; } }
    const top = el.getBoundingClientRect().top, h = innerHeight;
    const atEnd = Math.ceil(scrollY + h) >= document.documentElement.scrollHeight - 2;
    const hb = (() => { const hd = document.querySelector('header.top'); if (!hd) return 0; const r = hd.getBoundingClientRect(), st = getComputedStyle(hd); return st.position === 'sticky' || st.position === 'fixed' ? (r.top < 5 ? r.bottom : 0) : 0; })();
    const head = (el.matches('h1,h2,h3,h4') ? el : el.querySelector('h1,h2,h3,h4')) || el;
    if (el.getClientRects().length && head.getBoundingClientRect().top < hb - 4 && !(top > hb)) bad.push('Contents "' + label + '": target hides under the sticky header (' + Math.round(head.getBoundingClientRect().top) + 'px, header ends at ' + Math.round(hb) + 'px)');
    else if (el.getClientRects().length === 0) bad.push('Contents "' + label + '": target is hidden');
    else if (!(top > -40 && top < h * 0.45) && !(atEnd && top >= 0 && top < h)) bad.push('Contents "' + label + '": target ends up at ' + Math.round(top) + 'px, not at the top');
    n++;
  }
  return { bad, n };
})()`;

const tab = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id = 0; const wait = {}; let loaded = null;
const send = (m, p = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method: m, params: p })); });
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m.error); delete wait[m.id]; } if (m.method === 'Page.loadEventFired' && loaded) loaded(); };
await new Promise(r => (ws.onopen = r));
await send('Page.enable'); await send('Runtime.enable');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0, total = 0;
for (const w of WIDTHS) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 860, deviceScaleFactor: 1, mobile: w <= 700 });
  for (const page of PAGES) {
    const p = new Promise(r => (loaded = r));
    await send('Page.navigate', { url: base + page }); await Promise.race([p, sleep(15000)]); await sleep(1200);
    const r = await send('Runtime.evaluate', { expression: PROBE, awaitPromise: true, returnByValue: true });
    const v = r.result?.value || { bad: ['probe failed: ' + JSON.stringify(r).slice(0, 150)], n: 0 };
    total += v.n;
    if (v.bad.length) { fails += v.bad.length; console.log(`✗ ${page} @ ${w}px\n   ` + v.bad.slice(0, 8).join('\n   ') + (v.bad.length > 8 ? `\n   …and ${v.bad.length - 8} more` : '')); }
  }
}
await send('Page.close').catch(() => {});
console.log(fails ? `\n${fails} Contents / in-page link problems` : `\nContents clean: ${total} Contents links clicked on ${PAGES.length} pages at ${WIDTHS.join(' and ')} px; all land on their target`);
process.exit(fails ? 1 : 0);
