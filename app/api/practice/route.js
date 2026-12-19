import { loadPractice } from '../../../lib/notes';

export const dynamic = 'force-dynamic';

// Practice data on demand, kept small for slow phones (all subjects used to be 8 MB).
// ?subject=<slug|all> &mode=cards|chains|cloze (only that list is sent; counts for all three always come back)
// &scope=studied&topics=subj/id,subj/id (only chapters you have studied) .
// "Test me on everything" questions come from a random set of whole chapters (about 2,500 questions), so
// wrong options still come from the same chapter, without sending all ~18,000.
const CLOZE_CAP = 2500;
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const subject = sp.get('subject') || 'all';
  const mode = sp.get('mode') || '';
  const topics = sp.get('scope') === 'studied' ? new Set((sp.get('topics') || '').split(',').filter(Boolean)) : null;
  const d = await loadPractice();
  const key = x => (x.topicId ? `${x.subject}/${x.topicId}` : String(x.id).split('#')[0]);
  const pick = list => list.filter(x => (subject === 'all' || x.subject === subject) && (!topics || topics.has(key(x))));
  const cards = pick(d.cards), chains = pick(d.chains);
  let clozes = pick(d.clozes);
  const counts = { cards: cards.length, chains: chains.length, cloze: clozes.length };
  const out = { counts };
  if (mode === 'cards') out.cards = cards;
  if (mode === 'chains') out.chains = chains;
  if (mode === 'cloze') {
    if (clozes.length > CLOZE_CAP) {
      const by = new Map(); for (const c of clozes) { const k = key(c); if (!by.has(k)) by.set(k, []); by.get(k).push(c); }
      const keep = []; for (const k of shuffle([...by.keys()])) { if (keep.length >= CLOZE_CAP) break; keep.push(...by.get(k)); }
      clozes = keep;
    }
    out.clozes = clozes.map(({ answer, text, scene, subject, subjectName, topic, topicId }) => ({ answer, text, scene, subject, subjectName, topic, topicId }));
  }
  return Response.json(out, { headers: { 'cache-control': 'private, max-age=60' } });
}
