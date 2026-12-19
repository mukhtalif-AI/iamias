import { loadPractice } from '../../../lib/notes';

export const dynamic = 'force-dynamic';

// Warm-up questions for the Learn page, fetched only when the learner starts the warm-up.
// ?keys=subject/topicId,... -> up to 6 questions per studied chapter, plus a few from the
// same subjects so wrong options have something to draw on.
export async function GET(req) {
  const keys = new Set((new URL(req.url).searchParams.get('keys') || '').split(',').filter(Boolean).slice(0, 400));
  const subjects = new Set([...keys].map(k => k.split('/')[0]));
  const { clozes } = await loadPractice();
  const per = {}, out = [];
  for (const c of clozes) {
    if (!subjects.has(c.subject)) continue;
    const k = `${c.subject}/${c.topicId}`;
    per[k] = (per[k] || 0) + 1;
    if (per[k] > (keys.has(k) ? 6 : 2)) continue;
    const { answer, text, scene, subject, subjectName, topic, topicId } = c;
    out.push({ answer, text, scene, subject, subjectName, topic, topicId });
  }
  return Response.json({ clozes: out }, { headers: { 'cache-control': 'private, max-age=300' } });
}
