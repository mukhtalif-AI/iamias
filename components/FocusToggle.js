'use client';
// Focus mode: hides navigation, sidebars and footer so only the reading stays.
// Toggle with the button or the F key. Remembered in this browser.
import { useEffect, useState } from 'react';
import { Icon } from './Icon';

export default function FocusToggle() {
  const [on, setOn] = useState(false);
  const [hint, setHint] = useState(false);
  useEffect(() => { setOn(document.documentElement.dataset.focus === 'on'); }, []);
  const set = v => {
    document.documentElement.dataset.focus = v ? 'on' : 'off';
    try { localStorage.setItem('upsc.focus', v ? 'on' : 'off'); } catch {}
    setOn(v);
    if (v) { setHint(true); setTimeout(() => setHint(false), 2200); }
  };
  useEffect(() => {
    const k = e => {
      if (/input|textarea|select/i.test(document.activeElement?.tagName || '') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'f' || e.key === 'F') set(document.documentElement.dataset.focus !== 'on');
      if (e.key === 'Escape' && document.documentElement.dataset.focus === 'on' && !document.querySelector('.placecard')) set(false);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return <>
    <button className={`iconbtn focusbtn ${on ? 'on' : ''}`} onClick={() => set(!on)} title="Focus mode (F)" aria-pressed={on}><Icon name="focus" /> {on ? 'Focus on' : 'Focus'}</button>
    {hint && <div className="focushint">Focus mode on. Press F or Esc to leave.</div>}
  </>;
}
