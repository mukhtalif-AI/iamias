'use client';
// PUBLIC site only (mounted from app/layout.js when IS_PUBLIC). Installs the in-browser API store
// before anything calls fetch, wakes sign-in, and merges this browser's progress into the account
// whenever someone signs in.
import '../lib/publicApi';
import { useEffect } from 'react';
import { startAuth, onUser, myDeletion } from '../lib/cloud';
import { rejoin } from '../lib/sync';
import Tracker from './Tracker';

export default function PublicBoot() {
  useEffect(() => {
    // an account set to be deleted is not synced: /account offers Restore (which rejoins) or Keep it deleted
    const off = onUser(async (u, event) => { if (u && event === 'SIGNED_IN' && !(await myDeletion())) rejoin(); });
    startAuth().then(u => { if (u) myDeletion(); }).catch(() => {});
    return off;
  }, []);
  return <Tracker />;
}
