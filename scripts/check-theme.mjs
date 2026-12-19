// Theme check: with a saved theme (dark, then night), every page must load AND stay in that theme
// after the app has started (user: refreshing /progress turned the site light). No AI.
// Run before every release:  node scripts/check-theme.mjs [baseUrl]
const args = process.argv.slice(2);
const base = (args.find(a => /^https?:/.test(a)) || 'http://localhost:3000').replace(/\/$/, '');
const PAGES = ['/', '/progress', '/explore', '/subjects', '/practice', '/placement', '/weak', '/doubts', '/notes', '/settings', '/pyq',
  '/map', '/atlas', '/library', '/syllabus', '/search?q=parliament', '/subject/polity', '/topic/polity/03-parliament', '/learn/polity/03-parliament',
  '/era/modern-history', '/structure/economy', '/structure/polity', '/upsc-preparation', '/account', '/privacy', '/terms', '/nope-404'];
// public-only pages (/account, /privacy, /terms) are 404 on the PC site: skip them there
for (const p of [...PAGES]) { if (p === '/nope-404') continue; const st = (await fetch(base + p).catch(() => ({ status: 0 }))).status; if (st === 404) PAGES.splice(PAGES.indexOf(p), 1); }
const tab = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id = 0; const wait = {}; let loaded = null;
const send = (m, p = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method: m, params: p })); });
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m.error); delete wait[m.id]; } if (m.method === 'Page.loadEventFired' && loaded) loaded(); };
await new Promise(r => (ws.onopen = r));
await send('Page.enable'); await send('Runtime.enable');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async url => { const p = new Promise(r => (loaded = r)); await send('Page.navigate', { url }); await Promise.race([p, sleep(15000)]); };
const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true })).result?.value;
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await go(base + '/');
let fails = 0;
for (const saved of ['dark', 'night']) {
  await ev(`localStorage.setItem('upsc.theme','${saved}')`);
  for (const page of PAGES) {
    await go(base + page);
    const want = `document.documentElement.dataset.theme==='dark' && ${saved === 'night' ? "document.documentElement.dataset.night==='on'" : '!document.documentElement.dataset.night'}`;
    const early = await ev(want);
    await sleep(2500);
    const late = await ev(want);
    if (!early || !late) { fails++; console.log(`✗ ${page}: saved "${saved}" but page shows ${await ev("document.documentElement.dataset.theme+(document.documentElement.dataset.night?'/night':'')")} (${!early ? 'at load' : 'after the app started'})`); }
  }
}
await ev(`localStorage.removeItem('upsc.theme')`);
await send('Page.close').catch(() => {});
console.log(fails ? `\n${fails} pages lose the saved theme` : `\nTheme clean: ${PAGES.length} pages keep a saved dark and night theme`);
process.exit(fails ? 1 : 0);
