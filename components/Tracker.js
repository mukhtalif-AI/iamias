'use client';
// Mounted once from components/PublicBoot.js (public site only). Counts page views as the path changes.
import { useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { usePathname } from 'next/navigation';
import { startTracking, pageView, trackingAllowed } from '../lib/track';

// Honor the same device privacy settings for both analytics systems, including after opt-out.
function beforeSend(event) {
  if (!trackingAllowed()) return null;
  try {
    const url = new URL(event.url, location.origin);
    if (url.pathname.startsWith('/owner')) return null;
    url.search = '';
    url.hash = '';
    return { ...event, url: url.toString() };
  } catch { return null; }
}

export default function Tracker() {
  const path = usePathname();
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const update = () => setAllowed(trackingAllowed());
    update();
    window.addEventListener('iam:tracking-change', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('iam:tracking-change', update);
      window.removeEventListener('storage', update);
    };
  }, []);
  useEffect(() => { startTracking(); }, []);
  useEffect(() => { if (path && !path.startsWith('/owner')) pageView(path); }, [path]);
  return allowed && path && !path.startsWith('/owner') ? <Analytics beforeSend={beforeSend} /> : null;
}
