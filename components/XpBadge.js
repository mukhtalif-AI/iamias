'use client';
// Compact level / streak / today's XP in the header.
import Link from 'next/link';
import { Icon } from './Icon';
import { useGame, levelOf, streakOf, today, DAILY_GOAL } from '../lib/progress';
import Ring from './Ring';

export default function XpBadge() {
  const g = useGame();
  if (!g) return <div className="xpbadge" />;
  const L = levelOf(g.xp || 0);
  const t = g.days?.[today()] || 0;
  return (
    <Link href="/" className="xpbadge" title={`Level ${L.level} · ${g.xp || 0} XP · today ${t}/${DAILY_GOAL}`}>
      <span className="flame"><Icon name="streak" />{streakOf(g.days)}</span>
      <Ring pct={t / DAILY_GOAL} size={30} stroke={4}><small>{L.level}</small></Ring>
    </Link>
  );
}
