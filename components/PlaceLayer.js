'use client';
// Makes every place chip in the note tappable. Tapping opens a card with a
// photo, a short description and a map, right next to the reading.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import PlaceMap, { KIND_COLOR } from './PlaceMap';

const Ctx = createContext({ places: {}, open: () => {} });
export const usePlaces = () => useContext(Ctx);

export const placeEmoji = k => <span className="kdot" aria-hidden style={{ background: KIND_COLOR[k] || 'var(--accent)' }} />;

// Wikipedia photo, cached on this PC by the site after the first load.
export function WikiPhoto({ title, w = 480, alt, className = '' }) {
  const [state, setState] = useState('loading');
  // a photo that never arrives (slow or blocked network) is hidden after 8 s instead of staying an empty tile
  useEffect(() => { if (state !== 'loading') return; const t = setTimeout(() => setState(s => (s === 'loading' ? 'none' : s)), 8000); return () => clearTimeout(t); }, [state]);
  if (state === 'none') return <div className={`wphoto none ${className}`}><span>No picture yet</span></div>;
  return (
    <div className={`wphoto ${state} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/wiki/img?title=${encodeURIComponent(title)}&w=${w}`} alt={alt || title} loading="lazy"
        onLoad={() => setState('ok')} onError={() => setState('none')} />
    </div>
  );
}

function useSummary(title) {
  const [s, setS] = useState(null);
  useEffect(() => {
    if (!title) return;
    let dead = false;
    setS(null);
    fetch(`/api/wiki?title=${encodeURIComponent(title)}`).then(r => r.json()).then(j => { if (!dead) setS(j); }).catch(() => { if (!dead) setS({ offline: true }); });
    return () => { dead = true; };
  }, [title]);
  return s;
}

function PlaceCard({ p, onClose, places, onPick }) {
  const s = useSummary(p.wiki);
  const ref = useRef(null);
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    ref.current?.focus();
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const hasMap = Number.isFinite(p.lat);
  // Show nearby places from the same chapter on the card map for context.
  const others = hasMap ? Object.values(places).filter(x => x.id !== p.id && Number.isFinite(x.lat)).slice(0, 25) : [];
  const extract = s?.extract ? s.extract.split(/(?<=\.)\s+/).slice(0, 3).join(' ') : '';
  return (
    <div className="placecard-wrap" onClick={onClose}>
      <aside className="placecard" role="dialog" aria-label={p.name} tabIndex={-1} ref={ref} onClick={e => e.stopPropagation()}>
        <button className="pc-close" onClick={onClose} aria-label="Close">✕</button>
        {p.kind !== 'river' && p.kind !== 'current' && p.kind !== 'sea' && <WikiPhoto title={p.wiki} w={640} alt={p.name} className="pc-photo" />}
        <div className="pc-body">
          <p className="pc-kind" style={{ color: KIND_COLOR[p.kind] }}>{placeEmoji(p.kind)} {p.kindLabel}</p>
          <h3>{p.name}</h3>
          {s?.description && <p className="pc-desc">{s.description}</p>}
          {s == null && <p className="muted small">Loading…</p>}
          {extract && <p className="pc-extract">{extract}</p>}
          {s?.offline && <p className="muted small">Couldn’t reach Wikipedia. Connect to the internet once and it will be saved for next time.</p>}
          {hasMap && <PlaceMap places={[p, ...others]} focus={p.id} height={220} onPick={id => id !== p.id && onPick(id)} />}
          {p.line && <p className="small muted">The line shows the rough course{p.kind === 'river' ? ', from source to mouth (dot)' : ''}.</p>}
          <p className="pc-links">
            {s?.page && <a href={s.page} target="_blank" rel="noreferrer">Read more on Wikipedia ↗</a>}
            <a href={`/atlas#${p.id}`}>See in Atlas</a>
          </p>
        </div>
      </aside>
    </div>
  );
}

export default function PlaceLayer({ places = {}, children }) {
  const [openId, setOpenId] = useState(null);
  const box = useRef(null);
  const open = useCallback(id => setOpenId(id), []);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const act = e => {
      const chip = e.target.closest?.('.place[data-place]');
      if (!chip || !el.contains(chip)) return;
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      // In recall mode a hidden blank must be revealed first.
      if (chip.closest('.blanked:not(.shown)')) return;
      e.preventDefault();
      setOpenId(chip.dataset.place);
    };
    el.addEventListener('click', act);
    el.addEventListener('keydown', act);
    return () => { el.removeEventListener('click', act); el.removeEventListener('keydown', act); };
  }, []);
  const p = openId && places[openId];
  return (
    <Ctx.Provider value={{ places, open }}>
      <div ref={box}>{children}</div>
      {p && <PlaceCard key={p.id} p={p} places={places} onClose={() => setOpenId(null)} onPick={setOpenId} />}
    </Ctx.Provider>
  );
}

// "Places & pictures in this part": shown right under a section that mentions them.
const PHOTO_KINDS = new Set(['species', 'heritage', 'idea', 'thing', 'park', 'peak', 'lake', 'wetland', 'island', 'pass', 'dam', 'site', 'region', 'desert', 'plateau', 'range', 'port', 'strait']);
export function SectionPlaces({ ids }) {
  const { places, open } = usePlaces();
  const list = (ids || []).map(id => places[id]).filter(Boolean);
  const onMap = list.filter(p => Number.isFinite(p.lat));
  const photos = list.filter(p => PHOTO_KINDS.has(p.kind)).slice(0, 8);
  const [show, setShow] = useState(onMap.length >= 2 || photos.length >= 2);
  if (!list.length || (onMap.length < 2 && photos.length < 1)) return null;
  return (
    <div className="secplaces">
      <button className="sp-head" onClick={() => setShow(s => !s)} aria-expanded={show}>
        <span><Icon name={onMap.length >= 2 ? 'map' : 'camera'} /> {onMap.length >= 2 ? (photos.length ? 'Map and pictures' : 'Map') : 'Pictures'}</span>
        <small>{list.length} mentioned · {show ? 'hide' : 'show'}</small>
      </button>
      {show && (
        <>
          {onMap.length >= 2 && <PlaceMap places={onMap} onPick={open} height={260} />}
          {photos.length > 0 && (
            <div className="sp-photos">
              {photos.map(p => (
                <button key={p.id} className="sp-photo" onClick={() => open(p.id)}>
                  <WikiPhoto title={p.wiki} w={320} alt={p.name} />
                  <span>{placeEmoji(p.kind)} {p.name}</span>
                </button>
              ))}
            </div>
          )}
          <div className="sp-chips">
            {list.map(p => <button key={p.id} className="chip" onClick={() => open(p.id)} style={{ '--kc': KIND_COLOR[p.kind] || 'var(--accent)' }}>{placeEmoji(p.kind)} {p.name}</button>)}
          </div>
        </>
      )}
    </div>
  );
}
