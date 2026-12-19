import Link from 'next/link';
import { Page, PageHead } from '../components/ui';
import { Icon } from '../components/Icon';

export const metadata = { title: 'Page not found', robots: { index: false } };

// One 404 for both sites: a short line, a search box (plain GET form, works without JS) and the two main ways back.
export default function NotFound() {
  return (
    <Page className="nf">
      <PageHead icon={<Icon name="compass" size={30} />} title="This page isn't here" lead="It may have moved, or the link has a typo. Search for the topic, or go back to your plan." />
      <form className="nf-search" action="/search" method="get" role="search">
        <label className="sr-only" htmlFor="nf-q">Search topics</label>
        <input id="nf-q" className="inp" name="q" placeholder="Search a topic" autoComplete="off" />
        <button className="btn primary" type="submit"><Icon name="search" /> Search</button>
      </form>
      <div className="nf-links">
        <Link className="btn" href="/"><Icon name="home" /> Today</Link>
        <Link className="btn" href="/subjects"><Icon name="learn" /> Subjects</Link>
      </div>
    </Page>
  );
}
