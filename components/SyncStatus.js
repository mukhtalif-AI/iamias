'use client';
// Starts progress sync and shows its state in the footer.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { installSync, onStatus } from '../lib/sync';
import { IS_PUBLIC } from '../lib/siteMode';
import { cloudConfigured } from '../lib/cloud';

const PUBLIC_TEXT = {
  synced: '● Progress saved to your account',
  offline: '○ Offline: saving on this device, will sync when you are back online',
  'signed-out': '○ Progress is saved on this device only',
  starting: '○ Syncing…',
};

export default function SyncStatus() {
  const [s, setS] = useState('starting');
  useEffect(() => { installSync(); return onStatus(setS); }, []);
  if (IS_PUBLIC) {
    return (
      <span className={`syncstat ${s}`}>
        {PUBLIC_TEXT[s] || PUBLIC_TEXT.starting}
        {s === 'signed-out' && cloudConfigured && <>. <Link href="/account">Sign in to keep it safe</Link></>}
      </span>
    );
  }
  const text = s === 'synced' ? '● Progress synced across your devices' : s === 'offline' ? '○ Can’t reach the home server: saving on this device, will sync later' : '○ Syncing…';
  return <span className={`syncstat ${s}`} title="Progress is shared through the website on your PC (UPSC_Calude\_data\progress.json)">{text}</span>;
}
