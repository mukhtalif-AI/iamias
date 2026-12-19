'use client';
// Owner dashboard (PC site only, http://localhost:3000/owner). Data comes from /api/owner, which answers
// only on this PC and asks the database with the owner key kept in a file on the PC (supabase/owner.sql).
// No service key exists in this code and nothing here is in the public build.
import { useCallback, useEffect, useState } from 'react';
import { Page, PageHead, Section, Grid, Panel, Stat, Stats, Tabs, Badge } from './ui';
import { Icon } from './Icon';

const n = v => (v == null ? '–' : Number(v).toLocaleString('en-IN'));
const secs = v => (v == null ? '–' : v >= 60 ? `${Math.floor(v / 60)}m ${Math.round(v % 60)}s` : `${Math.round(v)}s`);
const mb = b => `${(b / 1048576).toFixed(1)} MB`;
const when = t => (t ? new Date(t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '–');
const entries = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1]);
const PROVIDER = { email: 'Email code', google: 'Google' };
const LIVE = 'https://iamias.in';

// Horizontal bars: rows = [[label, value, extra?]]
function Bars({ rows, empty = 'Nothing yet.' }) {
  if (!rows?.length) return <p className="muted">{empty}</p>;
  const max = Math.max(...rows.map(r => r[1] || 0), 1);
  return (
    <ul className="own-bars">
      {rows.map(([label, v, extra], i) => (
        <li key={i}><span className="own-bar-l" title={String(label)}>{label}</span>
          <span className="own-bar"><i style={{ width: `${Math.max(2, (100 * (v || 0)) / max)}%` }} /></span>
          <span className="own-bar-v">{n(v)}{extra && <small> {extra}</small>}</span></li>
      ))}
    </ul>
  );
}
// Daily columns: days = [{ day, a, b }], a = main series, b = lighter second series
function Days({ days, a, b, la, lb }) {
  if (!days?.length) return null;
  const max = Math.max(...days.map(d => Math.max(d[a] || 0, b ? d[b] || 0 : 0)), 1);
  return (
    <figure className="own-days" aria-label={`${la} per day`}>
      <div className="own-days-cols">
        {days.map(d => (
          <div key={d.day} className="own-day" title={`${d.day}: ${la} ${d[a]}${b ? `, ${lb} ${d[b]}` : ''}`}>
            {b && <i className="b" style={{ height: `${(100 * (d[b] || 0)) / max}%` }} />}
            <i className="a" style={{ height: `${(100 * (d[a] || 0)) / max}%` }} />
          </div>
        ))}
      </div>
      <figcaption className="muted"><span className="own-key a" /> {la}{b && <> · <span className="own-key b" /> {lb}</>} · {days[0].day} to {days[days.length - 1].day}</figcaption>
    </figure>
  );
}
function Table({ cols, rows, empty = 'Nothing yet.' }) {
  if (!rows?.length) return <p className="muted">{empty}</p>;
  return (
    <div className="own-table"><table>
      <thead><tr>{cols.map(c => <th key={c[0]} className={c[2] ? 'num' : ''}>{c[1]}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{cols.map(c => <td key={c[0]} className={c[2] ? 'num' : ''}>{c[3] ? c[3](r[c[0]], r) : r[c[0]] ?? '–'}</td>)}</tr>)}</tbody>
    </table></div>
  );
}
function Funnel({ f }) {
  const top = f.steps[0]?.n || 0;
  return (
    <Panel title={f.name}>
      <ol className="own-funnel">
        {f.steps.map((s, i) => (
          <li key={i}><span>{s.label}</span><b>{n(s.n)}</b>
            <small className="muted">{i === 0 ? '' : top ? `${Math.round((100 * s.n) / top)}% of first step` : ''}</small></li>
        ))}
      </ol>
    </Panel>
  );
}

const VIEWS = [['overview', 'Overview'], ['visitors', 'Visitors'], ['study', 'Study'], ['people', 'People'], ['security', 'Security'], ['health', 'Health']];

export default function OwnerDashboard() {
  const [state, setState] = useState('loading'); // loading | setup | error | ready
  const [days, setDays] = useState(30);
  const [view, setView] = useState('overview');
  const [r, setR] = useState(null);
  const [sec, setSec] = useState(null);
  const [err, setErr] = useState('');
  const [ping, setPing] = useState(null);

  const load = useCallback(async d => {
    setState(s => (s === 'ready' ? s : 'loading'));
    try {
      const x = await fetch(`/api/owner?days=${d}`, { cache: 'no-store' });
      const j = await x.json();
      if (j.error === 'not-set-up') { setState('setup'); return; }
      if (!x.ok) { setErr(j.error || `Error ${x.status}`); setState('error'); return; }
      setR(j.report); setSec(j.security || []); setState('ready');
    } catch (e) { setErr(String(e.message || e)); setState('error'); }
  }, []);
  useEffect(() => { load(days); }, [days, load]);

  const checkSite = async () => {
    const t = async u => { const s = performance.now(); try { const x = await fetch(u, { cache: 'no-store', mode: 'no-cors' }); return { ok: x.ok || x.type === 'opaque', ms: Math.round(performance.now() - s) }; } catch { return { ok: false, ms: null }; } };
    setPing({ busy: true });
    const [home, api] = await Promise.all([t(`${LIVE}/`), t(`${LIVE}/api/warmup?keys=`)]);
    setPing({ home, api });
  };

  if (state === 'setup') return (
    <Page width="narrow"><PageHead icon={<Icon name="lock" size={30} />} title="Owner dashboard" lead="Not set up on this PC yet. Follow the steps in SETUP-STEPS.md (it needs D:\UPSC\_owner_setup\owner-pc.json and owner-setup.sql run once in the database)." actions={<button onClick={() => load(days)}>Try again</button>} /></Page>
  );
  if (state === 'error') return (
    <Page width="narrow"><PageHead title="Owner dashboard" lead="The report could not be loaded." /><p className="acct-err">{err}</p><button onClick={() => load(days)}>Try again</button></Page>
  );
  if (!r) return <Page width="narrow"><p className="muted">Loading the report…</p></Page>;

  const U = r.users, T = r.traffic, S = r.study, P = r.people, H = r.health;
  const dbPct = Math.round((100 * H.db_bytes) / H.db_limit_bytes);

  return (
    <Page width="wide">
      <PageHead icon={<Icon name="lock" size={30} />} kicker="Private · this PC only" title="Owner dashboard · iamias.in"
        lead={`${n(U.today)} new users today, ${n(U.total)} in total.`}
        meta={<><span>Updated {when(r.generated_at)}</span><span>Times in India time</span></>}
        actions={<><Tabs label="Period" value={String(days)} items={[7, 30, 90].map(d => ({ id: String(d), label: `${d} days`, onClick: () => setDays(d) }))} /><button onClick={() => load(days)}>Refresh</button></>} />
      <Tabs label="Dashboard section" value={view} items={VIEWS.map(([id, label]) => ({ id, label, onClick: () => setView(id) }))} />

      {view === 'overview' && <>
        <Section title="Accounts">
          <Stats>
            <Stat value={n(U.total)} label="Total users" sub={`${n(U.today)} new today`} />
            <Stat value={n(U.active_1)} label="Studied today" sub="signed-in students" />
            <Stat value={n(U.active_7)} label="Active this week" />
            <Stat value={n(U.active_30)} label="Active this month" />
          </Stats>
          <Days days={U.per_day} a="new" b="active" la="new users" lb="active students" />
        </Section>
        <Section title="Visitors" note={`last ${r.days} days, signed in or not`}>
          <Stats>
            <Stat value={n(T.visitors)} label="Visitors" />
            <Stat value={n(T.visits)} label="Visits" />
            <Stat value={n(T.page_views)} label="Pages viewed" />
            <Stat value={secs(T.avg_visit_seconds)} label="Average visit" />
          </Stats>
          <Days days={T.per_day} a="visitors" b="views" la="visitors" lb="pages viewed" />
        </Section>
        <Section title="Sign-in method"><Bars rows={entries(U.by_provider).map(([k, v]) => [PROVIDER[k] || k, v])} /></Section>
        <Section title="Where people drop off"><Grid min="260px">{r.funnels.map(f => <Funnel key={f.name} f={f} />)}</Grid></Section>
      </>}

      {view === 'visitors' && <>
        <Section title="Pages" note="time = visible time on the page; exit = last page of a visit">
          <Table cols={[['path', 'Page'], ['views', 'Views', 1, n], ['visitors', 'Visitors', 1, n], ['avg_seconds', 'Avg time', 1, secs], ['avg_scroll', 'Scrolled', 1, v => (v == null ? '–' : `${v}%`)], ['exit_pct', 'Left here', 1, v => `${v}%`]]} rows={T.pages} />
        </Section>
        <Grid min="320px">
          <Panel title="First page of a visit"><Table cols={[['path', 'Page'], ['visits', 'Visits', 1, n], ['bounce_pct', 'Left at once', 1, v => `${v}%`]]} rows={T.landing} /></Panel>
          <Panel title="Where they come from"><Bars rows={T.sources.map(s => [s.source, s.visits])} /></Panel>
        </Grid>
        <Section title="How they move" note="most common next page"><Table cols={[['from_path', 'From'], ['to_path', 'Then'], ['n', 'Times', 1, n]]} rows={T.flows} /></Section>
        <Section title="Where they are" note="city-level guess from the network, no IP addresses stored">
          <Grid min="320px">
            <Panel title="Places"><Table cols={[['city', 'City'], ['region', 'State'], ['country', 'Country'], ['visitors', 'Visitors', 1, n]]} rows={T.places} /></Panel>
            <Panel title="Countries"><Bars rows={entries(T.countries)} /></Panel>
          </Grid>
        </Section>
        <Section title="Devices">
          <Grid min="240px">
            <Panel title="Type"><Bars rows={entries(T.devices)} /></Panel>
            <Panel title="System"><Bars rows={entries(T.os)} /></Panel>
            <Panel title="Browser"><Bars rows={entries(T.browsers)} /></Panel>
          </Grid>
        </Section>
      </>}

      {view === 'study' && <>
        <Section title="What students study" note="signed-in students">
          <Stats>
            <Stat value={n(S.students_with_progress)} label="Students with progress" />
            <Stat value={n(S.placement_taken)} label="Took the level test" />
            <Stat value={S.xp?.median == null ? '–' : n(Math.round(S.xp.median))} label="Median XP" sub={S.xp?.max != null ? `top ${n(S.xp.max)}` : ''} />
          </Stats>
        </Section>
        <Section title="Subjects"><Table cols={[['subject', 'Subject'], ['students', 'Students', 1, n], ['chapters_started', 'Chapters opened', 1, n], ['chapters_passed', 'Chapters passed', 1, n]]} rows={S.subjects} /></Section>
        <Section title="Top chapters"><Table cols={[['chapter', 'Chapter', 0, v => <a href={`${LIVE}/topic/${v}`} target="_blank" rel="noreferrer">{v}</a>], ['started', 'Students', 1, n], ['passed', 'Passed', 1, n]]} rows={S.chapters} /></Section>
        <Grid min="320px">
          <Panel title="Chapters with most weak spots"><Table cols={[['title', 'Chapter'], ['spots', 'Weak spots', 1, n], ['students', 'Students', 1, n]]} rows={S.weak_chapters} /></Panel>
          <Panel title="Points students get wrong most"><Table cols={[['concept', 'Point'], ['students', 'Students', 1, n]]} rows={S.weak_concepts} /></Panel>
        </Grid>
        <Section title="Quiz results" note={`last ${r.days} days, all visitors`}><Table cols={[['chapter', 'Chapter'], ['n', 'Quizzes', 1, n], ['avg_pct', 'Average score', 1, v => (v == null ? '–' : `${v}%`)]]} rows={r.quizzes} /></Section>
      </>}

      {view === 'people' && <>
        <Section title="Gender" note="totals only, from the optional question">
          <Grid min="240px">
            <Panel title="Accounts"><Bars rows={entries(P.gender_accounts)} /></Panel>
            <Panel title="Visitors"><Bars rows={entries(P.gender_visitors)} /></Panel>
          </Grid>
        </Section>
      </>}

      {view === 'security' && <>
        <Section title="Security log" note="sign-ins, sign-ups, failed codes and owner visits, with IP; kept 180 days">
          <Stats><Stat value={n(H.failed_signins_24h)} label="Failed sign-ins" sub="last 24 hours" /><Stat value={n(H.security_rows)} label="Log entries" /></Stats>
          <Table cols={[['at', 'When', 0, when], ['kind', 'What', 0, v => <Badge tone={/failed/.test(v) ? 'must' : v === 'owner_view' ? 'quiet' : 'ok'}>{v.replace('_', ' ')}</Badge>], ['account', 'Account'], ['ip', 'IP'], ['device', 'Browser']]} rows={sec} empty="No entries yet." />
        </Section>
      </>}

      {view === 'health' && <>
        <Section title="Database">
          <Stats>
            <Stat value={`${dbPct}%`} label="Space used" sub={`${mb(H.db_bytes)} of ${mb(H.db_limit_bytes)} free plan`} />
            <Stat value={n(H.user_kv_rows)} label="Study records" sub={mb(H.user_kv_bytes)} />
            <Stat value={n(H.events_rows)} label="Visitor events" sub={`last at ${when(H.events_last)}`} />
          </Stats>
          {dbPct >= 70 && <p className="acct-err">The database is over 70% full. Time to clean up old events or move to a paid plan.</p>}
          <p className="muted">Daily summary email last sent: {H.last_email ? when(H.last_email) : 'not yet'}.</p>
        </Section>
        <Section title="Site check" actions={<button onClick={checkSite}>Check now</button>}>
          {!ping ? <p className="muted">Press “Check now” to time iamias.in’s home page and a server function from this PC.</p>
            : ping.busy ? <p className="muted">Checking…</p>
            : <Stats>
                <Stat value={ping.home.ok ? `${ping.home.ms} ms` : 'Down'} label="Home page" />
                <Stat value={ping.api.ok ? `${ping.api.ms} ms` : 'Down'} label="Server function" />
              </Stats>}
        </Section>
      </>}
    </Page>
  );
}
