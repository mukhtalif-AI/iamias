// Land outline of the Indian region as SVG paths, from world-atlas (offline).
// Only land vs sea is drawn, no country borders, so no boundary is shown at all.
import fs from 'fs/promises';
import path from 'path';
import { feature } from 'topojson-client';

export const BOX = { lon0: 66, lon1: 99, lat0: 5.5, lat1: 37.5, k: 20 };
const C = Math.cos((22 * Math.PI) / 180);
export const project = (lat, lng) => [+((lng - BOX.lon0) * BOX.k * C).toFixed(1), +((BOX.lat1 - lat) * BOX.k).toFixed(1)];
export const SIZE = { W: +((BOX.lon1 - BOX.lon0) * BOX.k * C).toFixed(0), H: (BOX.lat1 - BOX.lat0) * BOX.k };

let cache = null;
export async function indiaLand() {
  if (cache) return cache;
  const file = path.join(process.cwd(), 'node_modules', 'world-atlas', 'countries-50m.json');
  const topo = JSON.parse(await fs.readFile(file, 'utf8'));
  const geo = feature(topo, topo.objects.countries);
  const paths = [];
  const inBox = ring => ring.some(([lng, lat]) => lng > BOX.lon0 - 8 && lng < BOX.lon1 + 8 && lat > BOX.lat0 - 8 && lat < BOX.lat1 + 8);
  for (const f of geo.features) {
    const polys = f.geometry?.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry?.type === 'MultiPolygon' ? f.geometry.coordinates : [];
    for (const poly of polys) {
      if (!inBox(poly[0])) continue;
      paths.push(poly.map(ring => {
        const pts = []; let last = '';
        for (const [lng, lat] of ring) { const [x, y] = project(lat, lng); const k = `${Math.round(x)},${Math.round(y)}`; if (k !== last) { pts.push(k); last = k; } }
        return pts.length > 2 ? 'M' + pts.join('L') + 'Z' : '';
      }).join(''));
    }
  }
  cache = { ...SIZE, land: paths };
  return cache;
}
