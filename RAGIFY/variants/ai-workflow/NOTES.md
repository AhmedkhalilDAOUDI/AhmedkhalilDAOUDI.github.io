# Workflow swimlane direction

A technical swimlane traces one worked question through five explicit pipeline stages: Documents, Indexing,
Question, Retrieval, Answer. The scene is the hero's dark "evidence trace" panel (pale teal page, offset
shadow, orange accent).

## Motion language
- Five horizontal lanes. The active lane opens up and the others narrow; an orange playhead (left bar, band
  and a progress line driven by the step's `local`) travels from lane to lane.
- One persistent set of objects keeps its identity in every step: 3 document blocks, 12 passage tokens
  (`#n p.x`), the question token and the citations [1][2][3]. Each position is a function of
  (stage, local): the scene eases from the previous stage's layout to the current one, so scrolling scrubs
  both ways and Present plays each step on the controller's clock. No timers of its own.
- Full sentences appear only in three callouts: step 2 (one passage), step 8 (the clause), step 10 (answer).
- Reduced motion: `local` is treated as 1, so every step shows its finished layout; no infinite animations.

## Steps
- 0: faint documents, the question in its lane, [1][2][3] waiting at the end of the Answer lane.
- 1: the three documents slide into the Documents lane; a scan line passes over the PDF, OCR tag appears.
- 2: each document splits into 4 passage tokens under its header; passage #2 is zoomed with its sentence.
- 3: the tokens drop into the Indexing lane and gather in three topic clusters; vector example chip.
- 4: the tokens line up in the vector index slot; the BM25 keyword slot shows terms and hit counts.
- 5: the knowledge-graph slot opens: entities, relations, dashed lines to the passages that state them.
- 6: the question token enters the Question lane; its vector and a dashed line to the same vector space.
- 7: the question drops to Retrieval (as its search terms); the 5 fused candidates move down in rank-fusion
  order, ringed for meaning and underlined for keywords.
- 8: the graph path #2 -> Porto warehouse -> Nortrans -> Clause 7 lights; passage #7 travels from the graph
  slot down into the list; the clause sentence is shown.
- 9: the example's reranker scores appear as bars; the list reorders; the bottom three dim behind a kept line.
- 10: the three kept tokens move to the Answer lane and attach to [1][2][3] beside their answer sentences.

## Phones
Lane labels become a small tag on each lane; the indexing slots stack; the retrieval list splits into two
columns when the lane is short; squeezed graph/keyword slots drop labels that no longer fit.

## Verified / not verified
Verified with the acceptance script at 1440x900 and 390x844 (scroll steps 0-10, Present keys and buttons,
FR while presenting, focus, reduced motion, no console errors) and by reading its contact sheets.
Not verified: touch gestures on a real phone, true full-screen API behaviour, screen reader output, and
widths between 640 and 800 px (the scene switches to the tall layout below 640 px of stage width).
