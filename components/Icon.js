// Drawn icons (lib/icons.js) instead of emoji. Server- and client-safe: no hooks.
import { subjectGlyph, UI_ICONS, MAP_GLYPHS } from '../lib/icons';
import { subjectStyle } from '../lib/subjectStyle';

// Subject thumbnail: drawing on a tile in the subject colour. size in px; num = chapter number badge.
export function SubjectIcon({ slug, size = 28, num, className = '', title }) {
  return (
    <span className={`sicon ${className}`} style={{ '--tile': subjectStyle(slug).hex, width: size, height: size }} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <svg viewBox="0 0 32 32" width={Math.round(size * 0.68)} height={Math.round(size * 0.68)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: subjectGlyph(slug) }} />
      {num != null && <b className="sicon-num">{num}</b>}
    </span>
  );
}

// Line icon for buttons and menus; takes the text colour.
export function Icon({ name, size = '1.15em', className = '', title }) {
  const map = MAP_GLYPHS[name];
  return (
    <svg className={`lico ${className}`} viewBox={map ? '0 0 32 32' : '0 0 24 24'} width={size} height={size} fill="none" stroke="currentColor" strokeWidth={map ? 2 : 1.8} strokeLinecap="round" strokeLinejoin="round" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} dangerouslySetInnerHTML={{ __html: map || UI_ICONS[name] || '' }} />
  );
}

