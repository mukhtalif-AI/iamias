# Design engine

Every page is built from one set of tokens and a few building blocks. Fix a look in the engine, and every page that uses it changes.

| Layer | File | What lives there |
|---|---|---|
| Tokens | `app/design/tokens.css` | The only place for colours, fonts, type scale (`--t-*`), space scale (`--s-*`), radii, shadows and motion, for the light, dark and night themes. Subject colour: set `--sc` (from `subjectStyle()`), and `--sc-soft`, `--sc-line` and `--sc-ink` follow. |
| Primitives | `components/ui.js` + `app/design/ui.css` | `Page`, `PageHead`, `Section`, `Grid`, `Split`, `Stack`, `Row`, `Card`, `Panel`, `List` + `Item`, `Stat(s)`, `Badge`, `PriorityTag`, `Tabs`. |
| Pictures | component CSS in `globals.css` | Only for things that are truly one of a kind: maps, the money machine, timelines, the story board. They still use tokens. |

## Rules
1. A page is `Page > PageHead > Section…` (with `Split` when it has a side column). No page invents its own header, card or list.
2. No hex colours, px font sizes or ad-hoc spacing outside `tokens.css`. Use `var(--…)`.
3. If a page needs something the primitives don't give, extend the primitive (a prop or a variant) so other pages get it too.
4. Mobile changes go only inside `@media (max-width: 700px)`. Desktop must not move.
5. One accent (teal). Subject colour is for identity (icon tile, stripe, badges), never for body text blocks.

## Check
`node scripts/check-design.mjs` lists which pages are on the engine, and counts one-off styling (hex colours, px font sizes and inline styles outside the engine) per file. Run it after a UI change. The numbers should only go down.

Diagram labels have their own check: `node scripts/check-diagrams.mjs` (see ENGINES.md).

## Migration status
Run the check to get the current list. Pages move onto the engine one by one, starting with the subject page (v.39).

## Before every release

- `node scripts/check-layout.mjs http://localhost:3100` — every page at 320–2560 px and at 125% / 150% zoom. It fails on a page wider than the window or a button/link cut off. Must say "Layout clean".
- Public build too: `node scripts/check-layout.mjs http://localhost:3300 --pages /,/account,/support,/upsc-preparation,/settings` (the sign-in card with the Google button must not clip).
- `node scripts/check-wrap.mjs http://localhost:3100` — every wrapped line in rows, lists, timelines, callouts, puzzle cards starts at the same edge as its first line (no hanging-indent maths: use a label column + text column grid). Must say "Wrap clean".
- `node scripts/check-boards.mjs http://localhost:3100` — every drawing (svg/canvas) on 24 pages at 360, 390 and 1440 px must fit the screen without a sideways swipe, show at least 3 drawn shapes in view (no blank boards), and no text anywhere may be under 10.5px. Must say "Boards clean".
- `node scripts/check-textsize.mjs http://localhost:3100` — the header Display button (44px on phones) opens Theme, Text size and a Settings link on phone and PC; the biggest size grows the text and survives a refresh; with a saved size of 1.3, 23 pages show their main text at least 1.2x. Must say "Text size clean". Also run `node scripts/check-layout.mjs <base> --textsize 1.3` (must say "Layout clean").
- `node scripts/check-copy.mjs http://localhost:3100` — site copy (page intros, empty states, hints, source notes, footer) may be at most 2 lines on a 390px phone (user: the site "talks too much"). Reading content is skipped. Must say "Copy clean".
- Text size rule: every CSS font-size is in rem (the root scales with the reader's text size). px only for svg text inside drawings and the phone tab bar; the header is zoomed back to normal size on purpose.

## Mobile-first rule for boards and diagrams
A big drawing (machine, building, map, timeline, tree) must ship its own phone layout in the same component: either a viewBox that fits 360px with readable labels, or a list version shown at <=700px (see EconomyMachine `.em-phone`, EraExplorer `.ex-list`). Never a fixed-width canvas inside a sideways scroller. Overlay arrows that cross boxes are hidden on phones; the same links must be listed as text.
- `node scripts/check-contents.mjs http://localhost:3100` — clicks every Contents link and in-page #link on 21 pages at 1440 and 390 px; each must land on its target. Must say "Contents clean".
- `node scripts/check-tabbar.mjs http://localhost:3100` — the phone bottom bar must be the same 4 tabs, same order, on every page. Must say "Tab bar clean".
- `node scripts/check-diagrams.mjs` — diagram labels.
- `node scripts/check-design.mjs` — one-off styling count should not grow.
- Header rule: the daily links (Dashboard, Learn, Practice) stay; anything else goes under "More" (components/NavLinks.js). Don't add header items without re-running the layout check.

- Keep public/googleb9a1d4ad3f79f29a.html in every release (Google Search Console verification for the public site).
