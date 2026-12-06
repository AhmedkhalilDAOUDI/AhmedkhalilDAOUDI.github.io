# book-library-a

## Hero
Ported from the current main landing (`index.html` shelf section, shelf and cover styles from `css/style.css`, `js/shelf.mjs` for the pointer and scroll drift). Workspace markup removed; both "Open workspace" buttons are links to `/#workspace`. No sign-in.

## Motion language: open covers and pull tabs
The story is a DOM/SVG desk (`variant.mjs`) driven by the shared controller (`initStory(el, { render, resize })`). Every position and opacity is a function of `stage` and `local`, so scrolling scrubs both ways and Present plays each step on its clock. Covers are the hero's book covers, hinged on the left edge (rotateY). Passages are cards with page tabs; tabs carry each passage's identity through the whole story. All text and values come from `example(lang)`, `GRAPH`, `PATH`, `RERANK`, `QUERY`, `RADIUS`.

- 0 Intro: three closed books on the desk (Q3 operations report PDF, Supplier contract DOCX, Team handbook MD).
- 1 Upload: covers swing open; the pages show their text. The PDF is read by a scan line, its badge turns from "scan" to "OCR".
- 2 Split: each page's paragraphs get an edge and a page tab (#n, p.X), lift off and spread into cards; the books close and leave.
- 3 Embed: each card's text turns into a strip of bars ("[0.12, −0.48, 0.91, …]", "2,048 numbers"), then the card shrinks to a point at its place in the example's vector space; topic labels appear.
- 4 Index: a "Vector index" frame with each point linked to its two nearest neighbours; a keyword index card (BM25) lists each term with the tabs of the passages that contain it.
- 5 Link: entities appear with their types, relations are drawn and labelled, dashed lines tie each entity to the passages that state it.
- 6 Ask: a question slip types in, then drops a yellow point into the same space.
- 7 Search: a ring marks "nearest in meaning" and those tabs pull up (blue dot); keyword matches pull up (amber dot) and the searched words are underlined; tabs get their rank-fusion order (5 candidates).
- 8 Expand: a green path runs passage #2 -> Porto warehouse -> Nortrans -> Clause 7 -> passage #7, whose tab is pulled up higher, in green, from the other book ("Graph adds 1: 6 candidates").
- 9 Rerank: the six candidates leave the space as full cards, line up in fusion order, then reorder by the example's reranker scores (labelled "Reranker scores in this example"); a dashed cut keeps three, the others slide aside and fade.
- 10 Answer: three books reappear and their covers reopen; each kept card goes back into its book at its page (#2 p.2, #6 p.2, #7 p.4); the answer is written sentence by sentence, and as each citation appears its passage is highlighted and its tab shows [1], [2] or [3].

Present: an open book on a dark desk; the caption is the left page (serif title), the scene the right page, step buttons are page tabs (the current one pulled up, in marker yellow), with prev/next/exit, count and an EN/FR switch at the foot of the left page. On phones the caption page sits above the scene and the controls below.

Reduced motion: no scroll track; the step tabs pick a step and the desk shows that step's finished state (no transitions).

Mobile: a separate portrait desk layout (same states, rearranged) so text stays legible at 390 px.

## Verified (headless Chrome, served at 127.0.0.1:8768)
Desktop 1440x900 and mobile 390x844: hero, steps 0-10 by scroll, Present enter / next and back by buttons and arrow keys / Home / End / Escape, count updates, FR switch while presenting, reduced motion steps 1-10, FR scroll steps, step-button focus ring, no console errors, no horizontal scroll. `node --test RAG/CODE/frontend/tests/` passes.

## Not verified / known limits
- Real full-screen API (headless refuses it; the fixed layout fills the window) and touch input on a real phone.
- Other browsers than Chrome; widths other than 1440 and 390 were not screenshotted.
- On a 390 px phone in French, the longest passage overflows its card by about a line during step 9.
- The vector bars are a picture of "a list of numbers" (labelled as such), not real embedding values.
