# Mission UPSC notes website

A local website that reads the notes in `UPSC_Calude` (the folder above this one) every time you open a page, so new notes show up as soon as they are saved. It never edits your notes.

## Start it
Double-click `start.bat`. It opens http://localhost:3000. Keep the black window open while you use the site; close it to stop.

The first start after an update builds the fast version of the site (a minute or two). After that it opens in seconds.

Or from a terminal in this folder: `npm install`, `npm run build`, `npm start`.

## What is inside
- **Dashboard**: countdown, level / XP / streak, today's mission, a consistency heatmap, subjects ordered by Prelims weightage.
- **Topic pages**: Read mode, and **Recall mode** where key terms and years become tap-to-reveal blanks and sections hide behind "recall first" covers. Rebuild-the-chain puzzle and a quick quiz on every note, plus a "How this connects" mini map.
- **Practice**: flashcards with spaced repetition (1, 3, 7, 14, 30 days), Chain builder, Fill the blanks. Every answer earns XP.
- **Map**: all topics and their "Connects to" links across subjects.
- **PYQs**: drop a question paper PDF into `05_PYQ` (or onto the page). Scanned papers are OCR'd in your browser, offline. Questions are saved to `05_PYQ/data/<paper>.json`; browse and filter them.
- **Search** (press `/`), **Library**, and **Backup progress** (progress lives in the browser).

## Writing notes so the site picks them up
- Prelims topics: `01_Prelims_GS/<subject>/NN-topic.md`, listed in `_data/subjects.json`.
- Causation chain: a numbered list with `**Why:**`, `**What:**`, `**Led to:**` labels, or lines like `A -> B -> C`.
- Past UPSC questions: one bullet per question; add `Answer: ...` to get a proper flashcard back side.
- Any line `front :: back` anywhere becomes an extra flashcard.
- **Bold** key terms and years become fill-the-blank questions and Recall-mode blanks.
- A `## Connects to` section with links like `[Inflation](../economy/02-inflation.md): why` draws the connection map.

To read notes from another folder: set `NOTES_DIR` before starting (e.g. `set NOTES_DIR=D:\UPSC\UPSC_Calude`).
