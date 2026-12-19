'use client';
// A quiet "noted" chip whenever a wrong answer is saved to My weak spots.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from './Icon';

export default function WeakToast() {
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    let t;
    const on = e => {
      const d = e.detail || {};
      setMsg(d.n > 1 ? `${d.n} misses noted for revision` : d.again ? 'Missed again: it will come back sooner' : 'Noted for revision');
      clearTimeout(t); t = setTimeout(() => setMsg(null), 2600);
    };
    window.addEventListener('upsc-weak-noted', on);
    return () => { window.removeEventListener('upsc-weak-noted', on); clearTimeout(t); };
  }, []);
  if (!msg || (typeof location !== 'undefined' && location.pathname === '/weak')) return null;
  return <Link href="/weak" className="weaktoast" role="status"><Icon name="weak" /> {msg} · <u>My weak spots</u></Link>;
}
