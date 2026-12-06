# Vasari shelf variant

## Taken from the template
- Warm paper background, centred brand mark at the top, catalogue mood.
- A full-width row of tall narrow spines, each with a vertical title and a small emblem.
- One item pulled out and shown face-on in the centre, larger, with its title and a one-line caption under the shelf.
- Small left/right arrows and a row of small filter tabs above the shelf.

## Adapted to RAGIFY
- Spines are documents in the library (the ten document titles already in `i18n.mjs`, `cover.1`..`cover.10`).
  Unnamed, faded spines at both ends fill the row.
- The emblem shows the file type (PDF, DOCX, MD, TXT); the filter tabs are All, Cited and those four types.
- The featured document is the one an answer cites. The question, the cited passages, their citation numbers and
  pages come from the worked example in `js/story.mjs` (`example(lang)`), so the hero and the scroll story tell the
  same example in both languages. Cited spines carry a highlighter tab; documents the example answer does not cite
  say so in the caption.
- Story step buttons are drawn as small spines; the current step stands taller in coral.
- Retrieval modes are set as a numbered catalogue index; the closing call to action has a small shelf drawing.
- Arrow keys move between documents when focus is on the shelf. Reduced motion: no rise-in, no slide, no hover lift.

## How it works: spine pull-out (p14)
The shared canvas is replaced by a DOM/SVG scene in `variant.mjs` (`initShelfStory`), driven by the shared controller
(`initStory(el, { render, resize })`). The scene is one bay of the bookcase. Everything is a function of
`T = stage + local`, so scrolling scrubs both ways, Present plays each step on its clock, and reduced motion shows each
step's finished still. Only transform and opacity change per frame. Values come from `example(lang)`, `GRAPH`, `PATH`
and `RERANK`. Two scene geometries: wide (1000x628 units) and tall (380x672) for portrait/narrow bays.
- 0 Intro: the three documents lie in a stack, "Your documents".
- 1 Upload: the books stand on the shelf; the PDF is pulled out, turned face-on and opened; an OCR line reads its text (grey to ink), badge scan -> OCR.
- 2 Split: each book splits into four thin passage spines (#n, page); passage #2 is pulled out and opened to its marked text with document and page.
- 3 Embed: a barcode band (vector, illustrative stripes, no values) appears on every spine; topic plaques on the plank; callout "#2 [0.12, -0.48, 0.91, ...] 2,048 numbers".
- 4 Index: index cards fly from each spine into the vector-index drawer; the keyword-index (BM25) drawer lists each term with its passages.
- 5 Link: entity tags hang above the shelf, relations labelled, dashed threads to the spines that state them.
- 6 Ask: the question slip slides in with its own vector band; the graph dims.
- 7 Search: hybrid candidates are pulled part-way out, blue tab = meaning, amber tab = keywords, chip = fused rank 1..5.
- 8 Expand: green path #2 -> Porto warehouse -> Nortrans -> Clause 7 -> #7; spine #7 is pulled out as candidate 6.
- 9 Rerank: chips turn into the example's reranker scores; the three kept are pulled further, the rest pushed back; ledger "Reranker scores in this example" marks kept/dropped.
- 10 Answer: the three kept spines leave the shelf (gaps stay), turn face-on and open to their marked passages, each with its [n]; the answer above carries the same [n].

Present: the bay fills the screen, the step spines stand on a plank across the top, the caption is a catalogue card at
the bottom, the count is a spine label next to prev/next/exit; the EN/FR switch stays visible (top-right; bottom-left on phones).
The Present button now also shows on phones.

## Unfinished / limits
- Checked in headless Chrome at 1440x900 and 390x844 only (scroll steps 0..10, Present keys and buttons, FR while presenting, reduced motion, focus). Not checked on real touch devices, Safari or Firefox, or with real full screen (headless refuses it; the fixed layout is used).
- No citation threads from the answer to the open books: the [n] chips are the link (threads crossed each other in the wide layout).
- The wide scene keeps its width ratio, so tall desktop bays leave empty space above the answer area.
- Spine titles are truncated with an ellipsis when a translated title is longer than the spine.
