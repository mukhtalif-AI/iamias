'use client';
// Reads question papers dropped into 05_PYQ. PDFs with a text layer are read
// directly; scanned pages go through OCR (Tesseract) right here in the browser.
// Results are saved as 05_PYQ/_ocr/<paper>.txt and 05_PYQ/data/<paper>.json.
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { guessMeta, parseQuestions, PAGE_SEP } from '../lib/pyqParse';
import { award } from '../lib/progress';
import { confetti } from './Celebrate';
import { Page, PageHead } from './ui';
import { Icon } from './Icon';

async function extract(rel, onProgress, onlyOcrFor) {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.mjs';
  const buf = await (await fetch('/api/pyq/pdf?path=' + encodeURIComponent(rel))).arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: buf }).promise;
  const pages = [];
  let worker = null, ocrPages = 0;
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      onProgress({ page: n, total: pdf.numPages, step: 'Reading text' });
      const page = await pdf.getPage(n);
      const tc = await page.getTextContent();
      let text = tc.items.map(it => it.str + (it.hasEOL ? '\n' : '')).join('').trim();
      if (text.replace(/\s/g, '').length < 80 || onlyOcrFor) {
        // scanned page: render and OCR
        if (!worker) {
          onProgress({ page: n, total: pdf.numPages, step: 'Loading OCR engine (first time takes a moment)' });
          const { createWorker } = await import('tesseract.js');
          worker = await createWorker('eng', 1, {
            workerPath: '/vendor/tesseract/worker.min.js',
            corePath: '/vendor/tesseract',
            langPath: '/vendor/tesseract/lang',
            gzip: true,
          });
        }
        onProgress({ page: n, total: pdf.numPages, step: 'OCR' });
        const vp = page.getViewport({ scale: 2.6 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width; canvas.height = vp.height;
        await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        const { data } = await worker.recognize(canvas);
        // Hindi pages read with the English model come out as low-confidence junk; keep them in
        // the raw text but the question parser drops non-English lines.
        text = data.text;
        ocrPages++;
        canvas.width = canvas.height = 0;
      }
      pages.push(`${PAGE_SEP(n)}\n${text}`);
    }
  } finally {
    if (worker) await worker.terminate();
  }
  return { text: pages.join('\n'), numPages: pdf.numPages, ocrPages };
}

function Row({ p, onDone }) {
  const [busy, setBusy] = useState(null);
  const [result, setResult] = useState(null);
  const [meta, setMeta] = useState(() => { const m = guessMeta(p.rel); return { exam: p.exam || m.exam, year: p.year || m.year || '', paper: p.paper || m.paper }; });
  const [err, setErr] = useState('');

  async function read() {
    setErr(''); setResult(null);
    try {
      setBusy({ page: 0, total: 0, step: 'Opening' });
      const r = await extract(p.rel, setBusy);
      const m = { ...meta, year: meta.year ? +meta.year : null };
      const questions = parseQuestions(r.text, m);
      setResult({ ...r, questions, m });
    } catch (e) { setErr(String(e.message || e)); }
    setBusy(null);
  }
  async function save(force = false) {
    const { m, questions, text } = result;
    const res = await fetch('/api/pyq/save', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rel: p.rel, ocrText: text, force, data: { exam: m.exam, year: m.year, paper: m.paper, questions } }),
    });
    const j = await res.json();
    if (res.status === 409) {
      if (confirm(`This paper already has ${j.count} questions saved (by ${j.existingSource}). Replace them with this reading?`)) return save(true);
      return;
    }
    if (!res.ok) { setErr(j.error || 'Save failed'); return; }
    award(25, 'Paper added', 'pyq'); confetti();
    setResult(null); onDone();
  }

  return (
    <li className={`paper ${busy || result || err ? 'open' : ''} ${p.questions != null ? 'done' : ''}`}>
      <div className="row wrap">
        <span className="pname">{p.paper || 'Paper'} <span className="muted">{p.year || ''}</span></span>
        <span className="muted small" title={p.rel}>{p.name}</span>
        <span className="spacer" />
        {p.questions != null
          ? <Link className="pill st-confident" href={`/pyq/questions?year=${p.year || ''}&paper=${p.paper || ''}&exam=${p.exam || ''}`}>{p.questions} Qs →</Link>
          : p.hasOcr ? <span className="pill">Text extracted</span> : <span className="pill ghost">Not read yet</span>}
        {!busy && (p.questions == null
          ? <button className="primary" onClick={read}><Icon name="search" /> Read paper</button>
          : <button className="iconbtn" title="Read this paper again with OCR" onClick={read}>↻</button>)}
      </div>
      {busy && (
        <div className="ocrprog">
          <div className="qbar"><i style={{ width: `${busy.total ? (busy.page / busy.total) * 100 : 3}%` }} /></div>
          <span className="small muted">{busy.step}{busy.total ? ` · page ${busy.page}/${busy.total}` : ''}</span>
        </div>
      )}
      {err && <p className="warn">Could not read this paper: {err}</p>}
      {result && (
        <div className="ocrresult">
          <p className="small">
            Read {result.numPages} pages ({result.ocrPages ? `${result.ocrPages} by OCR` : 'text layer, no OCR needed'}). Found <b>{result.questions.length}</b> questions.
            {result.m.paper === 'Essay' && ' Essay papers are saved as text only.'}
          </p>
          <div className="row wrap">
            <select value={meta.exam} onChange={e => setMeta({ ...meta, exam: e.target.value })}><option value="prelims">Prelims</option><option value="mains">Mains</option></select>
            <input className="inp sm" value={meta.year} onChange={e => setMeta({ ...meta, year: e.target.value })} placeholder="Year" />
            <select value={meta.paper} onChange={e => setMeta({ ...meta, paper: e.target.value })}>{['GS1', 'CSAT', 'GS2', 'GS3', 'GS4', 'Essay'].map(x => <option key={x}>{x}</option>)}</select>
            <button onClick={() => { const m = { ...meta, year: meta.year ? +meta.year : null }; setResult(r => ({ ...r, m, questions: parseQuestions(r.text, m) })); }}>Re-split with these</button>
            <button className="primary" onClick={() => save(false)}><Icon name="download" /> Save to 05_PYQ</button>
          </div>
          <details><summary className="small">Preview questions</summary>
            <ol className="pyqlist mini">{result.questions.slice(0, 15).map(q => (
              <li key={q.id}><b>Q{q.q_no}.</b> {q.question.slice(0, 220)}{q.options && <span className="muted"> · (a) {q.options.a?.slice(0, 40)}…</span>}</li>
            ))}</ol>
          </details>
          <details><summary className="small">Raw text</summary><pre className="raw">{result.text.slice(0, 6000)}</pre></details>
        </div>
      )}
    </li>
  );
}

export default function PyqReader({ papers }) {
  const router = useRouter();
  const [drag, setDrag] = useState(false);
  const [msg, setMsg] = useState('');
  const input = useRef(null);
  const total = papers.reduce((a, p) => a + (p.questions || 0), 0);

  async function upload(files) {
    const fd = new FormData();
    [...files].filter(f => /\.pdf$/i.test(f.name)).forEach(f => fd.append('files', f));
    if (!fd.getAll('files').length) { setMsg('Only PDF files can be added.'); return; }
    setMsg('Uploading…');
    const r = await fetch('/api/pyq/upload', { method: 'POST', body: fd });
    const j = await r.json();
    setMsg(r.ok ? `Added ${j.saved.length} paper(s) to 05_PYQ/papers/uploads. Hit “Read paper” below.` : j.error);
    router.refresh();
  }

  const groups = [['prelims', 'Prelims papers'], ['mains', 'Mains papers']];
  papers.forEach(p => { if (!['prelims', 'mains'].includes(p.exam)) p.exam = 'prelims'; });
  return (
    <Page>
      <PageHead icon={<Icon name="notes" size={30} />} title="PYQ papers" lead={<>PDFs in <code>05_PYQ</code> show up here, read on your PC.</>}
        actions={<Link className="btn primary" href="/pyq/questions">Browse {total} questions →</Link>} />
      <div className={`dropzone ${drag ? 'over' : ''}`} onClick={() => input.current?.click()}
        onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}>
        <b>⬇️ Drop question paper PDFs here</b><small>or click to choose. They are copied into 05_PYQ/papers/uploads.</small>
        <input ref={input} type="file" accept="application/pdf" multiple hidden onChange={e => upload(e.target.files)} />
      </div>
      {msg && <p className="ok">{msg}</p>}
      {!papers.length && <p className="warn">No PDFs found in 05_PYQ yet.</p>}
      {groups.map(([g, title]) => {
        const list = papers.filter(p => p.exam === g);
        if (!list.length) return null;
        return (
          <section key={g}>
            <h2 className="sectionhead">{title} <span className="sr-only">. </span><span className="muted small">{list.length} paper{list.length === 1 ? '' : 's'} · {list.reduce((a, p) => a + (p.questions || 0), 0)} questions</span></h2>
            {[...new Set(list.map(p => p.year))].map(y => (
              <div key={y} className="yearrow">
                <span className="yearlabel">{y || '—'}</span>
                <ul className="papers">{list.filter(p => p.year === y).map(p => <Row key={p.rel} p={p} onDone={() => router.refresh()} />)}</ul>
              </div>
            ))}
          </section>
        );
      })}
    </Page>
  );
}
