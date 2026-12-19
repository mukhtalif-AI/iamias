// Pure helpers shared by the PC file store (lib/myNotes.js, lib/doubts.js) and the
// public site's in-browser store (lib/publicApi.js). No fs here, so the browser can use them too.

export const FOLDERS = new Set(['polity', 'economy', 'geography', 'environment', 'science-tech', 'modern-history', 'ancient-history', 'medieval-history', 'art-culture', 'current-affairs', 'ethics', 'csat', 'society', 'international-relations', 'internal-security', 'governance']);

// Page URL -> { folder, file } (safe names only, no way out of my-notes)
export function placeFor(page) {
  const clean = String(page || '/').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  const segs = clean.split('/').filter(Boolean).map(s => decodeURIComponent(s).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')).filter(Boolean);
  let folder = 'general';
  const subj = ['topic', 'learn', 'subject', 'structure', 'era'].includes(segs[0]) ? segs[1] : null;
  if (subj && FOLDERS.has(subj)) folder = subj;
  else if (segs[0] === 'pyq') folder = 'pyq';
  else if (segs[0] === 'doc' && segs.some(s => /current-affairs|06-current/.test(s))) folder = 'current-affairs';
  if (segs[0] === 'learn' && segs.length >= 3) segs[0] = 'topic'; // a chapter's lesson and reading page share one note
  let name = segs.length ? segs.join('--') : 'dashboard';
  if (subj && folder === subj) name = segs.filter((s, i) => i !== 1).join('--');
  if (/^topic--/.test(name)) name = name.slice(7);
  name = name.slice(0, 120) || 'page';
  return { folder, file: `${name}.md`, page: clean };
}


// ---------- doubts ----------
export const pageKey = p => (String(p || '/').split('#')[0].replace(/^\/learn\//, '/topic/').replace(/\/+$/, '') || '/');
const S = (v, n) => String(v ?? '').replace(/\u0000/g, '').slice(0, n);

export function newDoubt(b) {
  const page = pageKey(S(b.page, 300));
  const segs = page.split('/').filter(Boolean);
  const d = {
    id: `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, asked_at: new Date().toISOString(), status: 'open',
    page, scene: S(b.scene, 80), href: b.scene ? `${page}#${S(b.scene, 80)}` : page,
    subject: ['topic', 'learn'].includes(segs[0]) ? segs[1] || '' : '', chapter: ['topic', 'learn'].includes(segs[0]) ? segs[2] || '' : '',
    chapter_title: S(b.chapter_title, 200), scene_title: S(b.scene_title, 200),
    quote: S(b.quote, 1500), question: S(b.question, 3000), terms: (Array.isArray(b.terms) ? b.terms : []).slice(0, 8).map(t => S(t, 60)), cleared_at: null, my_note: '',
  };
  if (!d.question.trim() && !d.quote.trim()) throw new Error('Write your doubt first');
  return d;
}

export function applyDoubtPatch(d, patch) {
  if (patch.question != null) d.question = S(patch.question, 3000);
  if (['open', 'cleared', 'withdrawn'].includes(patch.status)) { d.status = patch.status; d.cleared_at = patch.status === 'cleared' ? new Date().toISOString() : null; }
  if (patch.my_note != null) d.my_note = S(patch.my_note, 5000);
  if (patch.seen != null) d.seen = !!patch.seen;
  return d;
}
