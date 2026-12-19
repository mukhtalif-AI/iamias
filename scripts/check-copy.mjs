// Copy-length check (user: "it feels very unprofessional because site talk too much instead of simple 1 2 line").
// Site copy (page intros, empty states, hints, source notes, footer) must be at most 2 lines on a 390px phone
// (search snippets are clamped to 2 lines). Reading content (chapter notes, lessons, questions, the user's own doubts/notes,
// legal pages and the long-form guide) is not site copy and is skipped. No AI.
// Run before every release:  node scripts/check-copy.mjs [baseUrl]   Must say "Copy clean".
const args = process.argv.slice(2);
const base = (args.find(a => /^https?:/.test(a)) || 'http://localhost:3000').replace(/\/$/, '');
const PAGES = ['/', '/progress', '/explore', '/subjects', '/practice', '/placement', '/weak', '/doubts', '/notes', '/settings', '/pyq',
  '/pyq/questions', '/map', '/atlas', '/library', '/syllabus', '/search?q=parliament', '/subject/polity', '/subject/polity?paper=gs2',
  '/topic/polity/03-parliament', '/learn/polity/03-parliament', '/era/modern-history', '/structure/economy', '/structure/polity',
  '/connections', '/account', '/support', '/checker', '/nope-404'];
const SKIP = '.md, .story, .scene, .storyboard, article, .qstem, .qopts, .pyqlist, .pyqcard, .lesson-body, .ls-body, .clozetext, .chain, .doubt-card, .doubt-quote, .notepad, .mw, .mainswriter, .tryit-q, .cs-v, .why, .q-why, .placement-q, .pl-q, .scene-text, .board, .bd, .em, .pm, .vis, .chips, .cx4-copy, .rc, .flash, .nextlesson, h1, h2, h3, script, noscript, .sr-only, [hidden]';
for (const p of [...PAGES]) { if (p === '/nope-404') continue; const st = (await fetch(base + p).catch(() => ({ status: 0 }))).status; if (st === 404) PAGES.splice(PAGES.indexOf(p), 1); }
const tab = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id = 0; const wait = {}; let loaded = null;
const send = (m, p = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method: m, params: p })); });
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m.error); delete wait[m.id]; } if (m.method === 'Page.loadEventFired' && loaded) loaded(); };
await new Promise(r => (ws.onopen = r));
await send('Page.enable'); await send('Runtime.enable');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async url => { const p = new Promise(r => (loaded = r)); await send('Page.navigate', { url }); await Promise.race([p, sleep(15000)]); await sleep(1800); };
const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true })).result?.value;
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await go(base + '/'); await ev(`localStorage.removeItem('upsc.textsize')`);
const PROBE = `(()=>{const SKIP=${JSON.stringify(SKIP)};const out=[];
for(const e of document.querySelectorAll('main p, main small, main .lead, main .ui-empty, main .empty, main figcaption, footer p, footer small')){
  if(e.closest(SKIP))continue; if(e.querySelector('p'))continue; const r=e.getBoundingClientRect(); if(!r.width||!r.height)continue;
  const cs=getComputedStyle(e); if(cs.visibility==='hidden'||cs.display.startsWith('inline'))continue;
  const t=(e.innerText||'').replace(/\\s+/g,' ').trim(); if(!t)continue;
  const lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.5; const h=r.height-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom)-parseFloat(cs.borderTopWidth)-parseFloat(cs.borderBottomWidth); const lines=Math.round(h/lh);
  if(lines>2) out.push(lines+' lines, '+t.length+' chars: '+t.slice(0,90)+(t.length>90?'…':''));
}return out})()`;
let fails = 0;
for (const page of PAGES) {
  await go(base + page);
  const bad = await ev(PROBE) || [];
  if (bad.length) { fails += bad.length; console.log(`✗ ${page}`); for (const b of bad) console.log('   ' + b); }
}
await send('Page.close').catch(() => {});
console.log(fails ? `\n${fails} pieces of site copy longer than 2 lines / 120 characters` : `\nCopy clean: ${PAGES.length} pages, every intro, empty state and note fits in 2 lines`);
process.exit(fails ? 1 : 0);
