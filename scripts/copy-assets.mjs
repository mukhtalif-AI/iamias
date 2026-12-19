// Copies the PDF reader, OCR engine and map (Leaflet) files from node_modules into public/vendor
// so the PYQ reader works offline (no CDN). Runs automatically before `npm run dev`.
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '..');
const nm = p => path.join(root, 'node_modules', p);
const out = p => path.join(root, 'public', 'vendor', p);

const copies = [
  [nm('pdfjs-dist/build/pdf.worker.min.mjs'), out('pdf.worker.min.mjs')],
  [nm('tesseract.js/dist/worker.min.js'), out('tesseract/worker.min.js')],
  [nm('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'), out('tesseract/lang/eng.traineddata.gz')],
  ...['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js']
    .map(f => [nm('tesseract.js-core/' + f), out('tesseract/' + f)]),
  [nm('leaflet/dist/leaflet.css'), out('leaflet/leaflet.css')],
  [nm('world-atlas/countries-50m.json'), out('world/countries-50m.json')],
];

// The public website has no PDF reader or OCR (PC-only), so it skips those heavy files.
const PUBLIC = process.env.NEXT_PUBLIC_SITE_MODE === 'public';
const wanted = PUBLIC ? copies.filter(([, to]) => !/tesseract|pdf\.worker/.test(to)) : copies;

let n = 0;
for (const [from, to] of wanted) {
  if (!fs.existsSync(from)) { console.warn('[copy-assets] missing', from, '(run npm install)'); continue; }
  const fresh = fs.existsSync(to) && fs.statSync(to).size === fs.statSync(from).size;
  if (fresh) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  n++;
}
if (n) console.log(`[copy-assets] copied ${n} file(s) to public/vendor`);
