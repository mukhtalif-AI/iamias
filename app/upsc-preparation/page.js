import Link from 'next/link';
import { loadAll } from '../../lib/notes';
import { isMainsOnly } from '../../lib/examMap';
import { Page, PageHead, Section } from '../../components/ui';
import { pageMeta, jsonLd, SITE_URL, SITE_NAME } from '../../lib/seo';

export const dynamic = 'force-dynamic';

const TITLE = 'UPSC Preparation 2027 and 2028: Free Step-by-Step Guide, Weightage and Study Plan';
const DESC = 'How to prepare for UPSC CSE 2027 from zero, free: what UPSC really asks (our count of every Prelims question 2016-2026), a study plan for 2027, 2028 or later, and free notes for every subject.';
export const metadata = { ...pageMeta(TITLE, DESC, '/upsc-preparation'), title: { absolute: `${TITLE} | ${SITE_NAME}` } };

// Share of Prelims GS Paper 1 questions, our own hand-tagged count of the official papers (00_Strategy/weightage-map.md).
const WEIGHT = [
  ['Economy (with agriculture and schemes)', 22, 18, ['economy']],
  ['Polity', 14, 14, ['polity']],
  ['Environment and ecology', 14, 11, ['environment']],
  ['Science and Technology', 13, 15, ['science-tech']],
  ['History and Art & Culture', 16, 14, ['modern-history', 'ancient-history', 'medieval-history', 'art-culture']],
  ['Geography', 9, 14, ['geography']],
  ['International Relations', 8, 8, ['international-relations']],
];

// Plans by time left, so the guide fits any target year (2027, 2028 or later), not just the next exam.
const PLANS = [
  ['More than a year to Prelims', [
    ['First 4 months', 'NCERT-level basics of every Prelims subject, in the weightage order above. Start a daily 30-minute news habit.', ['polity', 'modern-history', 'economy', 'geography']],
    ['Months 5 to 8', 'Standard-level notes for the four pillars (Economy, Polity, Environment, Science & Tech). Choose your optional and start it.', ['environment', 'science-tech']],
    ['Months 9 to 12', 'History, Art & Culture, International Relations and Mains GS papers. Write two Mains answers a day.', ['ancient-history', 'art-culture', 'international-relations', 'gs1', 'gs3']],
    ['Last 5 months', 'Switch to the "5 to 12 months" plan below and add full mock tests.', []],
  ]],
  ['5 to 12 months to Prelims', [
    ['First third', 'Polity and Modern History. Take one CSAT practice test to see where you stand.', ['polity', 'modern-history', 'csat']],
    ['Second third', 'Economy and Environment, with 30 minutes of Geography and maps every day.', ['economy', 'environment', 'geography']],
    ['Last third', 'Science & Tech, Ancient History with Art & Culture, International Relations, and the last 15 months of current affairs.', ['science-tech', 'ancient-history', 'art-culture', 'international-relations']],
    ['Final 5 weeks', 'Revision sheets, every previous-year question, and at least 15 full mock tests.', []],
  ]],
  ['Less than 5 months to Prelims', [
    ['Weeks 1 to 8', 'Only the most-asked chapters (list below), each with its PYQs. Skip low-yield topics without guilt.', []],
    ['Weeks 9 to 14', 'Current affairs of the last 12 to 15 months, and CSAT practice twice a week.', ['csat']],
    ['Last weeks', 'Two full mock tests a week, and revise from one-page sheets only.', []],
  ]],
];

const FAQ = [
  ['How do I start UPSC preparation from zero?', 'Read the syllabus once, then start with the subjects UPSC asks most: Polity and Modern History first, then Economy and Environment. Read one simple source per subject, solve its previous-year questions straight away, and revise every week. Every chapter on this site follows that order.'],
  ['Can I prepare for UPSC without coaching?', 'Yes. Coaching is a guide, not a requirement. What you need is the syllabus, one reliable source per subject (NCERTs are the base), previous-year questions, a daily newspaper and regular mock tests. All the notes, quizzes and PYQ links here are free.'],
  ['Which subjects carry the most marks in Prelims?', 'In our count of every Prelims GS question from 2016 to 2026, Economy, Polity, Environment and Science & Tech together make up about 60% of the paper every year. History and Geography swing more from year to year.'],
  ['Is CSAT (Paper 2) counted for merit?', 'No. CSAT is qualifying: you need 33% (66 of 200 marks). Only GS Paper 1 decides whether you clear Prelims, but many aspirants fail because they ignore CSAT, so practise it every week.'],
  ['When is UPSC Prelims 2027?', 'UPSC has scheduled Civil Services Prelims 2027 for 23 May 2027, and Mains from 20 August 2027. Always confirm dates and eligibility in the official notification on upsc.gov.in.'],
  ['I am aiming for 2028 or later. Is this guide for me?', 'Yes. Pick the plan below that matches the time you have left. With more than a year, build the basics of every subject first and start your optional early; the weightage data and the notes are the same whichever year you sit.'],
  ['How many hours a day should I study?', 'Consistency matters more than hours. Six focused hours a day with weekly revision beats twelve distracted ones. Working aspirants can clear with three to four hours on weekdays and more on weekends if they follow a fixed plan.'],
];

export default async function UpscPreparation() {
  const { subjects } = await loadAll();
  const by = Object.fromEntries(subjects.map(s => [s.slug, s]));
  const link = slug => by[slug] ? <Link key={slug} href={`/subject/${slug}`}>{by[slug].name}</Link> : null;
  const links = slugs => slugs.map(link).filter(Boolean).reduce((a, x, i) => (i ? [...a, ', ', x] : [x]), []);
  // The most-asked chapters overall: the fastest way into the notes for a new reader.
  const top = subjects.flatMap(s => s.topics.filter(t => t.written).map(t => ({ ...t, subjectName: s.name, n: (t.pyq_years || []).length })))
    .sort((a, b) => b.n - a.n).slice(0, 12);
  const prelims = subjects.filter(s => !isMainsOnly(s) && s.topics.some(t => t.written));
  const mains = subjects.filter(s => isMainsOnly(s) && s.topics.some(t => t.written));

  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Article', headline: 'UPSC Preparation 2027: a free step-by-step guide', description: DESC, url: `${SITE_URL}/upsc-preparation`, inLanguage: 'en-IN', isAccessibleForFree: true, dateModified: '2026-12-18', author: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL }, publisher: { '@id': `${SITE_URL}/#org` } },
      { '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: SITE_NAME, item: SITE_URL }, { '@type': 'ListItem', position: 2, name: 'UPSC preparation', item: `${SITE_URL}/upsc-preparation` }] },
    ],
  };

  return (
    <Page width="narrow" className="guide">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <PageHead kicker="Free guide · updated December 2026" title="UPSC preparation 2027: a free, step-by-step guide"
        lead="Everything a first-time aspirant needs to start, for 2027, 2028 or later: how the exam works, what UPSC actually asks, a plan for the time you have, and free notes for every subject. No coaching fees, works on any phone." />

      <Section title="How the UPSC Civil Services exam works">
        <p>The exam has three stages, and you must clear each one to reach the next.</p>
        <ol>
          <li><b>Prelims</b> (objective, two papers). General Studies Paper 1 has 100 questions for 200 marks and decides who goes through. CSAT (Paper 2) has 80 questions for 200 marks and only needs 33%. Each wrong answer costs one-third of that question&apos;s marks.</li>
          <li><b>Mains</b> (written, nine papers). Two language papers only need to be passed. Merit counts the Essay, GS 1 to 4 and two optional papers: 1,750 marks.</li>
          <li><b>Interview</b> (personality test): 275 marks. Your final rank is out of 2,025.</li>
        </ol>
        <p>For 2027, UPSC has scheduled Prelims on <b>23 May 2027</b> and Mains from <b>20 August 2027</b>. Check eligibility and dates in the official notification on upsc.gov.in. See the <Link href="/syllabus">full syllabus, line by line</Link>.</p>
      </Section>

      <Section title="What UPSC actually asks: Prelims weightage 2016-2026">
        <p>We read every official Prelims GS paper from 2016 to 2026 and tagged over 1,000 questions by subject, by hand. This is the share of the paper each subject took:</p>
        <div className="wtable"><table>
          <thead><tr><th>Subject</th><th>Average 2016-26</th><th>Average 2024-26</th></tr></thead>
          <tbody>{WEIGHT.map(([name, all, recent, slugs]) => <tr key={name}><td><b>{name}</b><small>{links(slugs)}</small></td><td><span className="wbar" style={{ '--w': Math.min(100, all * 4) + '%' }} aria-hidden /><span className="wnum">{all}%</span></td><td><span className="wbar recent" style={{ '--w': Math.min(100, recent * 4) + '%' }} aria-hidden /><span className="wnum">{recent}%</span></td></tr>)}</tbody>
        </table></div>
        <p>Three lessons follow from the numbers:</p>
        <ul>
          <li><b>Four pillars give about 60% every year:</b> Economy, Polity, Environment and Science & Tech. Master these first.</li>
          <li><b>History and Geography rotate.</b> Geography was 17 questions in 2024 and 8 in 2026. Never skip a subject because last year was light.</li>
          <li><b>News decides the question, the book decides the answer.</b> Even current-affairs questions test the concept behind the headline, so read the basics before the news.</li>
        </ul>
        <p>UPSC also changes the question format on purpose. In 2023 almost half the questions were &ldquo;how many of the above are correct&rdquo;, which kills guessing by elimination; 2026 went back to &ldquo;1 and 2 only&rdquo; codes. Prepare so that you can judge every statement on its own, and every format becomes easy.</p>
      </Section>

      <Section title="Your study plan: pick the time you have">
        <p>Aiming for 2027, 2028 or later? Count the months to your Prelims and follow the matching plan. The order of subjects comes from the weightage above.</p>
        {PLANS.map(([head, steps]) => (
          <div key={head}>
            <h3>{head}</h3>
            <ol>{steps.map(([when, what, slugs]) => <li key={when}><b>{when}:</b> {what}{slugs.length > 0 && <> Start here: {links(slugs)}.</>}</li>)}</ol>
          </div>
        ))}
        <p>Every day, whatever the plan: read one chapter, take its quiz, write down what you got wrong, and spend 30 to 45 minutes on the news. Revise every Sunday.</p>
      </Section>

      <Section title="The most-asked chapters: start with these">
        <ul>{top.map(t => <li key={`${t.subject}/${t.id}`}><Link href={`/topic/${t.subject}/${t.id}`}>{t.title}</Link> <small>({t.subjectName}{t.n ? `, asked in ${t.n} of the last 11 years` : ''})</small></li>)}</ul>
      </Section>

      <Section title="Free UPSC notes for every subject">
        <p><b>Prelims (GS Paper 1 and CSAT):</b> {prelims.map((s, i) => <span key={s.slug}>{i > 0 && ' · '}<Link href={`/subject/${s.slug}`}>{s.name} notes</Link></span>)}</p>
        {mains.length > 0 && <p><b>Mains:</b> {mains.map((s, i) => <span key={s.slug}>{i > 0 && ' · '}<Link href={`/subject/${s.slug}`}>{s.name}</Link></span>)}</p>}
        <p>Every chapter is told as a story first, with the facts inside it, then the previous-year questions on that topic and a quick quiz. Practise with <Link href="/pyq/questions">previous-year questions by topic</Link>.</p>
      </Section>

      <Section title="How to study each chapter so it stays">
        <ol>
          <li><b>Read the story once</b> without notes, to understand why things happened.</li>
          <li><b>Take the chapter quiz.</b> Wrong answers come back on later days until you get them right three times.</li>
          <li><b>Solve the PYQs</b> on the chapter to see how UPSC frames that topic.</li>
          <li><b>Revise from the one-page sheet</b> after one day, one week and one month.</li>
        </ol>
      </Section>

      <Section title="Frequently asked questions">
        {FAQ.map(([q, a]) => <details key={q} open><summary><b>{q}</b></summary><p>{a}</p></details>)}
      </Section>

      <p><Link className="btn primary" href="/">Start preparing free</Link></p>
    </Page>
  );
}
