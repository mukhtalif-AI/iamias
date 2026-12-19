'use client';
// Bottom tab bar for phones (hidden on wider screens by CSS).
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { useWeak, dueItems } from '../lib/weak';
import { Icon } from './Icon';

const PROGRESS = ['/progress', '/weak', '/doubts', '/notes', '/syllabus', '/placement', '/settings'];
const TABS = [
  ['/', 'home', 'Today', p => p === '/'],
  ['/subjects', 'library', 'Subjects', p => /^\/(subjects|subject|topic|learn|era|structure)(\/|$)/.test(p)],
  ['/practice', 'practice', 'Practice', p => p.startsWith('/practice') || p.startsWith('/pyq')],
  ['/progress', 'chart', 'Progress', p => PROGRESS.some(h => p === h || p.startsWith(h + '/'))],
]

export default function MobileTabs() {
  const path = usePathname() || '/';
  // Contents and Note float above the bar only on chapter pages (topic, lesson), never over Home or lists
  useEffect(() => { const ch = /^\/(topic|learn)\/[^/]+\/[^/]+/.test(path); document.documentElement.dataset.chapter = ch ? '1' : '0'; document.documentElement.dataset.hub = /^\/(progress|explore|subjects|practice)?$/.test(path) ? '1' : '0'; }, [path]);
  const weak = useWeak();
  const due = weak ? dueItems(weak).length : 0;
  // phones: floating buttons (Contents, Practise) step aside while you scroll down through the text
  // and come back when you scroll up or stop near the top (html[data-scroll="down"])
  useEffect(() => {
    let last = window.scrollY, raf = 0;
    const on = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; const y = window.scrollY, d = y - last;
      if (Math.abs(d) > 6) { document.documentElement.dataset.scroll = d > 0 && y > 200 ? 'down' : 'up'; last = y; }
      // "Practise this chapter" shows on phones only near the end of the page, not over the text
      document.documentElement.dataset.past = y > 350 ? '1' : '0';
      document.documentElement.dataset.end = y + window.innerHeight > document.documentElement.scrollHeight - 900 ? '1' : '0'; }); };
    window.addEventListener('scroll', on, { passive: true });
    on();
    return () => { window.removeEventListener('scroll', on); delete document.documentElement.dataset.scroll; delete document.documentElement.dataset.end; };
  }, []);
  return (
    <nav className="mtabs" aria-label="Main">
      {TABS.map(([href, ic, name, on]) => (
        <Link key={href} href={href} className={on(path) ? 'on' : ''}>
          <span className="mt-ic"><Icon name={ic} size={22} />{href === '/progress' && due > 0 && <i>{due > 9 ? '9+' : due}</i>}</span><span>{name}</span>
        </Link>
      ))}
      {/* page tools float above the bar, so the bar itself is the same four tabs on every page */}
      <button className="mt-fab" onClick={() => window.dispatchEvent(new Event('upsc-open-notes'))} aria-label="My notes for this page"><Icon name="notes" size={20} /></button>
    </nav>
  );
}
