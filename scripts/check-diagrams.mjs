// Diagram label check: node scripts/check-diagrams.mjs [baseUrl] [--pages a,b] [--json]
// Needs Chrome/Edge started with --remote-debugging-port=9222 (headless is fine).
// Opens each page at desktop and phone width, runs scripts/diagram-audit.js, lists label problems.
import { readFileSync } from 'fs';
const args = process.argv.slice(2);
const base = (args.find(a => a.startsWith('http')) || 'http://localhost:3000').replace(/\/$/, '');
const pi = args.indexOf('--pages');
const pages = pi >= 0 ? args[pi + 1].split(',') : ['/structure/economy', '/structure/geography', '/structure/polity', '/topic/economy/00-how-the-economy-works', '/topic/economy/01-money-banking-rbi', '/topic/modern-history/07-gandhian-era-1917-1934', '/topic/geography/01-india-rivers-lakes-passes', '/topic/polity/00-making-of-constitution-preamble', '/map', '/atlas'];
const audit = readFileSync(new URL('./diagram-audit.js', import.meta.url), 'utf8');
const scroll = `(async()=>{const s=[...document.querySelectorAll('.scene')];for(const e of s){e.scrollIntoView();await new Promise(r=>setTimeout(r,500));const r=${audit};(window.__dg=window.__dg||[]).push(...r)}if(!s.length)window.__dg=${audit};return JSON.stringify(window.__dg)})()`;
const all = [];
for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) for (const p of pages) {
  const tab = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl); let id = 0; const wait = {};
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m.error); delete wait[m.id]; } };
  await new Promise(r => (ws.onopen = r));
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
  await send('Page.navigate', { url: base + p }); await new Promise(r => setTimeout(r, 3000));
  const r = await send('Runtime.evaluate', { expression: scroll, awaitPromise: true });
  let found = []; try { found = JSON.parse(r.result.value); } catch { found = [{ kind: 'error', text: JSON.stringify(r).slice(0, 200) }]; }
  const seen = new Set();
  for (const f of found) { const k = JSON.stringify(f); if (seen.has(k)) continue; seen.add(k); all.push({ page: p, width: w, ...f }); }
  await send('Page.close').catch(() => {}); ws.close();
}
if (args.includes('--json')) console.log(JSON.stringify(all, null, 1));
else { for (const f of all) console.log(`${f.width}px ${f.page} · ${f.where} · ${f.kind}: ${f.text}${f.px ? ' (' + f.px + 'px)' : ''}${f.ratio ? ' (' + f.ratio + ':1)' : ''}`); console.log(all.length ? `${all.length} label problems` : 'All diagram labels clean'); }
process.exit(all.length ? 1 : 0);
