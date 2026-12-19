import { slimPool, packPool, strictProblem } from '../../../../lib/questionEngine';
import { bankFor } from '../../../../lib/questionBank';
import { TrackVisit } from '../../../../components/ContinueChip';
import { notFound } from 'next/navigation';
import { loadTopic, loadAll, loadPractice, loadGraph, makeClozes, chainSteps, lessonParts, curatedEvents, dirOf } from '../../../../lib/notes';
import { questionsForTopic } from '../../../../lib/pyq';
import Lesson from '../../../../components/Lesson';

// The lesson is the same chapter as /topic/..., step by step: point Google at the chapter page.
export async function generateMetadata({ params }) {
  const { slug, id } = await params;
  const row = (await loadAll()).subjects.find(s => s.slug === slug)?.topics.find(t => t.id === id);
  return { title: row ? `Lesson: ${row.title}` : 'Lesson', alternates: { canonical: `/topic/${slug}/${id}` }, robots: { index: false, follow: true } };
}

export const dynamic = 'force-dynamic';

export default async function LessonPage({ params, searchParams }) {
  const { slug, id } = await params;
  const { step: startStep = '' } = await searchParams;
  const t = await loadTopic(slug, id);
  if (!t) notFound();
  const filled = t.sections.filter(s => !s.blank);
  if (!filled.length) notFound();
  const ctx = { subject: slug, subjectName: t.subject.name, topic: t.title, topicId: id, href: `/topic/${slug}/${id}` };
  const sec = k => filled.find(s => s.key === k);
  const chainSec = sec('chain');
  const clozes = filled.filter(s => ['oneline', 'chain', 'facts', 'hook', 'story'].includes(s.key)).flatMap(s => makeClozes(s.md, ctx)).filter(c => !strictProblem(c));
  clozes.unshift(...bankFor(slug, id).sort(() => Math.random() - 0.5).slice(0, 15).map(b => ({ ...b, subjectName: ctx.subjectName, topic: ctx.topic })));
  const pool = packPool(slimPool((await loadPractice()).clozes.filter(c => c.subject === slug)));
  const all = await loadAll();
  const path = all.subjects.flatMap(s => s.topics.filter(x => x.written).map(x => ({ key: `${s.slug}/${x.id}`, subject: s.slug, id: x.id, title: x.title })));
  const graph = await loadGraph();
  const me = `${slug}/${id}`;
  const nodeBy = Object.fromEntries(graph.nodes.map(n => [n.key, n]));
  const links = graph.edges.filter(e => e.a === me || e.b === me).map(e => {
    const o = nodeBy[e.a === me ? e.b : e.a];
    return { key: o.key, title: o.title, subject: o.subject, subjectName: o.subjectName, href: o.href, reason: e.reasons[0]?.text || '' };
  });
  const base = dirOf(slug);
  const story = await lessonParts(filled.filter(s => s.key === 'other' || s.key === 'story'), base, ctx);
  // Story steps with place chips (for reading); plain steps for the puzzle.
  const storySteps = [];
  for (const b of chainSec?.chain || []) {
    if (b.type !== 'steps') continue;
    for (const s of b.steps) {
      if (s.arrow) s.parts.forEach((p, i) => storySteps.push({ label: i === 0 ? s.label : null, html: p }));
      else storySteps.push({ label: s.label || null, html: s.html });
    }
  }
  const places = { ...t.places, ...story.places };
  const lesson = {
    key: me, slug, id, title: t.title, heading: t.heading || t.title,
    subject: { slug, name: t.subject.name, priority: t.subject.priority },
    years: Array.isArray(t.meta.pyq_years) ? t.meta.pyq_years : [],
    oneline: sec('oneline')?.html || '',
    chain: storySteps,
    chainGame: chainSec ? chainSteps(chainSec.md, base) : [],
    chainPlaces: chainSec?.places || [],
    parts: story.parts,
    timeline: curatedEvents(t.meta).map(e => ({ year: e.year, approx: e.approx, label: e.label, detail: e.text, why: e.why, weight: e.weight })),
    arc: typeof t.meta.arc === 'string' ? t.meta.arc.trim().slice(0, 200) : '',
    factsPlaces: sec('facts')?.places || [],
    ideaPlaces: sec('oneline')?.places || [],
    places,
    startStep,
    chainExtra: chainSec ? chainSec.chain.filter(b => b.type === 'md').map(b => b.html).join('') : '',
    facts: sec('facts')?.html || '',
    hook: sec('hook')?.html || '',
    pyqHtml: sec('pyq')?.html || '',
    mains: sec('mains')?.html || '',
    clozes, pool, links,
    pyqs: await questionsForTopic(t.title, slug, 4),
  };
  return <><TrackVisit title={`Lesson: ${t.title}`} href={`/learn/${slug}/${id}`} kind="learn" /><Lesson lesson={lesson} path={path} /></>;
}
