'use client';
// Mounted once from components/PublicBoot.js (public site only). Counts page views as the path changes.
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { startTracking, pageView } from '../lib/track';

export default function Tracker() {
  const path = usePathname();
  useEffect(() => { startTracking(); }, []);
  useEffect(() => { if (path && !path.startsWith('/owner')) pageView(path); }, [path]);
  return null;
}
