// Text size + Display button check (user: "why setting us buried so deep and why font size charger is not working").
// 1) On a phone (390) and a PC (1440) the header has the Display button (>=44px on phones); it opens a panel with
//    Theme, Text size and a link to /settings; tapping the biggest "A" really grows the page text.
// 2) With a saved size of 1.3, every page's main text is >=1.2x its normal size, at load and after a reload.
// No AI. Run before every release:  node scripts/check-textsize.mjs [baseUrl]
const args = process.argv.slice(2);
const base = (args.find(a => /^https?:/.test(a)) || 'http://localhost:3000').replace(/\/$/, '');
const PAGES = ['/', '/progress', '/explore', '/subjects', '/practice', '/placement', '/weak', '/doubts', '/notes', '/settings', '/pyq',
  '/atlas', '/library', '/syllabus', '/search?q=parliament', '/subject/polity', '/topic/polity/03-parliament', '/learn/polity/03-parliament',
  '/era/modern-history', '/structure/economy', '/upsc-preparation', '/account', '/privacy'];
// public-only pages (/account, /privacy) are 404 on the PC site: skip them there
for (const p of [...PAGES]) { const st = (await fetch(base + p).catch(() => ({ status: 0 }))).status; if (st === 404) PAGES.splice(PAGES.indexOf(p), 1); }
const tab = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id = 0; const wait = {}; let loaded = null;
const send = (m, p = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method: m, params: p })); });
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m.error); delete wait[m.id]; } if (m.method === 'Page.loadEventFired' && loaded) loaded(); };
await new Promise(r => (ws.onopen = r));
await send('Page.enable'); await send('Runtime.enable');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async url => { const p = new Promise(r => (loaded = r)); await send('Page.navigate', { url }); await Promise.race([p, sleep(15000)]); await sleep(1200); };
const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.value;
const size = (w, h, mobile) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
// font size of the page's main reading text: the paragraph-ish element with the most text inside <main>
const MAIN = `(()=>{let best=null,n=0;for(const e of document.querySelectorAll('main p, main li, main .ui-item, main td')){const r=e.getBoundingClientRect();if(!r.width)continue;const t=(e.innerText||'').length;if(t>n){n=t;best=e}}return best?parseFloat(getComputedStyle(best).fontSize):parseFloat(getComputedStyle(document.querySelector('main')||document.body).fontSize)})()`;
let fails = 0; const bad = m => { fails++; console.log('✗ ' + m); };

await size(390, 844, true); await go(base + '/');
await ev(`localStorage.removeItem('upsc.textsize')`);
for (const [w, h, mobile] of [[390, 844, true], [1440, 900, false]]) {
  await size(w, h, mobile); await go(base + '/practice');
  const btn = await ev(`(()=>{const b=document.querySelector('header.top .dispbtn');if(!b)return null;const r=b.getBoundingClientRect();return {w:r.width,h:r.height,vis:r.width>0&&getComputedStyle(b).visibility!=='hidden'}})()`);
  if (!btn || !btn.vis) { bad(`@${w}: no Display button in the header`); continue; }
  if (mobile && (btn.w < 44 || btn.h < 44)) bad(`@${w}: Display button is ${Math.round(btn.w)}x${Math.round(btn.h)}, needs 44x44`);
  const before = await ev(MAIN);
  const HEAD = `(()=>{const h=document.querySelector('header.top').getBoundingClientRect(),b=document.querySelector('header.top .dispbtn').getBoundingClientRect();return Math.round(h.height)+'/'+Math.round(b.width)+'x'+Math.round(b.height)})()`;
  const headBefore = await ev(HEAD);
  const panel = await ev(`(async()=>{document.querySelector('header.top .dispbtn').click();await new Promise(r=>setTimeout(r,300));const p=document.querySelector('.disp-panel');if(!p)return null;const r=p.getBoundingClientRect();
    return {themes:p.querySelectorAll('[aria-label="Theme"] button').length,sizes:p.querySelectorAll('[aria-label="Text size"] button').length,link:!!p.querySelector('a[href="/settings"]'),inside:r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1}})()`);
  if (!panel) { bad(`@${w}: Display button opens no panel`); continue; }
  if (panel.themes < 3) bad(`@${w}: Display panel has ${panel.themes} theme buttons`);
  if (panel.sizes < 3) bad(`@${w}: Display panel has ${panel.sizes} text size buttons`);
  if (!panel.link) bad(`@${w}: Display panel has no link to Settings`);
  if (!panel.inside) bad(`@${w}: Display panel runs off the screen`);
  await ev(`(()=>{const b=[...document.querySelectorAll('.disp-panel [aria-label="Text size"] button')];b[b.length-1].click()})()`);
  await sleep(300);
  const after = await ev(MAIN);
  if (!(after >= before * 1.2)) bad(`@${w}: biggest text size changed the text ${before}px -> ${after}px`);
  const headAfter = await ev(HEAD);
  if (headAfter !== headBefore) bad(`@${w}: header changed size at the biggest text size (height/button ${headBefore} -> ${headAfter}); it must stay the same`);
  const prev = await ev(`[...document.querySelectorAll('.disp-panel [aria-label="Text size"] button')].map(b=>parseFloat(getComputedStyle(b).fontSize))`);
  if (!prev || prev.length < 3 || prev.some((v, i) => i && v <= prev[i - 1])) bad(`@${w}: the text size "A" previews are not growing (${prev})`);
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`); await sleep(200);
  if (await ev(`!!document.querySelector('.disp-panel')`)) bad(`@${w}: Esc does not close the Display panel`);
  await go(base + '/practice');
  const kept = await ev(MAIN);
  if (!(kept >= before * 1.2)) bad(`@${w}: text size was lost after a refresh (${kept}px, normal ${before}px)`);
  await ev(`localStorage.removeItem('upsc.textsize')`);
}

await size(390, 844, true);
for (const page of PAGES) {
  await ev(`localStorage.removeItem('upsc.textsize')`);
  await go(base + page); const normal = await ev(MAIN);
  await ev(`localStorage.setItem('upsc.textsize','1.3')`);
  await go(base + page); const big = await ev(MAIN);
  await sleep(2000); const late = await ev(MAIN);
  if (!(big >= normal * 1.2) || !(late >= normal * 1.2)) bad(`${page}: saved text size 1.3 but text is ${normal}px -> ${big}px (${late}px after the app started)`);
}
await ev(`localStorage.removeItem('upsc.textsize')`);
await send('Page.close').catch(() => {});
console.log(fails ? `\n${fails} text size problems` : `\nText size clean: Display button on phone + PC, ${PAGES.length} pages follow and keep the saved size`);
process.exit(fails ? 1 : 0);
