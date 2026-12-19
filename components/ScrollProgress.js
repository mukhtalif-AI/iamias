'use client';
import { useEffect, useState } from 'react';
// Thin reading-progress bar under the header, plus the active section in the sidebar.
export default function ScrollProgress() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const on = () => {
      const h = document.documentElement;
      setPct(Math.min(1, h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)));
      let active = null;
      document.querySelectorAll('section.sec[id]').forEach(s => { if (s.getBoundingClientRect().top < 160) active = s.id; });
      document.querySelectorAll('.sidetoc a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + active));
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return <div className="readbar"><i style={{ transform: `scaleX(${pct})` }} /></div>;
}
