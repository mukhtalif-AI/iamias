// Runs inside a page (scripts/check-diagrams.mjs injects it). Returns problems with SVG labels:
// too small, overlapping another label, a line drawn across the words, or low contrast.
(() => {
  const out = [];
  const rgb = c => { if (!c) return null; let m = c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/); if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
    m = c.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?/); if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] === undefined ? 1 : +m[4]]; return null; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const pageBg = el => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c[3] > 0.5) return c; } return [255, 255, 255, 1]; };
  const visible = el => { const r = el.getBoundingClientRect(); if (!r.width) return false; for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; } return true; };
  const name = t => (t.textContent || '').trim().slice(0, 30);
  document.querySelectorAll('svg').forEach((svg, si) => {
    if (!visible(svg)) return;
    const vb = svg.viewBox?.baseVal, sr = svg.getBoundingClientRect(), scale = vb && vb.width ? sr.width / vb.width : 1;
    const where = svg.getAttribute('aria-label')?.slice(0, 40) || svg.className.baseVal || 'svg' + si;
    const texts = [...svg.querySelectorAll('text')].filter(t => visible(t) && name(t));
    const R = texts.map(t => t.getBoundingClientRect());
    texts.forEach((t, i) => {
      const px = parseFloat(getComputedStyle(t).fontSize) * scale;
      if (px < 10.5) out.push({ where, kind: 'small', text: name(t), px: +px.toFixed(1) });
      for (let j = i + 1; j < texts.length; j++) { const a = R[i], b = R[j];
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push({ where, kind: 'overlap', text: name(t) + ' / ' + name(texts[j]) }); }
      const halo = t.parentElement?.classList.contains('svl') ? t.parentElement.querySelector('.svl-bg') : null;
      const box = halo || [...(t.parentElement?.children || [])].filter(e => e.tagName === 'rect' && e.getBBox().width > 20).pop();
      const boxFill = box && rgb(getComputedStyle(box).fill);
      const fg = rgb(getComputedStyle(t).fill), bg = boxFill && boxFill[3] > 0.5 && +getComputedStyle(box).fillOpacity > 0.5 ? boxFill : pageBg(svg);
      if (fg && bg && ratio(fg, bg) < 4.5) out.push({ where, kind: 'contrast', text: name(t), ratio: +ratio(fg, bg).toFixed(2) });
    });
    // lines drawn across words: unhaloed labels, or lines painted on top of a halo
    const all = [...svg.querySelectorAll('*')];
    const strokes = [...svg.querySelectorAll('path,line,polyline')].filter(p => visible(p) && getComputedStyle(p).fill === 'none' || p.tagName !== 'path');
    strokes.forEach(p => {
      if (!visible(p) || getComputedStyle(p).stroke === 'none' || p.closest('marker')) return;
      let L = 0; try { L = p.getTotalLength(); } catch { return; }
      const m = p.getScreenCTM(); if (!m) return;
      const pts = []; for (let d = 0; d <= L; d += Math.max(2, L / 200)) { const q = p.getPointAtLength(d); pts.push([q.x * m.a + q.y * m.c + m.e, q.x * m.b + q.y * m.d + m.f]); }
      texts.forEach((t, i) => {
        if (p.parentElement === t.parentElement || p.closest('g') === t.closest('g') && t.closest('g')?.querySelector('rect')) return; // a box's own label
        const r = R[i], halo = t.parentElement?.classList.contains('svl');
        if (halo && all.indexOf(p) < all.indexOf(t)) return; // halo paints over it
        const own = [...(t.parentElement?.children || [])].find(e => e.tagName === 'rect');
        if (own && all.indexOf(p) < all.indexOf(own)) return; // the text's own box hides the line
        if (pts.some(([x, y]) => x > r.left + 1 && x < r.right - 1 && y > r.top + 1 && y < r.bottom - 1)) out.push({ where, kind: 'line', text: name(t) });
      });
    });
  });
  return out;
})()
