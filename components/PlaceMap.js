'use client';
// A small Leaflet map of places. Rivers, ranges and currents are drawn as their
// rough course; everything else is a dot. Tiles come from CARTO/OpenStreetMap
// (needs internet); the map only starts when it scrolls into view.
import { useEffect, useRef, useState } from 'react';

export const KIND_COLOR = {
  river: '#2563eb', current: '#0891b2', range: '#92400e', peak: '#7c2d12', plateau: '#a16207', region: '#4d7c0f',
  desert: '#ca8a04', pass: '#b45309', lake: '#0284c7', wetland: '#0f766e', park: '#15803d', island: '#0d9488',
  sea: '#1d4ed8', strait: '#dc2626', port: '#c2410c', dam: '#475569', site: '#be185d', heritage: '#9a3412', history: '#0d7480',
};

const mappable = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng);

let outlineP = null;
function loadOutline() {
  if (!outlineP) outlineP = Promise.all([fetch('/vendor/world/countries-50m.json').then(r => (r.ok ? r.json() : null)), import('topojson-client')])
    .then(([topo, tj]) => (topo ? tj.feature(topo, topo.objects.countries) : null)).catch(() => null);
  return outlineP;
}

export default function PlaceMap({ places, focus, onPick, height = 280, zoom }) {
  const box = useRef(null);
  const map = useRef(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const list = (places || []).filter(mappable);
  const key = list.map(p => p.id).join('|') + '#' + (focus || '');

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); io.disconnect(); } }, { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !list.length) return;
    let dead = false;
    import('leaflet').then(({ default: L }) => {
      if (dead || !box.current) return;
      if (map.current) { map.current.remove(); map.current = null; }
      const dark = document.documentElement.dataset.theme === 'dark';
      const m = L.map(box.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false, worldCopyJump: true });
      map.current = m;
      // OpenStreetMap's own tiles: free, no API key. Dark theme dims them with a CSS filter.
      let errors = 0;
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        className: dark ? 'tiles-dark' : '',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      }).on('tileerror', () => { if (++errors > 3) setFailed(true); }).on('tileload', () => { errors = 0; setFailed(false); }).addTo(m);
      // Offline-safe base: country outlines bundled with the site, drawn under the tiles,
      // so the map still shows land and borders with no internet.
      loadOutline().then(geo => {
        if (!geo || map.current !== m) return;
        if (!m.getPane('outline')) { m.createPane('outline'); m.getPane('outline').style.zIndex = 150; }
        L.geoJSON(geo, { pane: 'outline', interactive: false, style: { color: dark ? '#4b5b62' : '#9fb0b7', weight: 0.8, fillColor: dark ? '#22313a' : '#e6ecee', fillOpacity: 1 } }).addTo(m);
      });
      const bounds = [];
      for (const p of list) {
        const color = KIND_COLOR[p.kind] || '#c2410c';
        const strong = !focus || focus === p.id;
        let layer;
        if (p.line && p.line.length > 1) {
          layer = L.polyline(p.line, { color, weight: strong ? 4 : 3, opacity: strong ? 0.9 : 0.55, dashArray: p.kind === 'current' ? '8 6' : null });
          p.line.forEach(pt => bounds.push(pt));
          if (p.kind === 'river') L.circleMarker(p.line[p.line.length - 1], { radius: 3, color, fillColor: color, fillOpacity: 1, weight: 1 }).addTo(m);
        } else {
          layer = L.circleMarker([p.lat, p.lng], { radius: strong ? 7 : 5, color: '#fff', weight: 2, fillColor: color, fillOpacity: 0.95 });
          bounds.push([p.lat, p.lng]);
        }
        layer.bindTooltip(p.name, { direction: 'top', permanent: list.length <= 6, className: 'maptip' });
        if (onPick) layer.on('click', () => onPick(p.id));
        layer.addTo(m);
      }
      const f = focus && list.find(p => p.id === focus);
      if (f && !(f.line && f.line.length > 1)) m.setView([f.lat, f.lng], zoom || 6);
      else if (bounds.length === 1) m.setView(bounds[0], zoom || 6);
      else m.fitBounds(bounds, { padding: [28, 28], maxZoom: zoom || 7 });
    }).catch(() => setFailed(true));
    return () => { dead = true; if (map.current) { map.current.remove(); map.current = null; } };
  }, [visible, key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!list.length) return null;
  return (
    <div className="placemap">
      <div ref={box} className="placemap-canvas" style={{ height }} />
      {failed && <p className="small muted maphint">Street map needs internet, so this is the simple offline map.</p>}
    </div>
  );
}
