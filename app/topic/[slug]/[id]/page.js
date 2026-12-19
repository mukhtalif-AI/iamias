import { secId } from '../../../../lib/secId';
import { slimPool, packPool, strictProblem } from '../../../../lib/questionEngine';
import { bankFor } from '../../../../lib/questionBank';
import { TrackVisit } from '../../../../components/ContinueChip';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { loadTopic, loadPractice, loadGraph, makeClozes, chainSteps, loadEra, chapterPuzzles, dirOf, keyPoints } from '../../../../lib/notes';
import EraRail from '../../../../components/EraRail';
import EraGlance from '../../../../components/EraGlance';
import PuzzleDrawer from '../../../../components/PuzzleDrawer';
import { questionsForTopic } from '../../../../lib/pyq';
import TopicTracker from '../../../../components/TopicTracker';
import TopicStudy from '../../../../components/TopicStudy';
import { ICON } from '../../../../lib/icons';
import TopicConnections from '../../../../components/TopicConnections';
import ScrollProgress from '../../../../components/ScrollProgress';
import PyqCard from '../../../../components/PyqCard';
import MainsWriter from '../../../../components/MainsWriter';
import PlaceLayer from '../../../../components/PlaceLayer';
import { PriorityBadge } from '../../../../components/Badges';
import { subjectStyle } from '../../../../lib/subjectStyle';
import { IS_PUBLIC } from '../../../../lib/siteMode';
import { topicMeta, topicLd, jsonLd } from '../../../../lib/seo';
import { loadAll } from '../../../../lib/notes';
import { SubjectIcon, Icon } from '../../../../components/Icon';

export const dynamic = 'force-dynamic';

// Title, description and canonical link per chapter, from the chapter's own one-line summary.
export async function generateMetadata({ params }) {
  const { slug, id } = await params;
  const all = await loadAll();
  const subject = all.subjects.find(s => s.slug === slug);
  const row = subject?.topics.find(t => t.id === id);
  if (!row) return { title: 'Chapter not found', robots: { index: false } };
  const m = topicMeta({ subject, title: row.title, meta: { pyq_years: row.pyq_years }, oneline: row.oneline, hook: row.hook, slug, id });
  return row.written ? m : { ...m, robots: { index: false, follow: true } };
}

export default async function TopicPage({ params }) {
  const { slug, id } = await params;
  const t = await loadTopic(slug, id);
  if (!t) notFound();
  const filled = t.sections.filter(s => !s.blank);
  const written = filled.length > 0;
  const years = Array.isArray(t.meta.pyq_years) ? t.meta.pyq_years : [];
  const st = subjectStyle(t.subject.slug);

  const ctx = { subject: t.subject.slug, subjectName: t.subject.name, topic: t.title, topicId: id, href: `/topic/${slug}/${id}` };
  const clozes = filled.filter(s => ['oneline', 'chain', 'facts', 'hook', 'story'].includes(s.key)).flatMap(s => makeClozes(s.md, ctx)).filter(c => !strictProblem(c));
  clozes.unshift(...bankFor(slug, id).sort(() => Math.random() - 0.5).slice(0, 24).map(b => ({ ...b, subjectName: ctx.subjectName, topic: ctx.topic })));
  const chainSec = filled.find(s => s.key === 'chain');
  const chain = chainSec ? { id: `${slug}/${id}#chain`, steps: chainSteps(chainSec.md, dirOf(slug)), ...ctx } : null;
  const pool = clozes.length ? packPool(slimPool((await loadPractice()).clozes.filter(c => c.subject === slug))) : [];
  const sections = filled.filter(s => s.key !== 'connects').map(({ name, key, html, chain, places, scenes, vis }) => ({ name, key, html, chain, places, scenes, vis }));

  const graph = await loadGraph();
  const me = `${slug}/${id}`;
  const nodeBy = Object.fromEntries(graph.nodes.map(n => [n.key, n]));
  const links = graph.edges.filter(e => e.a === me || e.b === me).map(e => {
    const other = e.a === me ? e.b : e.a;
    return { ...nodeBy[other], dir: e.reasons.some(r => r.from === me) ? 'out' : 'in', reasons: e.reasons.map(r => r.text) };
  });
  const eraAll = await loadEra(slug);
  const era = eraAll && eraAll.chapters.some(c => c.id === id) ? eraAll : null;
  const eraSlim = era && { slug: era.slug, span: era.span, ages: era.ages, chapters: era.chapters.map(({ id, from, to }) => ({ id, from, to })), events: era.events.filter(e => e.weight >= 2).map(({ id, year, label, chapter, weight }) => ({ id, year, label, chapter, weight })) };
  const puzzles = written ? await chapterPuzzles(slug, id) : null;
  const pyqs = written ? await questionsForTopic(t.title, slug, 6) : [];
  const words = filled.reduce((a, s) => a + s.md.split(/\s+/).length, 0);
  // Mains answer-writing: real questions from the note (+ matched Mains PYQs), key points and framework from the note
  const isMains = !!(t.subject.mains || /mains/i.test(String(t.subject.paper || '')));
  const secMd = k => filled.filter(s => s.key === k).map(s => s.md).join('\n');
  const mainsMd = secMd('mains');
  let mains = null;
  if (written && (isMains || mainsMd.trim())) {
    const qs = [];
    for (const line of secMd('pyq').split(/\r?\n/)) {
      const m = line.match(/^\s*[-*]\s*(?:\*\*)?((?:19|20)\d\d)(?:\*\*)?\s*[:.–-]\s*(.+)$/);
      if (!m) continue;
      const q = m[2].replace(/\*\*/g, '').trim();
      if (!isMains && !/mains|gs\s?[1-4]|essay|discuss|examine|analy[sz]e|comment|evaluate|explain/i.test(line)) continue;
      if (q.length > 30) qs.push({ text: q, tag: `Asked ${m[1]}`, words: /\b250\b|15 marks/.test(q) ? 250 : 150 });
    }
    for (const q of pyqs.filter(q => q.exam === 'mains')) qs.push({ text: q.question, tag: `Mains ${q.year} ${q.paper || ''}`.trim(), words: (q.word_limit || 150) >= 200 ? 250 : 150 });
    const framework = mainsMd.split(/\r?\n/).filter(l => /^\s*[-*]\s+/.test(l)).map(l => l.replace(/^\s*[-*]\s+/, '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim()).filter(Boolean).slice(0, 8);
    const keys = [...new Set([...keyPoints(mainsMd, 6), ...keyPoints(filled.filter(s => ['other', 'story', 'oneline', 'chain', 'facts'].includes(s.key)).map(s => s.md).join('\n'), 14)])].slice(0, 14);
    const seenQ = new Set();
    mains = { questions: qs.filter(q => { const k = q.text.toLowerCase().slice(0, 60); if (seenQ.has(k)) return false; seenQ.add(k); return true; }).slice(0, 15), keys, framework };
  }

  const ld = IS_PUBLIC && written ? topicLd({ subject: t.subject, title: t.title, description: filled.find(s => s.key === 'oneline')?.md?.replace(/\s+/g, ' ').trim().slice(0, 300) || t.title, slug, id }) : null;

  return (
    <div className="page topic2" style={{ '--sc': st.color }}>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />}
      <ScrollProgress />
      {puzzles && <PuzzleDrawer data={puzzles} />}
      {written && <TrackVisit title={t.title} href={`/topic/${slug}/${id}`} kind="read" />}
      {eraSlim && written && <EraRail era={eraSlim} chapterId={id} />}
      <div className="topichero">
        <p className="crumbs"><Link href="/">Dashboard</Link> / <Link href={`/subject/${t.subject.slug}`}><SubjectIcon slug={st.slug} size={18} className="inl" />{t.subject.name}</Link></p>
        <h1>{t.heading || t.title}</h1>
        <div className="row wrap">
          <PriorityBadge p={t.meta.priority || t.subject.priority} />
          {written ? <span className="muted small">{Math.max(1, Math.round(words / 200))} min read</span> : <span className="badge ghost">Not written yet</span>}
          {years.length > 0 && <span className="muted small askedin">Asked in Prelims in {years.length} year{years.length === 1 ? "" : "s"} ({Math.min(...years)}{years.length > 1 ? `-${Math.max(...years)}` : ''})</span>}
          {links.length > 0 && <a className="small" href="#connections">{links.length} connection{links.length === 1 ? '' : 's'}</a>}
          {pyqs.length > 0 && <a className="small" href="#pyqs">· {pyqs.length} related past question{pyqs.length === 1 ? '' : 's'}</a>}
        </div>
      </div>

      <div className="topicgrid">
        <div className="topicmain">
          <PlaceLayer places={t.places}>
          {t.introHtml && <div className="md" dangerouslySetInnerHTML={{ __html: t.introHtml }} />}
          {era && written && <EraGlance era={era} chapterId={id} />}
          {!written && <p className="warn">This note hasn&apos;t been written yet. It will show up here as soon as it&apos;s saved in the folder; just refresh.</p>}
          {written && <div className="chapstart"><Link className="btn sm" href={`/learn/${slug}/${id}`}><Icon name="play" /> Teach me step by step</Link></div>}
          {written && <TopicStudy sections={sections} chain={chain} clozes={clozes} pool={pool} />}
          </PlaceLayer>
          {mains && mains.keys.length >= 3 && <MainsWriter questions={mains.questions} keys={mains.keys} framework={mains.framework} meta={{ chapter: me, chapterTitle: t.title, subject: slug, subjectName: t.subject.name, href: `/topic/${slug}/${id}#write` }} />}
          <div id="connections"><TopicConnections center={{ subject: slug, id, title: t.title }} links={links} /></div>
          {pyqs.length > 0 && (
            <section className="sec" id="pyqs">
              <h2><span className="ico"><Icon name="notes" /></span>UPSC has asked about this</h2>
              <p className="small muted">Past questions that match this topic. Try answering each one before you read the options.</p>
              <ul className="pyqlist">{pyqs.map(q => <PyqCard key={q.id} q={q} subjectName={q.subject === slug ? t.subject.name : undefined} />)}</ul>
            </section>
          )}
          <div className="pager">
            {t.prev ? <Link className="pagebtn" href={`/topic/${t.subject.slug}/${t.prev.id}`}><small>Previous</small>← {t.prev.title}</Link> : <span />}
            {t.next ? <Link className="pagebtn right" href={`/topic/${t.subject.slug}/${t.next.id}`}><small>Next</small>{t.next.title} →</Link> : <span />}
          </div>
          {!IS_PUBLIC && <p className="muted small" style={{ overflowWrap: "anywhere" }}>File: UPSC_Calude/{t.rel}</p>}
        </div>

        <aside className="topicside">
          <div id="boardslot" />
          <div className="sidebox">
            <h3>Your status</h3>
            <TopicTracker tkey={`${t.subject.slug}/${id}`} written={written} />
          </div>
          {written && (
            <nav className="sidebox sidetoc">
              <h3>On this page</h3>
              {sections.map(s => <a key={s.name} href={'#' + secId(s.name)}><span><Icon name={ICON[s.key]} size={16} /></span>{s.name}</a>)}
              {links.length > 0 && <a href="#connections"><span><Icon name="connect" /></span>Connections</a>}
              {mains && mains.keys.length >= 3 && <a href="#write"><span><Icon name="pen" /></span>Write a Mains answer</a>}
              {pyqs.length > 0 && <a href="#pyqs"><span><Icon name="notes" /></span>Past questions</a>}
            </nav>
          )}
        </aside>
      </div>
    </div>
  );
}
