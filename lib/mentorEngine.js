// The mentor / plan engine: what to study next, what to revise, how fast to go.
// Pure: give it the chapter path, progress and weak spots; it returns today's plan.
// Fix the teaching order or pacing here and the Learn page, dashboard and continue chip follow.

const DAY = 86400000;
export const REVISION_BUFFER_DAYS = 45; // keep the last 45 days before Prelims for revision
export const REVISE_AFTER_DAYS = 3;     // a read chapter comes back for revision after 3 days

export function todayISO(d = new Date()) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
export function addDaysISO(iso, n) { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return todayISO(d); }

// path: [{key, subject, title, priority, ...}] in teaching order (subjects by weightage, chapters by study order)
// progress: { [key]: { state, updated, passed } }
// placement: the placement test's result (lib/placementEngine.js scorePlacement) or null.
//   Chapters answered right there are "prove" chapters: take the check, read only what you miss.
//   Within the weightage order, subjects you're new or patchy in come before ones you're strong in.
export function planToday({ path = [], progress = {}, weakDue = [], exam = {}, pending = 0, today = todayISO(), placement = null }) {
  const stateOf = k => progress[k]?.state || 'todo';
  const studied = path.filter(t => stateOf(t.key) !== 'todo');
  let todo = path.filter(t => stateOf(t.key) === 'todo');
  let prove = null;
  if (placement?.subjects) {
    const known = k => placement.chapters?.[k] === 'known';
    const strong = t => placement.subjects[t.subject]?.level === 'strong';
    prove = todo.find(t => known(t.key)) || null;
    todo = todo.map((t, i) => ({ t, i, w: (known(t.key) ? 2 : 0) + (strong(t) ? 1 : 0) })).sort((a, b) => a.w - b.w || a.i - b.i).map(x => x.t);
    if (prove && todo[0]?.key === prove.key) prove = null; // nothing else left: it is simply next
  }
  const next = todo[0] || null;
  const upcoming = todo.slice(1, 7);
  const cutoff = addDaysISO(today, -REVISE_AFTER_DAYS);
  const due = path
    .filter(t => ['read', 'revised'].includes(stateOf(t.key)) && (progress[t.key]?.updated || '') <= cutoff)
    .sort((a, b) => (progress[a.key]?.updated || '').localeCompare(progress[b.key]?.updated || ''))[0] || null;
  const days = exam.prelims ? Math.round((new Date(exam.prelims + 'T00:00:00') - new Date(today + 'T00:00:00')) / DAY) : null;
  const left = path.length - studied.length + pending;
  const pace = days && left > 0 ? Math.max(1, Math.ceil(left / Math.max(1, days - REVISION_BUFFER_DAYS))) : null;
  // order of today's steps: weak spots due -> revise -> new chapter
  const steps = [];
  if (weakDue.length) steps.push({ kind: 'weak', count: weakDue.length });
  if (due) steps.push({ kind: 'revise', chapter: due });
  if (next) steps.push({ kind: 'new', chapter: next });
  if (prove) steps.push({ kind: 'prove', chapter: prove });
  return { next, upcoming, due, prove, days, left, pace, studiedKeys: studied.map(t => t.key), steps };
}

// Warm-up questions: only from chapters already studied.
export function warmUpFrom(clozes, studiedKeys, n = 5) {
  const set = new Set(studiedKeys);
  return clozes.filter(c => set.has(`${c.subject}/${c.topicId}`)).sort(() => Math.random() - .5).slice(0, n);
}
