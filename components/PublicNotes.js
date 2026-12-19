'use client';
// PUBLIC site: "My notes" lists the notepad pages kept in this browser (and the account, when
// signed in) instead of the my-notes folder on the PC. Same browser component as the PC page.
import { useEffect, useState } from 'react';
import { marked } from 'marked';
import NotesBrowser from './NotesBrowser';
import { subjectStyle } from '../lib/subjectStyle';

const EXTRA = { general: ['General pages', 'folder'], pyq: ['Past questions', 'pyq'], 'current-affairs': ['Current affairs', 'news'] };

export default function PublicNotes({ names }) {
  const [notes, setNotes] = useState(null);
  useEffect(() => {
    const load = () => fetch('/api/mynotes?all=1').then(r => r.json()).then(d => setNotes(d.notes || [])).catch(() => setNotes([]));
    load(); window.addEventListener('upsc-synced', load);
    return () => window.removeEventListener('upsc-synced', load);
  }, []);
  if (!notes) return null;
  const folders = [...new Set(notes.map(n => n.folder))].map(f => ({ id: f, name: names[f] || EXTRA[f]?.[0] || f, icon: EXTRA[f]?.[1] || null, color: subjectStyle(f).color }));
  folders.sort((a, b) => a.name.localeCompare(b.name));
  const items = notes.map(n => ({ ...n, html: marked.parse(n.text || '') }));
  return <NotesBrowser folders={folders} items={items} />;
}
