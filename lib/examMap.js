// Which subjects feed which exam paper. One place, used by the dashboard grid, the Subjects
// menu, the Learn plan and subject pages, so Prelims and Mains never get mixed up again.
//   Prelims GS Paper 1: ordered by Prelims weightage (avg Qs/yr from the PYQ map).
//   Prelims Paper 2 (CSAT): qualifying, 66/200.
//   Mains: one group per paper. Its own Mains notes first, then the Prelims subjects whose
//   chapters also feed that paper (opened in a paper view: only chapters with a Mains angle).
// Order inside a Mains paper is the usual rough share of that paper's 20 questions.

export const MAINS_PAPERS = [
  { id: 'essay', name: 'Essay', blurb: '2 essays, 250 marks', subjects: ['essay'] },
  { id: 'gs1', name: 'GS1', blurb: 'Heritage & culture, history, geography, society', subjects: ['gs1', 'geography', 'modern-history', 'art-culture', 'society', 'ancient-history', 'medieval-history'] },
  { id: 'gs2', name: 'GS2', blurb: 'Polity, governance, social justice, international relations', subjects: ['polity', 'gs2', 'governance', 'social-justice', 'international-relations'] },
  { id: 'gs3', name: 'GS3', blurb: 'Economy, agriculture, S&T, environment, security, disasters', subjects: ['economy', 'gs3', 'science-tech', 'environment'] },
  { id: 'gs4', name: 'GS4', blurb: 'Ethics, integrity and aptitude, case studies', subjects: ['gs4-ethics', 'ethics'] },
];
const MAINS_ONLY = new Set(['essay', 'gs1', 'gs2', 'gs3', 'gs4-ethics', 'ethics', 'governance', 'social-justice']);

export const isMainsOnly = s => !!s && (MAINS_ONLY.has(s.slug) || s.mains === true || /^mains/i.test(String(s.paper || '')));
export const isCsat = s => s?.slug === 'csat';
export const isPrelimsGS = s => !!s && !isMainsOnly(s) && !isCsat(s);
// A subject the Mains view opens as a paper view (it also lives in Prelims).
export const isShared = (s, paperId) => isPrelimsGS(s) && MAINS_PAPERS.some(p => p.id === paperId && p.subjects.includes(s.slug));
export const papersOf = slug => MAINS_PAPERS.filter(p => p.subjects.includes(slug)).map(p => p.id);
export const paperName = id => { const p = MAINS_PAPERS.find(x => x.id === id); return p ? (p.id === 'essay' ? 'Mains Essay' : `Mains ${p.name}`) : ''; };

// Exam label for a subject (badges in the plan, menu groups).
export function examTag(s) {
  if (!s) return '';
  if (isCsat(s)) return 'Prelims CSAT';
  if (isMainsOnly(s)) { const p = papersOf(s.slug)[0]; return p ? paperName(p) : 'Mains'; }
  return 'Prelims';
}

// subjects (already in Prelims-weightage order) -> { prelims, csat, mains: [{...paper, items:[{subject, shared}]}] }
export function splitByExam(subjects) {
  const by = Object.fromEntries(subjects.map(s => [s.slug, s]));
  return {
    prelims: subjects.filter(isPrelimsGS),
    csat: subjects.filter(isCsat),
    mains: MAINS_PAPERS.map(p => ({ ...p, items: p.subjects.filter(x => by[x]).map(x => ({ subject: by[x], shared: !isMainsOnly(by[x]) })).filter(it => !it.shared || mainsChapters(it.subject).length) })).filter(p => p.items.length),
  };
}

// The chapters of a subject that feed a Mains paper: those with a Mains angle, most-asked first.
export function mainsChapters(subject) {
  return subject.topics.filter(t => t.has_mains || t.mains_years).sort((a, b) => (b.mains_years || 0) - (a.mains_years || 0));
}
