'use client';
// Phone header: one button for how the site looks. Theme, text size and a link to all Settings,
// so none of them is buried in the footer (user: "why setting us buried so deep").
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Icon } from './Icon';
import { applyTheme } from './ThemeToggle';
import { SIZES, applyTextSize } from './TextSize';

const THEMES = [['light', 'Light'], ['dark', 'Dark'], ['night', 'Night']];

export default function DisplayMenu() {
  const [open, setOpen] = useState(false);
  const [t, setT] = useState('light');
  const [z, setZ] = useState(1);
  const box = useRef(null);
  const read = () => {
    const d = document.documentElement;
    setT(d.dataset.night ? 'night' : d.dataset.theme === 'dark' ? 'dark' : 'light');
    try { setZ(+localStorage.getItem('upsc.textsize') || 1); } catch {}
  };
  useEffect(() => { read(); window.addEventListener('upsc-theme-change', read); return () => window.removeEventListener('upsc-theme-change', read); }, []);
  useEffect(() => {
    if (!open) return;
    const down = e => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const key = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', down, true); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('keydown', key); };
  }, [open]);
  const sizes = [...SIZES].sort((a, b) => a.v - b.v);
  return (
    <div className="dispmenu" ref={box}>
      <button className="iconbtn dispbtn" aria-expanded={open} aria-controls="disp-panel" aria-label="Display and settings" title="Display and settings" onClick={() => { read(); setOpen(o => !o); }}>
        <Icon name="settings" size={18} />
      </button>
      {open && (
        <div className="disp-panel" id="disp-panel" role="dialog" aria-label="Display and settings">
          <p className="disp-h">Theme</p>
          <div className="disp-seg" role="group" aria-label="Theme">
            {THEMES.map(([id, name]) => <button key={id} className={t === id ? 'on' : ''} aria-pressed={t === id} onClick={() => { applyTheme(id); setT(id); }}>{name}</button>)}
          </div>
          <p className="disp-h">Text size</p>
          <div className="disp-seg" role="group" aria-label="Text size">
            {sizes.map(s => <button key={s.v} className={z === s.v ? 'on' : ''} aria-pressed={z === s.v} style={{ fontSize: `${Math.round(14 * s.v)}px` }} onClick={() => { applyTextSize(s.v); setZ(s.v); }} aria-label={s.label}>A</button>)}
          </div>
          <Link className="disp-all" href="/settings" onClick={() => setOpen(false)}>All settings: target year, backup, your data <Icon name="arrow" size={16} /></Link>
        </div>
      )}
    </div>
  );
}
