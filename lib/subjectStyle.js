// Colour + emoji per subject, so each subject is recognisable at a glance.
const MAP = {
  polity: ['⚖️', '#1d4ed8'],
  'modern-history': ['📜', '#c2410c'],
  economy: ['📈', '#047857'],
  environment: ['🌿', '#4d7c0f'],
  geography: ['🗺️', '#0369a1'],
  'science-tech': ['🚀', '#155e75'],
  'ancient-history': ['🏺', '#b45309'],
  'medieval-history': ['🏰', '#92400e'],
  'art-culture': ['🎨', '#be185d'],
  'international-relations': ['🌐', '#0f766e'],
  society: ['👥', '#64748b'],
  csat: ['🧮', '#0e7490'],
  'gs4-ethics': ['🧭', '#9a3412'],
  essay: ['✍️', '#a16207'],
  governance: ['🏛️', '#334155'],
  'social-justice': ['🤝', '#b91c1c'],
  gs1: ['⏳', '#7c2d12'],
  gs2: ['🏛️', '#3730a3'],
  gs3: ['⚙️', '#166534'],
};
// color is a theme-aware token (app/design/tokens.css lifts it for dark and night); hex is the raw light colour.
export function subjectStyle(slug) {
  const [emoji, hex] = MAP[slug] || ['📘', '#a16207'];
  return { slug, emoji, color: `var(--sc-${MAP[slug] ? slug : 'default'})`, hex };
}
