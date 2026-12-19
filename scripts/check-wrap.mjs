// Wrap-alignment check (user: "why second line shifted ... how we keep making formatting mistakes").
// Every block of text that wraps must start each line at the same left edge: no line indented
// further than the first (the old WHY / WHAT / LED TO hanging-indent bug), no ragged starts.
// Covers label/value rows, timelines, lists, callouts, quiz options, puzzle cards, boards.
// Run before every release:  node scripts/check-wrap.mjs [baseUrl] [--pages /a,/b] [--widths 360,390,1440]
// Needs Chrome with remote debugging on 127.0.0.1:9222.
const args = process.argv.slice(2);
const base = (args.find(a => /^https?:/.test(a)) || 'http://localhost:3000').replace(/\/$/, '');
const opt = k => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const PAGES = opt('--pages') ? opt('--pages').split(',') : [
  '/', '/progress', '/explore', '/subjects', '/upsc-preparation', '/practice', '/subject/polity', '/topic/polity/00-making-of-constitution-preamble',
  '/topic/polity/03-parliament', '/topic/modern-history/07-gandhian-era-1917-1934', '/topic/economy/01-money-banking-rbi',
  '/learn/polity/00-making-of-constitution-preamble?step=check', '/learn/polity/03-parliament', '/weak', '/doubts', '/notes', '/settings',
  '/placement', '/pyq', '/pyq/questions', '/map', '/atlas', '/syllabus', '/era/modern-history', '/structure/polity', '/structure/economy',
  '/structure/geography', '/structure/environment', '/structure/science-tech', '/account', '/support',
];
const WIDTHS = (opt('--widths') || '360,390,1440').split(',').map(Number);

const PROBE = `(() => {
  const out = [];
  const name = e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : '') + ' "' + (e.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 40) + '"';
  const INLINE = /^(inline|inline-block|contents)$/; // inline-flex / inline-grid children lay out their own lines
  for (const e of document.querySelectorAll('body *')) {
    if (/^(SCRIPT|STYLE|SVG|svg|TEXTAREA|INPUT|SELECT|OPTION|CODE|PRE|IFRAME|CANVAS|IMG)$/.test(e.tagName) || e.closest('svg, pre, code, [aria-hidden="true"], .leaflet-container, .np-edit')) continue;
    const st = getComputedStyle(e);
    if (INLINE.test(st.display) || /^inline-(flex|grid)$/.test(st.display) || st.display === 'none' || st.visibility === 'hidden') continue;
    if (!/^(left|start|justify)$/.test(st.textAlign)) continue;
    // a leaf block: all child elements are inline content
    if ([...e.children].some(c => !INLINE.test(getComputedStyle(c).display) && c.tagName !== 'BR')) continue;
    if (!e.textContent.trim() || e.getClientRects().length === 0) continue;
    if (getComputedStyle(e, '::first-letter').float !== 'none') continue;
    // the hidden back of a flip card (3D-rotated): its line boxes are mirrored, not laid out wrongly
    let flipped = false; for (let a = e; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (s.backfaceVisibility === 'hidden' || /matrix3d/.test(s.transform)) { flipped = true; break; } }
    if (flipped) continue; // a drop cap: lines beside it are meant to step in
    const r = document.createRange(); r.selectNodeContents(e);
    const rects = [...r.getClientRects()].filter(x => x.width > 1 && x.height > 4);
    if (rects.length < 2) continue;
    const lh = parseFloat(st.lineHeight) || parseFloat(st.fontSize) * 1.4;
    const lines = [];
    for (const x of rects.sort((a, b) => a.top - b.top || a.left - b.left)) {
      const mid = x.top + x.height / 2;
      const L = lines.find(l => Math.abs(l.mid - mid) < lh * 0.45);
      if (L) L.left = Math.min(L.left, x.left); else lines.push({ mid, left: x.left });
    }
    if (lines.length < 2) continue;
    const first = lines[0].left, rest = lines.slice(1).map(l => l.left);
    // a label at the start of line 1 (WHY, a chip, a number): wrapped lines may hang under the text after it
    const lab = e.firstElementChild && e.firstChild === e.firstElementChild || (e.firstChild && !e.firstChild.textContent.trim() && e.firstElementChild) ? e.firstElementChild : null;
    let after = null;
    if (lab && /inline-block|inline-flex/.test(getComputedStyle(lab).display)) {
      const lr = lab.getBoundingClientRect();
      const r2 = document.createRange(); r2.setStartAfter(lab); r2.setEnd(e, e.childNodes.length);
      const a = [...r2.getClientRects()].filter(x => x.width > 1 && Math.abs(x.top + x.height / 2 - lines[0].mid) < lh * 0.45);
      if (a.length) after = Math.min(...a.map(x => x.left)); else after = lr.right;
    }
    const ok = x => Math.abs(x - first) <= 2 || (after != null && Math.abs(x - after) <= 2);
    const bad = rest.filter(x => !ok(x));
    const spread = Math.max(...rest) - Math.min(...rest);
    if (bad.length) out.push('line 2+ starts ' + Math.round(bad[0] - (after ?? first)) + 'px off the first line text: ' + name(e));
    else if (spread > 2) out.push('wrapped lines start at different edges (' + Math.round(spread) + 'px): ' + name(e));
  }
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
let fails = 0;
for (const page of PAGES) for (const w of WIDTHS) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w <= 700 });
  await go(base + page);
  const r = await send('Runtime.evaluate', { expression: PROBE, returnByValue: true });
  const list = r.result?.value || ['probe failed: ' + JSON.stringify(r).slice(0, 120)];
  if (list.length) { fails += list.length; console.log(`✗ ${page} @ ${w}px\n   ` + list.slice(0, 8).join('\n   ') + (list.length > 8 ? `\n   …and ${list.length - 8} more` : '')); }
}
await send('Page.close').catch(() => {});
console.log(fails ? `\n${fails} wrap problems across ${PAGES.length} pages x ${WIDTHS.length} widths` : `\nWrap clean: ${PAGES.length} pages x ${WIDTHS.length} widths, every wrapped line starts at the same edge`);
process.exit(fails ? 1 : 0);
