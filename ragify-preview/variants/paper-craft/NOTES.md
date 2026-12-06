# Paper craft direction: How it works and Present

The story scene is the hero's cream sheet (stacked paper shadows, red dashed fold lines, yellow citation tags, serif
headings) with twelve persistent passage slips on it. The slips are created once per language and never replaced:
each stage gives every slip a pose (position, width, hinge angle, fold, open), and the frame mixes the previous
stage's pose into the current one by `local`, so scrolling scrubs every fold forwards and backwards and Present plays
it on the step clock. Props around the slips (document tags, topic rings, folders, entity tags, threads, question
sheet, answer sheet) are rebuilt when the stage changes and fade or hinge in with `local`. Only worked-example data
is used (`example(lang)`, `GRAPH`, `PATH`, `RERANK`, labelled as the example's reranker scores). The example
chunker does not overlap passages and the scene shows none.

## Motion language: folding

Every change is a fold. Each slip's top edge is a red dashed passage boundary; a slip's lower half hinges shut
(rotateX) to make it half height, and a slip's sentence hinges open only where the sentence is the point.

- 0: three folded sheets (accordion panels at a steep hinge angle) under their document names.
- 1: the sheets settle and open part way, showing extracted text lines; note: text extracted, scanned pages use OCR.
- 2: the PDF unfolds panel by panel on its dashed fold lines; each panel becomes a slip labelled `#n p.x`; the
  contract and handbook unfold the same way; passage #2 is shown with its sentence in a yellow callout.
- 3: every slip folds to half height in place, then the slips travel into three topic piles (cluster names), with one
  example vector ticket.
- 4: the slips slide into the vector-index folder; the keyword folder holds a BM25 card with three real terms and the
  passages that contain them.
- 5: the six passages that state facts line up; red crease threads link them to the five entity tags; ink threads
  carry the four relation names; the other six slips fold away into a stack.
- 6: the question sheet unfolds (two hinged panels: the question, then its vector); a red pin marks where it lands
  next to the delivery pile.
- 7: the five hybrid candidates lift off their piles, then line up in rank-fusion order with their rank; strips show
  the meaning and keyword rankings.
- 8: slip #7 leaves the contract pile, travels along `PATH` (Porto warehouse, Nortrans, Clause 7) and unfolds with
  its sentence, marked as found through the graph.
- 9: the six candidates file into the example reranker order with their scores; the clause folds shut; the three
  below the dashed rule fold away (tilted, faded) under DROP.
- 10: the answer sheet appears with [1][2][3]; the three kept slips unfold beneath it showing their sentences, each
  tagged with its citation number.

Text in the scene is 12 px or more on desktop and 11 px or more on phones; full sentences are 15 px (14 px on phones).
Reduced motion: no transitions or animations; each step renders its finished pose. Present uses the same sheet
full-bleed beside a large caption, with count, EN/FR, previous, next and exit in the bar.

## Verified

Acceptance runs (desktop 1440x900 and mobile 390x844): all scroll stages, Present keys and buttons, FR while
presenting, focus visibility, reduced-motion stills, no console errors, no horizontal overflow. Mid-step frames for
steps 2, 3, 8 and 9 were checked on desktop to confirm the hinges and travel are visible.

## Not verified

Touch gestures on a real phone, Safari and Firefox rendering of the nested 3D hinges (`rotateX` with perspective),
screen-reader output beyond the existing `role="img"` label, and widths between 651 and 900 px. While slips travel
to the stack mid-step, some briefly cross each other; the finished state of every step has no overlapping text.
