'use client';
// Privacy line about the 30-day grace on account deletion: shown only once the server has it
// (supabase/soft-delete.sql), so the policy never promises what the database does not do yet.
import { useEffect, useState } from 'react';
import { softDeleteAvailable } from '../lib/cloud';

export default function SoftDeleteNote() {
  const [on, setOn] = useState(false);
  useEffect(() => { softDeleteAvailable().then(setOn).catch(() => {}); }, []);
  return on ? <> A deleted account is hidden at once and erased for good after 30 days; signing in before then restores it.</> : null;
}
