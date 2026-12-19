// One id per chapter section, used by the section itself and every link to it.
// "Mains angle (GS3: ...)" always gets the fixed id s-mains-angle, so subject-page links can jump to it.
export const secId = name => (/^mains angle\b/i.test(name) ? 's-mains-angle' : 's-' + String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
