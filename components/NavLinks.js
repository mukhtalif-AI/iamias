'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { IS_PUBLIC, isPcOnlyPage } from '../lib/siteMode';
import { Icon } from './Icon';

// Header links: four places, the same on every page. Everything that used to sit under "More"
// now has a hub page: Progress (weak spots, doubts, notes, syllabus, level test, settings) and Explore.
const PROGRESS = ['/progress', '/weak', '/doubts', '/notes', '/syllabus', '/placement', '/settings'];
const EXPLORE = ['/explore', '/pyq', '/map', '/atlas', '/library', '/search', '/doc'];
const MAIN = [['/', 'Today', 'home'], ['/practice', 'Practice', 'practice'], ['/progress', 'Progress', 'chart'], ['/explore', 'Explore', 'compass']];

export default function NavLinks() {
  const p = usePathname() || '/';
  const under = list => list.some(h => p === h || p.startsWith(h + '/'));
  const on = h => (h === '/' ? p === '/' : h === '/progress' ? under(PROGRESS) : h === '/explore' ? under(EXPLORE) : p === h || p.startsWith(h + '/'));
  return (
    <nav className="topnav" aria-label="Main">
      {MAIN.map(([h, l, i]) => <Link key={h} href={h} aria-current={on(h) ? 'page' : undefined}><span className="ni" aria-hidden><Icon name={i} /></span><span className="nl">{l}</span></Link>)}
    </nav>
  );
}
