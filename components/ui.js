// DESIGN ENGINE · the building blocks every page is made from (styles in app/design/ui.css,
// values in app/design/tokens.css). No hooks here, so server and client pages can both use them.
// Rule: if a page needs a look these don't give, add or extend a primitive here, not a one-off class.
import Link from 'next/link';

const cx = (...a) => a.filter(Boolean).join(' ');
const scStyle = (color, style) => (color ? { '--sc': color, ...style } : style);

export function Page({ children, width, color, className }) {
  return <div className={cx('ui-page', width, className)} style={scStyle(color)}>{children}</div>;
}

// kicker (small line above), title, lead (one paragraph), meta (small facts), actions (buttons)
export function PageHead({ icon, kicker, title, lead, meta, actions, children }) {
  return (
    <header className={cx('ui-head', icon && 'with-icon')}>
      {icon && <span className="ui-icon" aria-hidden>{icon}</span>}
      {kicker && <div className="ui-kicker">{kicker}</div>}
      <h1>{title}</h1>
      {lead && <p className="ui-lead">{lead}</p>}
      {meta && <div className="ui-meta">{meta}</div>}
      {actions && <div className="ui-actions">{actions}</div>}
      {children}
    </header>
  );
}

export function Section({ id, title, note, actions, children, className }) {
  return (
    <section id={id} className={cx('ui-section', className)}>
      {(title || actions) && <header>{title && <h2>{title}</h2>}{note && <span className="ui-note">{note}</span>}{actions && <div className="ui-actions">{actions}</div>}</header>}
      {children}
    </section>
  );
}

export const Grid = ({ min, children, className }) => <div className={cx('ui-grid', className)} style={min ? { '--min': min } : undefined}>{children}</div>;
export const Split = ({ children, aside }) => <div className="ui-split"><div>{children}</div><aside>{aside}</aside></div>;
export const Stack = ({ gap, children, className }) => <div className={cx('ui-stack', className)} style={gap ? { '--gap': gap } : undefined}>{children}</div>;
export const Row = ({ gap, children, className }) => <div className={cx('ui-row', className)} style={gap ? { '--gap': gap } : undefined}>{children}</div>;

export function Card({ href, color, accent, title, sub, children, className, ...rest }) {
  const body = <>{title && <h3 className="ui-card-title">{title}</h3>}{sub && <p className="ui-card-sub">{sub}</p>}{children}</>;
  const cls = cx('ui-card', accent && 'accent', className);
  return href ? <Link href={href} className={cls} style={scStyle(color)} {...rest}>{body}</Link> : <div className={cls} style={scStyle(color)} {...rest}>{body}</div>;
}
export function Panel({ title, children, className, as: Tag = 'section' }) {
  return <Tag className={cx('ui-panel', className)}>{title && <h3>{title}</h3>}{children}</Tag>;
}

export const List = ({ children, ordered = true }) => (ordered ? <ol className="ui-list">{children}</ol> : <ul className="ui-list">{children}</ul>);
export function Item({ num, title, href, line, meta, aside, next, dim, className }) {
  return (
    <li className={cx('ui-item', next && 'is-next', dim && 'dim', className)}>
      <span className="ui-num">{num != null ? String(num).padStart(2, '0') : ''}</span>
      <div>
        {href ? <Link className="ui-item-title" href={href}>{title}</Link> : <span className="ui-item-title">{title}</span>}
        {line && <p className="ui-item-line">{line}</p>}
        {meta && <div className="ui-item-meta">{meta}</div>}
      </div>
      {aside && <div className="ui-item-aside">{aside}</div>}
    </li>
  );
}

export function Stat({ value, label, sub, href, visual }) {
  const body = <>{visual || <span className="ui-stat-v">{value}</span>}<span className="ui-stat-l"><b>{label}</b>{sub && <small>{sub}</small>}</span></>;
  return href ? <Link className="ui-stat" href={href}>{body}</Link> : <div className="ui-stat">{body}</div>;
}
export const Stats = ({ children }) => <div className="ui-stats">{children}</div>;

// tone: sc (subject colour) | must | good | ok | quiet | (none)
export const Badge = ({ tone, children, title }) => <span className={cx('ui-badge', tone)} title={title}>{children}</span>;
export const PRIORITY = { must: ['must', 'Must do'], good: ['good', 'Good to do'], low: ['quiet', 'Low'] };
export const PriorityTag = ({ p }) => { const x = PRIORITY[p]; return x ? <Badge tone={x[0]}>{x[1]}</Badge> : null; };

// items: [{ id, label, href? , onClick?, note? }]
export function Tabs({ items, value, label }) {
  return (
    <nav className="ui-tabs" aria-label={label}>
      {items.map(t => t.href
        ? <Link key={t.id} href={t.href} className={t.id === value ? 'on' : ''} aria-current={t.id === value ? 'page' : undefined}>{t.label}{t.note && <small>{t.note}</small>}</Link>
        : <button key={t.id} type="button" className={t.id === value ? 'on' : ''} aria-pressed={t.id === value} onClick={t.onClick}>{t.label}{t.note && <small>{t.note}</small>}</button>)}
    </nav>
  );
}
