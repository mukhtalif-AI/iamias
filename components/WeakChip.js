'use client';
import Link from 'next/link';
import { useWeak, dueItems, openItems } from '../lib/weak';
import { Icon } from './Icon';

export default function WeakChip() {
  const all = useWeak();
  const open = all ? openItems(all).length : 0, due = all ? dueItems(all).length : 0;
  return <Link className={`btn ${due ? 'primary' : ''}`} href={due ? '/weak?go=1' : '/weak'}><Icon name="weak" /> My weak spots{open ? ` · ${due ? `${due} due` : open}` : ''}</Link>;
}
