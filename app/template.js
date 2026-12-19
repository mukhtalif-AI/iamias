// Re-mounts on every page change (layout does not), so each new page slides in gently.
// User: "Navigation animation". Opacity/transform only (cheap on low-end phones), 200ms,
// and off when the phone asks for reduced motion (globals.css).
export default function Template({ children }) {
  return <div className="pagein">{children}</div>;
}
