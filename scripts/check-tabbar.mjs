// Phone tab bar check: the bottom bar must be the same four tabs, in the same order, with one
// active tab at most, on every page. Run before each release: node scripts/check-tabbar.mjs [baseUrl] [--pages a,b]
const args = process.argv.slice(2);
const base = (args.find(a => /^https?:/.test(a)) || 'http://localhost:3000').replace(/\/$/, '');
const pagesArg = args[args.indexOf('--pages') + 1];
const PAGES = args.includes('--pages') ? pagesArg.split(',') : [
  '/', '/progress', '/explore', '/subjects', '/upsc-preparation', '/practice', '/subject/polity', '/subject/polity?paper=gs2', '/topic/polity/03-parliament',
  '/learn/polity/03-parliament', '/weak', '/doubts', '/notes', '/settings', '/placement', '/pyq', '/map', '/atlas',
  '/library', '/syllabus', '/search?q=parliament', '/era/modern-history', '/structure/polity', '/structure/economy', '/checker',
];
const PROBE = `(() => {
  const bar = document.querySelector('.mtabs');
  if (!bar || getComputedStyle(bar).display === 'none') return { err: 'no bottom bar' };
  const vis = el => { const r = el.getBoundingClientRect(), st = getComputedStyle(el); return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none' && r.bottom > innerHeight - 120; };
  const tabs = [...bar.querySelectorAll(':scope > a, :scope > button:not(.mt-fab)')].filter(vis);
  return { tabs: tabs.map(t => (t.getAttribute('href') || '') + '|' + t.textContent.trim()), on: tabs.filter(t => t.classList.contains('on')).length };
})()`;
const tab = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id = 0; const wait = {}; let loaded = null;
const send = (m, p = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method: m, params: p })); });
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m.error); delete wait[m.id]; } if (m.method === 'Page.loadEventFired' && loaded) loaded(); };
await new Promise(r => (ws.onopen = r));
await send('Page.enable'); await send('Runtime.enable');
const sleep = ms => new Promise(r => setTimeout(r, ms));
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 1, mobile: true });
let ref = null, fails = 0;
for (const page of PAGES) {
  const p = new Promise(r => (loaded = r));
  await send('Page.navigate', { url: base + page }); await Promise.race([p, sleep(15000)]); await sleep(1000);
  const v = (await send('Runtime.evaluate', { expression: PROBE, returnByValue: true })).result?.value || { err: 'probe failed' };
  const bad = [];
  if (v.err) bad.push(v.err);
  else {
    if (v.tabs.length !== 4) bad.push(`${v.tabs.length} tabs: ${v.tabs.join(', ')}`);
    if (!ref) ref = v.tabs.join(' / '); else if (v.tabs.join(' / ') !== ref) bad.push(`tabs differ: ${v.tabs.join(' / ')} (first page had ${ref})`);
    if (v.on > 1) bad.push(`${v.on} tabs marked active`);
  }
  if (bad.length) { fails += bad.length; console.log(`✗ ${page}\n   ` + bad.join('\n   ')); }
}
ws.close();
await fetch('http://127.0.0.1:9222/json/close/' + tab.id).catch(() => {});
console.log(fails ? `\n${fails} tab bar problems` : `\nTab bar clean: the same 4 tabs on ${PAGES.length} pages at 390 px`);
process.exit(fails ? 1 : 0);
