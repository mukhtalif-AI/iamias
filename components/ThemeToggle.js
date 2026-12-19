'use client';
// Light → Dark → Night reading (warm, dim, low glare for the phone at night) → Light.
// Night keeps every dark-theme rule (data-theme="dark") and adds data-night on top.
import { useEffect, useState } from 'react';
import { Icon } from './Icon';

const ORDER = ['light', 'dark', 'night'];
const ICON = { light: 'sun', dark: 'theme', night: 'theme' };
const NAME = { light: 'Light', dark: 'Dark', night: 'Night reading' };

export function applyTheme(t) {
  if (t === 'black') t = 'night';
  const el = document.documentElement;
  el.dataset.theme = t === 'light' ? 'light' : 'dark';
  if (t === 'night') el.dataset.night = 'on'; else delete el.dataset.night;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', t === 'night' ? '#121110' : t === 'dark' ? '#121a1e' : '#f7f9fa');
  try { localStorage.setItem('upsc.theme', t); } catch {}
  window.dispatchEvent(new Event('upsc-theme-change'));
}

export default function ThemeToggle() {
  const [t, setT] = useState('light');
  useEffect(() => {
    try { window.__upscTheme?.(); } catch {}
    const read = () => setT(document.documentElement.dataset.night ? 'night' : document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    read();
    window.addEventListener('upsc-theme-change', read);
    return () => window.removeEventListener('upsc-theme-change', read);
  }, []);
  const next = ORDER[(ORDER.indexOf(t) + 1) % ORDER.length];
  return <button className="iconbtn" onClick={() => applyTheme(next)} title={`Theme: ${NAME[t]}. Tap for ${NAME[next]}`} aria-label={`Theme: ${NAME[t]}`}><Icon name={ICON[t]} size={18} /></button>;
}
