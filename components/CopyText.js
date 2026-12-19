'use client';
import { useState } from 'react';
export default function CopyText({ text }) {
  const [done, setDone] = useState(false);
  return (
    <span className="copytext">
      <code>{text}</code>
      <button type="button" className="sm" onClick={() => { navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); }).catch(() => {}); }}>{done ? 'Copied' : 'Copy'}</button>
    </span>
  );
}
