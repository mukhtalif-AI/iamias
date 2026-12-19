'use client';
// Optional, skippable gender question (public site only). Stored in upsc.profile.v1 (synced with the
// account like other upsc.* records). The owner sees only totals. No age question (user, 2026-12-18).
//   <ProfileAsk />            the card; hides itself once answered or skipped
//   <ProfileAsk settings />   always shown, for the Settings page (change or clear the answer)
import { useEffect, useState } from 'react';
import { IS_PUBLIC } from '../lib/siteMode';
import { PROFILE, readProfile } from '../lib/track';
import { Panel } from './ui';

const GENDERS = [['woman', 'Woman'], ['man', 'Man'], ['other', 'Other'], ['skip', 'Prefer not to say']];

function save(p) {
  try { p ? localStorage.setItem(PROFILE, JSON.stringify({ ...p, at: new Date().toISOString().slice(0, 10) })) : localStorage.removeItem(PROFILE); } catch {}
}

export default function ProfileAsk({ settings = false }) {
  const [p, setP] = useState(undefined);
  useEffect(() => { setP(readProfile()); }, []);
  if (!IS_PUBLIC || p === undefined) return null;
  if (!settings && p && (p.skipped || p.gender)) return null;
  const pick = gender => { const n = { gender }; save(n); setP(n); };
  return (
    <Panel title={settings ? 'About you (optional)' : 'Help us know who studies here (optional)'}>
      <p className="muted">Only totals are used. Change it any time in Settings.</p>
      <p><b>Gender</b></p>
      <div className="row wrap">{GENDERS.map(([id, label]) => (
        <button key={id} type="button" className={p?.gender === id ? 'primary' : ''} aria-pressed={p?.gender === id} onClick={() => pick(id)}>{label}</button>
      ))}</div>
      <div className="row wrap">
        {!settings && <button type="button" className="linkish" onClick={() => { const n = { skipped: true }; save(n); setP(n); }}>Skip</button>}
        {settings && p && <button type="button" className="linkish" onClick={() => { save(null); setP(null); }}>Clear my answer</button>}
      </div>
    </Panel>
  );
}
