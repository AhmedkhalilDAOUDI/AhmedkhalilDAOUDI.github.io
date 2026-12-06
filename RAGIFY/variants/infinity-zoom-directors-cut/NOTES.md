# Infinity Zoom: Director's Cut

One world, one camera. The hero, How it works and Present all show the same world: a shelf of three volumes, the
opened PDF page, a band of passage cards, the meaning map, the keyword ledger, the graph and the candidate tray. The
hero is the establishing shot of that world; every step moves the same camera to the next landmark.

## Motion language
- A continuous camera over a single world (world units 2000 × 1400), eased with a cubic curve. Zooms interpolate
  the view width geometrically and move the centre in step with it, so a deep zoom keeps its target on screen.
- Twelve persistent passage objects change shape between steps: hidden in their volume, a card with its
  `#n · p. n` tab, a point on the meaning map, a row in the candidate tray.
- Rings centred on the cited sentence (passage #2, page 2 of the PDF) mark the destination from the first frame.
- The loop at the end: the answer exists at a scale where its citation [1] encloses the whole world. Step 10 pulls
  the camera out until the answer is readable, then dives through [1] back to the sentence on page 2.
- Labels and close-up panels are never scaled; they fade in only after the camera settles, so text does not move
  while it is being read. Lines use non-scaling strokes.

## Steps (landmark and purpose)
- 0 Shelf: the collection, three volumes; a gold ribbon marks page 2 of the PDF.
- 1 Opened document: the PDF cover swings open; a scan line passes page 2 and its text sharpens (OCR).
- 2 Passages: twelve labelled cards lift out of the documents; #2 is highlighted.
- 3 Meaning map: cards shrink to points, grouped by topic; an illustrative vector label on #2.
- 4 Two indexes: nearest-neighbour links on the map beside the keyword ledger (example row: routeone).
- 5 Graph: entities, relations and dashed provenance lines to the passages that state them.
- 6 Question: a point on the map; a close-up with the three searched words underlined.
- 7 Two searches, merged: radius on the map, keyword rows lit, then the merged rows enter the tray with the
  search that found them.
- 8 Graph hop: the camera rides #2 → Porto warehouse → Nortrans → Clause 7 → #7; #7 joins the tray, "via graph".
- 9 Rerank: rows reorder by the example scores; a cut line keeps three ("demo 3, real pipeline 8").
- 10 Answer: pull out to the world-scale answer, dive through [1] to the highlighted sentence; answer panel with
  sources.

## Writing
`copy.mjs` holds each step's title, 2–4 sentence body, in / what happens / out / why, one example and a "Go
deeper" paragraph, in English and French. Facts in "Go deeper" are the project's real settings (chunking 1,200 /
150, 40 candidates, RRF k = 60, graph seeds 5 and limit 10, 8 sources with up to 2 graph slots, the grounded
prompt and INSUFFICIENT_EVIDENCE). Demo passages and reranker scores are labelled illustrative. No benchmark
result is claimed. The "Go deeper" toggle (N in Present) shows the extra layer; the basic explanation never
depends on it. Below the story, the same ten steps are written out as a plain walkthrough.

## Verified
accept.mjs desktop 1440 × 900 and mobile 390 × 844 (scroll stages, Present entry/exit, next/back, End, Home,
FR while presenting, focus on the first 12 tab stops, reduced-motion stills, no console errors, no sign-in text,
Open workspace link), plus extra captures for the deep layer, presenter notes, the step 10 zoom and FR mobile.

## Not verified
Safari and Firefox, real touch devices, widths between 600 and 1100 px other than the breakpoints, screen readers
beyond the aria labels and live caption region.
