'use client';
// Floating "+XP" toasts, level-up banners and confetti. Listens for award() events.
import { useEffect, useState } from 'react';
import { levelOf, rankOf } from '../lib/progress';

export function confetti(n = 70) {
  if (typeof document === 'undefined') return;
  const box = document.createElement('div');
  box.className = 'confetti';
  const colors = ['#c2410c', '#0f766e', '#15803d', '#be123c', '#ca8a04', '#1d4ed8'];
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + 'vw';
    s.style.background = colors[i % colors.length];
    s.style.animationDelay = Math.random() * 0.4 + 's';
    s.style.animationDuration = 1.6 + Math.random() * 1.4 + 's';
    s.style.transform = `rotate(${Math.random() * 360}deg)`;
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3500);
}

export default function Celebrate() {
  const [toasts, setToasts] = useState([]);
  useEffect(() => {
    let id = 0;
    const on = e => {
      const { xp, reason, levelUp, goalHit } = e.detail;
      const items = [{ id: ++id, text: `+${xp} XP`, sub: reason, kind: 'xp' }];
      if (goalHit) { items.push({ id: ++id, text: 'Daily goal hit!', sub: 'Streak safe for today', kind: 'big' }); confetti(); }
      if (levelUp) {
        const g = JSON.parse(localStorage.getItem('upsc.game.v1') || '{}');
        const L = levelOf(g.xp || 0).level;
        items.push({ id: ++id, text: `Level ${L}`, sub: rankOf(L), kind: 'big' }); confetti(120);
      }
      setToasts(t => [...t, ...items]);
      items.forEach(it => setTimeout(() => setToasts(t => t.filter(x => x.id !== it.id)), it.kind === 'big' ? 3200 : 1400));
    };
    window.addEventListener('upsc-xp', on);
    return () => window.removeEventListener('upsc-xp', on);
  }, []);
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map(t => <div key={t.id} className={`toast ${t.kind}`}><b>{t.text}</b>{t.sub && <small>{t.sub}</small>}</div>)}
    </div>
  );
}
