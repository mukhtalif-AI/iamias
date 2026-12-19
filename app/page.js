import { loadAll } from '../lib/notes';
import MentorPlan from '../components/MentorPlan';
import { SubjectsSection } from '../components/Dashboard';
import { readSeed } from '../lib/progressStore';
import { loadBank } from '../lib/questionBank';
import { isMainsOnly, papersOf, paperName } from '../lib/examMap';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: { absolute: 'IAMIAS: Free UPSC Preparation 2027, Notes, PYQs and Study Plan' },
  description: 'Free UPSC preparation for 2027: simple notes for every Prelims and Mains subject, previous-year questions by topic, quizzes, revision sheets and a daily study plan. Works on any phone.',
  alternates: { canonical: '/' },
};

// Today: the one home. The mentor's plan for today first, then the subjects.
// (Dashboard numbers such as XP, streak and the heatmap now live on /progress.)
export default async function Home() {
  const all = await loadAll();
  const path = all.subjects.flatMap(s => s.topics.filter(t => t.written).map(t => ({
    key: `${s.slug}/${t.id}`, subject: s.slug, subjectName: s.name, id: t.id, title: t.title, oneline: t.oneline, priority: s.priority,
    prelims: !isMainsOnly(s), mains: isMainsOnly(s) || ((t.has_mains || t.mains_years > 0) && papersOf(s.slug).length > 0), paper: papersOf(s.slug).map(paperName)[0] || '',
  })));
  const pending = all.subjects.reduce((a, s) => a + s.topics.filter(t => !t.written).length, 0);
  // the subject grid needs no chapter summaries or hooks: dropping them keeps the page light on a phone
  const data = { ...all, subjects: all.subjects.map(s => ({ ...s, topics: s.topics.map(({ oneline, hook, file, pyq_years, missing, ...t }) => t) })) };
  // a pool of short, clean past-paper questions across subjects for the first-visit "try it" block;
  // the browser picks a random one on each visit (the page itself stays the same, so it caches)
  const bank = loadBank();
  const written = new Map(all.subjects.flatMap(s => s.topics.filter(t => t.written).map(t => [s.slug + '/' + t.id, { s, t }])));
  const perSubject = {};
  const demo = [];
  for (const q of bank) {
    if (q.qkind !== 'pyq' || !q.upsc || q.statements?.length || q.text.length > 120 || q.text.length < 25 || q.options.some(o => o.length > 60)) continue;
    if (/following|above|correct|incorrect|not\b|pairs|consider/i.test(q.text)) continue;
    const w = written.get(q.subject + '/' + q.topicId); if (!w) continue;
    if ((perSubject[q.subject] = (perSubject[q.subject] || 0) + 1) > 4) continue;
    demo.push({ subject: q.subject, subjectName: w.s.name, topicId: q.topicId, chapterTitle: w.t.title, href: q.href, text: q.text, options: q.options, answer: q.answer, explain: q.explain, upsc: q.upsc });
  }
  // the fixed first one (Right to Privacy) leads, so the page renders a sensible question before scripts run
  demo.sort((a, b) => (b.text.includes('Right to Privacy') ? 1 : 0) - (a.text.includes('Right to Privacy') ? 1 : 0));
  const seed = await readSeed();
  return <MentorPlan path={path} pending={pending} exam={all.exam} seed={seed} demo={demo}><SubjectsSection data={data} seed={seed} /></MentorPlan>;
}
