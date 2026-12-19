import { notFound } from 'next/navigation';
import fs from 'fs/promises';
import path from 'path';
import { loadAll } from '../../../lib/notes';
import PolityMap from '../../../components/PolityMap';
import EconomyMachine from '../../../components/EconomyMachine';
import GeoMap from '../../../components/GeoMap';
import { indiaLand } from '../../../lib/indiaMap';
import { loadAtlas, loadChains } from '../../../lib/notes';
import ChainBoard from '../../../components/ChainBoard';
import { subjectStyle } from '../../../lib/subjectStyle';
import { Page, PageHead } from '../../../components/ui';
import { SubjectIcon, Icon } from '../../../components/Icon';

export const dynamic = 'force-dynamic';

export default async function StructurePage({ params }) {
  const { slug } = await params;
  const FILES = { polity: 'polity-map.json', economy: 'economy-machine.json' };
  if (slug === 'geography') {
    const map = await indiaLand();
    const { places } = await loadAtlas();
    const st = subjectStyle(slug);
    const inBox = p => (Number.isFinite(p.lat) && p.lat > 5.5 && p.lat < 37.5 && p.lng > 66 && p.lng < 99) || (p.line && p.line.some(([a, b]) => a > 5.5 && a < 37.5 && b > 66 && b < 99));
    const slim = places.filter(inBox).map(({ id, name, kind, kindLabel, lat, lng, line, topics }) => ({ id, name, kind, kindLabel, lat, lng, line: line || null, topics: (topics || []).map(({ key, title, href, subjectName }) => ({ key, title, href, subjectName })) }));
    return (
      <Page width="wide" color={st.color}>
        <PageHead icon={<SubjectIcon slug={st.slug} size={64} />} title="India, one layer at a time" lead={<>Build the map like tracing paper: first the mountains and plateaus, then the rivers that run off them, then passes, protected areas, the coast and ports. Each layer is explained by the one under it: rivers follow the slope, cities follow the rivers, ports sit where the coast allows.</>} />
        <GeoMap map={map} places={slim} />
      </Page>
    );
  }
  if (slug === 'environment' || slug === 'science-tech') {
    const data = await loadChains(slug);
    if (!data || !data.rows.length) notFound();
    const st = subjectStyle(slug);
    const env = slug === 'environment';
    return (
      <Page width="wide" color={st.color}>
        <PageHead icon={<SubjectIcon slug={st.slug} size={64} />} title={env ? 'Every environment topic is one chain' : 'Every technology hangs on a tree'} lead={<>{env ? 'A pressure (emissions, habitat loss, pollution) causes an impact, and the impact led to a response: a law, a treaty, a body or a protected area. Learn the chain first; a treaty then has a reason to exist, and its year and place stick.' : 'Each area grows from one basic idea at the root. Technologies are the branches, and missions and products in the news are the leaves. When something new is in the news, ask: which branch is it on, what does it do, who made it?'}</>} />
        <ChainBoard data={data} kind={env ? 'chain' : 'tree'} />
      </Page>
    );
  }
  if (!FILES[slug]) notFound();
  const map = JSON.parse(await fs.readFile(path.join(process.cwd(), 'data', FILES[slug]), 'utf8'));
  const all = await loadAll();
  const subj = all.subjects.find(s => s.slug === slug);
  const titles = Object.fromEntries((subj?.topics || []).map(t => [t.id, { title: t.title, written: t.written }]));
  const st = subjectStyle(slug);
  if (slug === 'economy') return (
    <Page width="wide" color={st.color}>
      <PageHead icon={<SubjectIcon slug={st.slug} size={64} />} title="The economy as one machine" lead={<>{map.intro}</>} />
      <EconomyMachine map={map} titles={titles} slug={slug} />
    </Page>
  );
  return (
    <Page width="wide" color={st.color}>
      <PageHead icon={<SubjectIcon slug={st.slug} size={64} />} title="The Constitution as one building" lead={<>{map.intro}</>} />
      <PolityMap map={map} titles={titles} slug={slug} />
    </Page>
  );
}
