# Engines map

The site is a set of engines. Each kind of problem is fixed in one file, and pages only call engines.
Every engine has rules (a validator) and a sweep, so a bad note or bad question is dropped or flagged instead of shown.

| Engine | File | Owns | Validator / sweep |
|---|---|---|---|
| Note reader | `lib/noteReader.js` | Reading every note format (classic and story): front matter, sections, scenes, format detection | `checkNote()`; whole folder: `lib/noteCheck.js`, `/checker` page, `node scripts/check-notes.mjs <notes root>` |
| Question engine | `lib/questionEngine.js` | Every generated question: fill-the-blank, quick quiz, lesson checks, warm-ups, weak-spot re-asks, key points for typed answers | `goodAnswer()`, `okDistractor()`, `audit()` (rejections with reasons) |
| Timeline engine | `lib/timelineEngine.js` | Front-matter `arc:` + `events:` -> timelines, era pages, "you are here" rail, recap-in-order, order puzzles | `validateEvents()`, `standaloneLabel()` |
| Board engine | `lib/boardEngine.js` (+ `lib/boardRules.js`, `lib/sceneVisuals.js`, `lib/visMatch.js`) | Story boards, the side-board picture per subject (polity building, money machine, chapter timeline, chain/concept tree, idea route) lit by scene and paragraph, causation chains, chain puzzles, big-picture views, places on maps | `validateChain()`, `validateBoard()` |
| Placement engine | `lib/placementEngine.js` (+ `lib/placementStore.js`) | The placement test: picks one checked question per chapter (UPSC-asked callouts first), marks +1 / -1/3 / 0, level per subject | pure `scorePlacement()`, `levelOf()` |
| Progress engine | `lib/progressEngine.js` (browser) | Studied/passed state, XP, flashcards, weak spots, force-finish locks, device sync (`_data/progress.json`) | `auditProgress()`; "finished" = `isPassed()` |
| Mentor engine | `lib/mentorEngine.js` | What to study today: weak spots due -> revise -> next new chapter, pace to finish 45 days before Prelims | pure `planToday()` (takes the placement result: weak subjects first, known chapters become "prove it" checks), `warmUpFrom()` |

## Rules worth knowing

- Notes are never edited by the site. The checker only reports.
- Questions only come from a real fact: a **bold** span or a year inside one complete sentence (or a "UPSC asked" callout with a question and its answer). Wrong options are the same kind of fact (year, date, person, organisation, name, number, phrase), from the same scene, then chapter, then subject. Anything that fails is dropped.
- Never asked: table rows, cross-reference lines (→, "see"), fragments (lowercase start, under 50 characters, list pieces), a blank that is a line's label, a year inside a range, unbolded years (except "**Name** (1928)") or sentences with 3+ years, comma lists, mnemonics, short common words, sentences that start with a pronoun, facts about the exam itself. Ethics, essay and CSAT chapters ask only named things.
- Timelines and order puzzles read only the curated `events:` list. No list means no timeline.
- A chapter is finished only after its lesson check is passed.
- Phone layout changes live only inside `@media (max-width: 700px)`; the PC look must not change.

## Still inside `lib/notes.js` (to move later)

Loading subjects and topics, the library, search, the connection graph, era assembly (`loadEra`) and chapter puzzles (`chapterPuzzles`) still live in `lib/notes.js`. They already call the engines above for parsing, questions and events.

## For the content threads

Run the checker after writing or changing notes:

```
node scripts/check-notes.mjs "D:\UPSC\UPSC_Calude"
node scripts/check-notes.mjs "D:\UPSC\UPSC_Calude" --file 01_Prelims_GS/polity/00-making-of-constitution-preamble.md
node scripts/check-notes.mjs "D:\UPSC\UPSC_Calude" --json
```

Run it from the website release folder (`website\_releases\<version>`). It exits with code 1 when any note has an error.

## Diagram labels (v.35)
- `lib/labelPlace.js`: one placer for every SVG label (edge labels beside their line, point labels around pins, halo box via `components/SvgLabel.js`, drop rather than overlap). `lib/machineLayout.js` = money-machine geometry (pairs bow apart, `via: "right"` routes round the outside).
- Check: `node scripts/check-diagrams.mjs http://localhost:3000` (needs Chrome/Edge with `--remote-debugging-port=9222`); in-page rules in `scripts/diagram-audit.js`: text under 10.5px, label overlaps, a line drawn across words, contrast under 4.5:1. Desktop and 390px.

## Doubts (v.35)
- `lib/doubts.js` + `/api/doubts`: saved in `UPSC_Calude/_data/doubts.json` (format at the top of lib/doubts.js). A to-clear-later list: the user clears doubts themselves (status "cleared", optional `my_note`). Nobody answers them.
- `components/Doubts.js`: one-tap save from the selection bar, "Ask a doubt" under each scene, chapter-end nudge, /doubts list with the framed Google/YouTube search (`frameQuery`, no AI). Search lives only on /doubts so reading isn't interrupted.

## Question bank (v48)
`lib/questionBank.js` reads hand-written UPSC-style questions from `data/qbank/<subject>.json` (shipped) and `NOTES_DIR/_data/qbank/<subject>.json` (live on the PC, wins by id). Item: `{id, chapter, stem, statements?, options[4], answer, why, upsc?}`. The level test uses only bank questions where a chapter has one; chapter quizzes put bank questions first. Generated cards must pass `strictProblem()` in the question engine (same-type facts only: year, date, person, body, Article, amendment, number; no lists, fragments or broken brackets).
