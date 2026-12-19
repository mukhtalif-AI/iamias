'use client';
// PUBLIC site only (user asked 2026-12-18: notes should not be copyable).
// A deterrent, not a lock: screenshots and browser tools can still get the text.
// Blocks copy/cut, right-click, drag-out and printing of the study text. Text can still be
// SELECTED, so the site's own 🖍 Highlight, 📝 Note this and ❓ Doubt keep working, and anything
// you type (notepad, doubts, answer boxes, search) copies and pastes normally.
// "My notes" (/notes) can still print and export, because those are the reader's own notes.
// Long selections (more than about 3 lines) are cleared after 2 seconds (user's idea, 2026-12-18);
// short ones stay so Highlight / Note this / Doubt still work.
// Switch: off by default; NEXT_PUBLIC_COPY_GUARD=on turns it on (lib/siteMode.js).
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const OWN = 'input, textarea, select, [contenteditable="true"], [contenteditable=""], .np, .notepad, .doubtbox, .seltoast';
const ownText = el => !!(el && (el.nodeType === 1 ? el : el.parentElement)?.closest(OWN));
const selectionIsOwn = () => { const s = window.getSelection(); return !s || s.isCollapsed || ownText(s.anchorNode); };
const PRINT_OK = p => p.startsWith('/notes');
const LONG = 240;      // characters, about 3 lines of reading text
const HOLD_MS = 2000;

export default function CopyGuard() {
  const path = usePathname() || '/';
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let t;
    const say = m => { setMsg(m); clearTimeout(t); t = setTimeout(() => setMsg(''), 3200); };
    const onCopy = e => {
      if (ownText(e.target) || selectionIsOwn()) return;
      e.preventDefault();
      say('Copying is off for the study notes. Select text and use Highlight or Note this to keep it on this site.');
    };
    const onMenu = e => { if (!ownText(e.target) && !e.target.closest?.('a')) e.preventDefault(); };
    const onDrag = e => { if (!ownText(e.target) && e.target.nodeName !== 'A') e.preventDefault(); };
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P') && !PRINT_OK(location.pathname)) { e.preventDefault(); say('Printing is off for the study notes. Your own notes can be printed from My notes.'); }
    };
    let held;
    const onSel = () => {
      clearTimeout(held);
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || selectionIsOwn() || sel.toString().length <= LONG) return;
      held = setTimeout(() => {
        const now = window.getSelection();
        if (now && !now.isCollapsed && !selectionIsOwn() && now.toString().length > LONG) { now.removeAllRanges(); say('Long selections clear after 2 seconds. Select a few lines to highlight or note them.'); }
      }, HOLD_MS);
    };
    document.addEventListener('selectionchange', onSel);
    document.addEventListener('copy', onCopy); document.addEventListener('cut', onCopy);
    document.addEventListener('contextmenu', onMenu); document.addEventListener('dragstart', onDrag);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('copy', onCopy); document.removeEventListener('cut', onCopy);
      document.removeEventListener('contextmenu', onMenu); document.removeEventListener('dragstart', onDrag);
      window.removeEventListener('keydown', onKey); document.removeEventListener('selectionchange', onSel); clearTimeout(t); clearTimeout(held);
    };
  }, []);
  // print stylesheet hook: hides the page body when printed, except on /notes
  useEffect(() => { document.documentElement.classList.toggle('cg-noprint', !PRINT_OK(path)); }, [path]);
  return msg ? <div className="cg-toast" role="status">{msg}</div> : null;
}
