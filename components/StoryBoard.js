'use client';
import { placeLabels, pointCandidates } from '../lib/labelPlace';
import SvgLabel from './SvgLabel';
import { SceneDoubts, useDoubts, DoubtNudge } from './Doubts';
import { usePathname } from 'next/navigation';
// The story view for "## The story" chapters, built like a teacher's board:
//  - the text stays short (scenes of short beats),
//  - next to it a board draws the scene's cause → effect arrows step by step as
//    you read, keeps earlier scenes' arrows above it (the chart builds up),
//  - a small map lights up the place the paragraph on screen is talking about,
//  - "Step by step" reveals one beat at a time instead of a wall of text.
// Wide screens: the board sits in the right column. Narrow: under each scene.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePlaces } from './PlaceLayer';
import SceneVisual, { IdeaRoute } from './SceneVisual';
import { textHits } from '../lib/visMatch';
import { findYears } from '../lib/years';
import { Icon } from './Icon';

// The little map: India by default; when the scene's places lie elsewhere, a window that
// contains them (equirectangular, x squeezed by the cosine of the middle latitude).
// Only real places with coordinates are pinned; ideas, species and things never are.
const INDIA = { w0: 66, w1: 98, s: 6, n: 37.5 };
const W = 300;
const hasXY = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
const inBox = (p, B) => hasXY(p) && p.lng >= B.w0 && p.lng <= B.w1 && p.lat >= B.s && p.lat <= B.n;
function boxFor(pts) {
  if (!pts.length || pts.every(p => inBox(p, INDIA))) return INDIA;
  let w0 = Math.min(...pts.map(p => p.lng)), w1 = Math.max(...pts.map(p => p.lng));
  let s = Math.min(...pts.map(p => p.lat)), n = Math.max(...pts.map(p => p.lat));
  const padX = Math.max(8, (w1 - w0) * 0.15), padY = Math.max(6, (n - s) * 0.15);
  w0 -= padX; w1 += padX; s -= padY; n += padY;
  if (w1 - w0 < 34) { const c = (w0 + w1) / 2; w0 = c - 17; w1 = c + 17; }
  if (n - s < 24) { const c = (s + n) / 2; s = c - 12; n = c + 12; }
  return { w0: Math.max(-180, w0), w1: Math.min(180, w1), s: Math.max(-60, s), n: Math.min(78, n) };
}
const geom = B => {
  const k = Math.cos(((B.s + B.n) / 2) * Math.PI / 180);
  const H = Math.max(120, Math.min(340, Math.round(W * (B.n - B.s) / ((B.w1 - B.w0) * k))));
  return { H, px: (lng, lat) => [((lng - B.w0) / (B.w1 - B.w0)) * W, ((B.n - lat) / (B.n - B.s)) * H] };
};

let topoP = null;
const landCache = new Map();
function loadLand(B) {
  const key = [B.w0, B.w1, B.s, B.n].map(v => v.toFixed(1)).join(',');
  if (!landCache.has(key)) {
    if (!topoP) topoP = Promise.all([fetch('/vendor/world/countries-50m.json').then(r => (r.ok ? r.json() : null)), import('topojson-client')]);
    landCache.set(key, topoP.then(([topo, tj]) => {
      if (!topo) return '';
      const { px } = geom(B);
      const fc = tj.feature(topo, topo.objects.countries);
      let d = '';
      const ring = r => { let s = ''; r.forEach(([lng, lat], i) => { const [x, y] = px(lng, lat); s += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }); return s + 'Z'; };
      for (const f of fc.features) {
        const g = f.geometry; if (!g) continue;
        const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
        for (const poly of polys) {
          const near = poly[0].some(([lng, lat]) => lng > B.w0 - 8 && lng < B.w1 + 8 && lat > B.s - 8 && lat < B.n + 8);
          if (near) d += ring(poly[0]);
        }
      }
      return d;
    }).catch(() => ''));
  }
  return landCache.get(key);
}

function BoardMap({ all, sceneIds, current }) {
  const [land, setLand] = useState('');
  const scenePts = sceneIds.map(id => all.find(p => p.id === id)).filter(hasXY);
  const B = boxFor(scenePts);
  const bkey = [B.w0, B.w1, B.s, B.n].join(',');
  useEffect(() => { let on = true; setLand(''); loadLand(B).then(d => on && setLand(d)); return () => { on = false; }; }, [bkey]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!scenePts.length) return null;
  const { H, px } = geom(B);
  const inScene = new Set(scenePts.map(p => p.id));
  const others = all.filter(p => !inScene.has(p.id) && inBox(p, B));
  const cur = scenePts.find(p => p.id === current);
  // Every place in the scene gets a name if it fits cleanly; the one being read always does.
  const pts = scenePts.map(p => { const [x, y] = px(p.lng, p.lat); return { p, x, y, on: cur ? p.id === cur.id : false }; }).sort((a, b) => b.on - a.on);
  const labels = placeLabels(pts.map(({ p, x, y, on }) => { const size = on ? 14.5 : 13.2; return { id: p.id, text: p.name, size, must: on, cands: pointCandidates(x, y, on ? 5 : 3.6, size) }; }),
    { boxes: pts.filter(q => !q.on).map(({ x, y }) => ({ x0: x - 4, y0: y - 4, x1: x + 4, y1: y + 4 })), bounds: { x0: 0, y0: 0, x1: W, y1: H } });
  return (
    <div className="bmap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={B === INDIA ? 'Map of India with the places in this part of the story' : 'Map of the places in this part of the story'}>
        <path d={land} className="bm-land" />
        {others.map(p => { const [x, y] = px(p.lng, p.lat); return <circle key={p.id} cx={x} cy={y} r="2.2" className="bm-dot old" />; })}
        {scenePts.map(p => {
          const [x, y] = px(p.lng, p.lat); const on = cur ? p.id === cur.id : false;
          return (
            <g key={p.id} className={on ? 'bm-on' : ''}>
              {on && <circle cx={x} cy={y} r="11" className="bm-pulse" />}
              <circle cx={x} cy={y} r={on ? 5 : 3.6} className="bm-dot" />
              <title>{p.name}</title>
            </g>
          );
        })}
        {scenePts.map(p => <SvgLabel key={'l' + p.id} p={labels[p.id]} text={p.name} className={`bm-lab ${cur && p.id === cur.id ? 'on' : ''}`} />)}
      </svg>
    </div>
  );
}

function BoardChain({ scenes, active, shown }) {
  const sc = scenes[active];
  const past = scenes.slice(0, active).filter(s => s.board.length);
  const hidden = Math.max(0, past.length - 2);
  return (
    <div className="bchain">
      {hidden > 0 && <p className="bc-more">+ {hidden} earlier scene{hidden === 1 ? '' : 's'}</p>}
      {past.slice(hidden).map(s => (
        <a key={s.id} href={`#${s.id}`} className="bc-past"><b>{String(s.n).padStart(2, '0')}</b><span>{s.board.join(' → ')}</span></a>
      ))}
      {sc && sc.board.length > 0 && (
        <ol className="bc-now" key={sc.id}>
          {sc.board.map((b, i) => <li key={i} className={i < shown ? 'on' : ''}>{b}</li>)}
        </ol>
      )}
    </div>
  );
}

const NONE = new Set();
function Board({ scenes, active, shown, place, all, inline, vis, hot }) {
  const sc = scenes[active];
  if (!sc) return null;
  const h = hot || {};
  return (
    <div className={`board${inline ? ' inline' : ''}`}>
      {!inline && <p className="bd-kicker"><span>Board</span>Scene {sc.n} of {scenes.length}{sc.years ? ` · ${sc.years}` : ''}</p>}
      {!inline && <h4 className="bd-title">{sc.title}</h4>}
      <BoardChain scenes={inline ? [sc] : scenes} active={inline ? 0 : active} shown={shown} />
      <SceneVisual vis={vis} sc={sc} now={h.now || NONE} inline={inline} />
      {!inline && !vis && !sc.board.length && <IdeaRoute ideas={sc.ideas} seen={h.seen || NONE} now={h.nowIdeas || NONE} />}
      <BoardMap all={all} sceneIds={sc.places || []} current={place} />
    </div>
  );
}

// Phones and narrow screens: the scene's picture (board, map) waits behind one tap, so the story reads without interruptions.
function BoardFold({ children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`boardfold${open ? ' open' : ''}`}>
      <button type="button" className="boardfold-btn" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <Icon name="map" /> {open ? 'Hide the picture' : 'See it on the board'}
      </button>
      {open && children}
    </div>
  );
}

export default function StoryBoard({ scenes, vis = null }) {
  const { places } = usePlaces();
  const all = useMemo(() => Object.values(places || {}), [places]);
  const root = useRef(null);
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(1);
  const [place, setPlace] = useState(scenes[0]?.places?.[0] || null);
  const [slot, setSlot] = useState(null);
  const [step, setStep] = useState(false);
  const [revealed, setRevealed] = useState(1);
  const [total, setTotal] = useState(0);
  const [starts, setStarts] = useState([]); // index of each scene's first beat
  const doubts = useDoubts(usePathname());
  const [hot, setHot] = useState({}); // what the paragraph on screen names: {now, seen, nowIdeas}
  const hotKey = useRef('');

  // Wide screen: draw the board into the right-hand column.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 981px)');
    const pick = () => setSlot(mq.matches ? document.getElementById('boardslot') : null);
    pick(); mq.addEventListener('change', pick);
    return () => mq.removeEventListener('change', pick);
  }, []);

  // While the story is on screen the side column shows the board instead of the page list.
  useEffect(() => {
    const el = root.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => document.body.classList.toggle('boardon', e.isIntersecting), { rootMargin: '-30% 0px -30% 0px' });
    io.observe(el);
    return () => { io.disconnect(); document.body.classList.remove('boardon'); };
  }, []);

  // Reading position → active scene, how much of its board to draw, which place.
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = root.current; if (!el) return;
      const line = window.innerHeight * 0.5;
      const arts = [...el.querySelectorAll('.scene')];
      let a = 0;
      arts.forEach((s, i) => { if (s.offsetParent !== null && s.getBoundingClientRect().top < line) a = i; });
      const art = arts[a]; if (!art) return;
      const blocks = [...art.querySelectorAll('.scenebody > *')].filter(b => b.offsetParent !== null);
      const passed = blocks.filter(b => b.getBoundingClientRect().top < line).length;
      const n = scenes[a]?.board.length || 0;
      setActive(a);
      setShown(blocks.length ? Math.max(1, Math.ceil(n * Math.min(1, (passed + 1) / blocks.length))) : n);
      let p = null;
      for (const c of art.querySelectorAll('.place')) { if (c.offsetParent !== null && c.getBoundingClientRect().top < line + 40 && hasXY(places?.[c.dataset.place])) p = c.dataset.place; }
      setPlace(p || scenes[a]?.places?.[0] || null);
      // The paragraph at the reading line lights its parts of the picture and its key ideas.
      const above = blocks.filter(b => b.getBoundingClientRect().top < line);
      const para = (above[above.length - 1] || blocks[0])?.textContent || '';
      const readTxt = above.map(b => b.textContent).join(' ').toLowerCase();
      let now = [];
      if (vis?.kind === 'timeline') { const ys = findYears(para).map(x => x.year); now = vis.items.filter(e => ys.some(y => Math.abs(y - e.year) <= (e.approx ? 10 : 0))).map(e => e.id).slice(-1); }
      else if (vis) now = textHits(para, [...vis.items, ...(vis.gauges || [])]).slice(0, 3);
      const ideas = scenes[a]?.ideas || [];
      const pl = para.toLowerCase();
      const seen = ideas.filter(t => readTxt.includes(t.toLowerCase()));
      const nowIdeas = ideas.filter(t => pl.includes(t.toLowerCase()));
      const key = a + '|' + now.join(',') + '|' + seen.join(',') + '|' + nowIdeas.join(',');
      if (key !== hotKey.current) { hotKey.current = key; setHot({ now: new Set(now), seen: new Set(seen), nowIdeas: new Set(nowIdeas) }); }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); if (raf) cancelAnimationFrame(raf); };
  }, [scenes, step, revealed, vis, places]);

  // Beats fade in as they arrive (skipped when the reader prefers less motion).
  useEffect(() => {
    const el = root.current; if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const blocks = el.querySelectorAll('.scenebody > *');
    blocks.forEach(b => b.classList.add('beat'));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    blocks.forEach(b => io.observe(b));
    return () => io.disconnect();
  }, []);

  // Step-by-step: show beats one at a time.
  useEffect(() => {
    const el = root.current; if (!el) return;
    const blocks = [...el.querySelectorAll('.scenebody > *')];
    setTotal(blocks.length);
    blocks.forEach((b, i) => b.classList.toggle('stephide', step && i >= revealed));
    let k = 0; const st = [];
    el.querySelectorAll('.scene').forEach(s => { st.push(k); k += s.querySelectorAll('.scenebody > *').length; });
    setStarts(st);
    if (step && revealed > 1) {
      const last = blocks[revealed - 1];
      if (last) { last.classList.add('in'); last.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    }
  }, [step, revealed]);

  useEffect(() => {
    if (!step) return;
    const k = e => {
      if (e.target.closest('input, textarea, [contenteditable]')) return;
      if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); setRevealed(r => Math.min(total, r + 1)); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); setRevealed(r => Math.max(1, r - 1)); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [step, total]);

  const board = <Board scenes={scenes} active={active} shown={shown} place={place} all={all} vis={vis} hot={hot} />;

  return (
    <div ref={root} className={`storyroot${step ? ' stepping' : ''}`}>
      <div className="storytools">
        <nav className="scenestrip" aria-label="Scenes in this chapter">
          {scenes.map((sc, i) => (
            <a key={sc.id} href={`#${sc.id}`} className={i === active ? 'on' : ''}><b>{sc.n}</b><span>{sc.title}</span>{sc.years && <small>{sc.years}</small>}</a>
          ))}
        </nav>
        <button className={`steptoggle${step ? ' on' : ''}`} onClick={() => { setStep(s => !s); setRevealed(1); }}>
          {step ? 'Show the whole story' : <><Icon name="play" /> Step by step</>}
        </button>
      </div>
      <div className="storyline">
        {scenes.map((sc, i) => (
          <article key={sc.id} id={sc.id} className={`scene${i === active ? ' active' : ''}${step && starts[i] != null && starts[i] >= revealed ? ' stephide' : ''}`}>
            <header className="scenehead">
              <span className="scenenum">{String(sc.n).padStart(2, '0')}</span>
              <div>
                {sc.years && <span className="sceneyears">{sc.years}</span>}
                <h3>{sc.title}</h3>
              </div>
            </header>
            <div className="md scenebody" dangerouslySetInnerHTML={{ __html: sc.html }} />
            <SceneDoubts list={doubts} scene={sc.id} sceneTitle={sc.title} />
            {!slot && (sc.board.length > 0 || (vis && (vis.kind !== 'timeline' || sc.lit?.length || sc.here)) || sc.places?.some(id => hasXY(places?.[id]))) && (
              <BoardFold>
                <Board scenes={[sc]} active={0} shown={sc.board.length} place={i === active ? place : sc.places?.[0]} all={all} vis={vis} hot={i === active ? hot : null} inline />
              </BoardFold>
            )}
          </article>
        ))}
        <DoubtNudge list={doubts} />
      </div>
      {step && (
        <div className="stepbar">
          <button onClick={() => setRevealed(r => Math.max(1, r - 1))} disabled={revealed <= 1} aria-label="Back one step"><Icon name="back" /></button>
          <span>{revealed} / {total}</span>
          {revealed < total
            ? <button className="next" onClick={() => setRevealed(r => Math.min(total, r + 1))}>Next beat ▸</button>
            : <button className="next" onClick={() => setStep(false)}>Done: show all</button>}
        </div>
      )}
      {slot && createPortal(board, slot)}
    </div>
  );
}
