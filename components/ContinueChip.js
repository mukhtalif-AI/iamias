'use client';
// Remembers the last chapter or lesson you opened and offers to take you back.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './Icon';

const KEY = 'upsc.last';
export function TrackVisit({ title, href, kind }) {
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ title, href, kind, at: Date.now() })); } catch {} }, [title, href, kind]);
  return null;
}
export default function ContinueChip() {
  const [last, setLast] = useState(null);
  const path = usePathname();
  useEffect(() => { try { setLast(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch {} }, [path]);
  if (!last || !last.href || path === last.href.split('?')[0]) return null;
  return <Link className="contchip" href={last.href} title={`Continue: ${last.title}`}><Icon name="play" /> <span>{last.title}</span></Link>;
}
