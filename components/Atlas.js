'use client';
// Atlas: every place, species and landform the notes mention, on one map,
// with filters by kind and subject, a picture gallery and the chapters that mention each.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import PlaceMap, { KIND_COLOR } from './PlaceMap';
import PlaceLayer, { usePlaces, WikiPhoto, placeEmoji } from './PlaceLayer';
import { subjectStyle } from '../lib/subjectStyle';
import { SubjectIcon, Icon } from './Icon';

const PHOTO = new Set(['species', 'heritage', 'idea', 'thing', 'park', 'peak', 'lake', 'wetland', 'island', 'pass', 'dam', 'site', 'desert', 'plateau', 'range', 'port']);

function Inner({ atlas }) {
  const { open } = usePlaces();
  const [kind, setKind] = useState('all');
  const [subj, setSubj] = useState('all');
  const [q, setQ] = useState('');
  const [view, setView] = useState('map');

  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id && atlas.places.some(p => p.id === id)) open(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const kindsPresent = useMemo(() => {
    const c = {};
    for (const p of atlas.places) c[p.kind] = (c[p.kind] || 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [atlas]);
  const subjPresent = useMemo(() => atlas.subjects.filter(s => atlas.places.some(p => p.topics.some(t => t.subject === s.slug))), [atlas]);

  const list = atlas.places.filter(p =>
    (kind === 'all' || p.kind === kind) &&
    (subj === 'all' || p.topics.some(t => t.subject === subj)) &&
    (!q || p.name.toLowerCase().includes(q.toLowerCase())));
  const onMap = list.filter(p => Number.isFinite(p.lat));
  const photos = list.filter(p => PHOTO.has(p.kind));

  if (!atlas.places.length) return <p className="warn">No places found in your written notes yet. As notes get written, rivers, parks, species and sites show up here automatically.</p>;

  return (
    <div className="atlas">
      <div className="atlasbar">
        <input className="inp" placeholder="Find a place, river, species…" value={q} onChange={e => setQ(e.target.value)} />
        <div className="seg">
          <button className={view === 'map' ? 'on' : ''} onClick={() => setView('map')}><Icon name="map" /> Map</button>
          <button className={view === 'gallery' ? 'on' : ''} onClick={() => setView('gallery')}><Icon name="camera" /> Pictures</button>
          <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}><Icon name="syllabus" /> List</button>
        </div>
      </div>
      <div className="chips atlaschips">
        <button className={`fchip ${kind === 'all' ? 'on' : ''}`} onClick={() => setKind('all')}>Everything <small>{atlas.places.length}</small></button>
        {kindsPresent.map(([k, n]) => (
          <button key={k} className={`fchip ${kind === k ? 'on' : ''}`} onClick={() => setKind(kind === k ? 'all' : k)} style={{ '--kc': KIND_COLOR[k] }}>{placeEmoji(k)} {atlas.kinds[k] || k} <small>{n}</small></button>
        ))}
      </div>
      {subjPresent.length > 1 && (
        <div className="chips atlaschips">
          <button className={`fchip ${subj === 'all' ? 'on' : ''}`} onClick={() => setSubj('all')}>All subjects</button>
          {subjPresent.map(s => { const st = subjectStyle(s.slug); return <button key={s.slug} className={`fchip ${subj === s.slug ? 'on' : ''}`} onClick={() => setSubj(subj === s.slug ? 'all' : s.slug)}><SubjectIcon slug={st.slug} size={18} className="inl" />{s.name}</button>; })}
        </div>
      )}
      <p className="small muted">{list.length} shown{view === 'map' ? `, ${onMap.length} on the map` : ''}. Tap any one for a photo, a short explanation and the chapters that mention it.</p>

      {view === 'map' && (onMap.length ? <div className="atlasmap"><PlaceMap places={onMap} onPick={open} height={560} /></div> : <p className="muted">Nothing with a location in this filter. Try Pictures or List.</p>)}
      {view === 'gallery' && (
        <div className="atlasgallery">
          {photos.map(p => (
            <button key={p.id} className="ag-item" onClick={() => open(p.id)}>
              <WikiPhoto title={p.wiki} w={320} alt={p.name} />
              <span><b>{placeEmoji(p.kind)} {p.name}</b><small>{p.kindLabel} · {p.topics.length} chapter{p.topics.length > 1 ? 's' : ''}</small></span>
            </button>
          ))}
          {!photos.length && <p className="muted">No pictures for this filter.</p>}
        </div>
      )}
      {(view === 'list' || view === 'map') && (
        <ul className="atlaslist">
          {list.slice(0, view === 'map' ? 60 : 1000).map(p => (
            <li key={p.id} id={p.id}>
              <button className="al-name" onClick={() => open(p.id)} style={{ '--kc': KIND_COLOR[p.kind] }}><span className="al-dot" />{placeEmoji(p.kind)} <b>{p.name}</b> <small className="muted">{p.kindLabel}</small></button>
              <AlTopics topics={p.topics} />
            </li>
          ))}
          {view === 'map' && list.length > 60 && <li className="muted small">…and {list.length - 60} more. Switch to List to see all.</li>}
        </ul>
      )}
    </div>
  );
}

export default function Atlas({ atlas }) {
  const map = useMemo(() => Object.fromEntries(atlas.places.map(p => [p.id, p])), [atlas]);
  return <PlaceLayer places={map}><Inner atlas={atlas} /></PlaceLayer>;
}

// A place named in 100 chapters (Delhi) showed 100 chips; show the first few and the rest on tap.
function AlTopics({ topics }) {
  const [all, setAll] = useState(false);
  const shown = all ? topics : topics.slice(0, 5);
  return (
    <span className="al-topics">
      {shown.map(t => <Link key={t.key} href={t.href} className="al-topic" style={{ '--sc': subjectStyle(t.subject).color }}>{t.title}</Link>)}
      {topics.length > 5 && <button type="button" className="al-more linkbtn small" onClick={() => setAll(a => !a)}>{all ? 'Show fewer' : `+${topics.length - 5} more chapters`}</button>}
    </span>
  );
}
