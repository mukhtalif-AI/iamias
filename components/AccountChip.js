'use client';
// PUBLIC site only: the header's sign-in / account chip.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { currentUser, onUser, cloudConfigured } from '../lib/cloud';

export default function AccountChip() {
  const [u, setU] = useState(undefined);
  const path = usePathname();
  useEffect(() => { setU(currentUser()); return onUser(setU); }, []);
  if (!cloudConfigured || u === undefined) return null;
  if (!u && path === '/account') return null; // already on the sign-in page
  if (!u) return <Link className="contchip acctchip" href="/account" title="Free account: keeps your progress safe and on all your devices">Sign in</Link>;
  const name = (u.email || 'Account').split('@')[0];
  return <Link className="contchip acctchip on" href="/account" title={`Signed in as ${u.email}`} aria-label="Your account">✓ <span>{name}</span></Link>;
}
