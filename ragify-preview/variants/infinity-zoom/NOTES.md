# Infinity zoom

Motion language: one camera over one dark world, in the hero's navy field with its concentric rings. Each step
moves the camera to a new framing (centre plus scale, scale interpolated geometrically, eased by the controller's
`local`), so going between levels is a real scale change: the rings rush outward when it zooms in and pull inward
when it zooms out. Twelve persistent passage objects change shape and position in the same world (line in a page,
chip, point, ranked row, cited card). Labels sit on world points at reading size (12-17 px), never scaled with the
world; callout cards sit beside the lens. The scene is masked out from under the caption and step buttons and is
full-bleed everywhere else. Present uses the same lens full screen with a larger caption and a pill control bar.

0. Corpus: the camera frames the three documents (kind and file name) inside the rings.
1. Upload: zoom into the PDF; text lines appear in every document, a scan bar crosses the PDF (OCR note).
2. Split: zoom closer; the four lines become chips tagged `#n p.x`; passage #2 is outlined and its sentence, document and page appear in a callout.
3. Embed: pull back to the passage field; the twelve chips shrink to points at the example's positions, grouped by topic, with the example vector.
4. Index: pull back further; nearest-neighbour links form the vector index; a BM25 panel lists the example keywords with posting dots.
5. Link: the five entities appear with their relations; dashed lines tie each entity to the passages that state it.
6. Ask: the question point enters at the example's query position and the camera zooms to it; the question and its vector sit in a callout.
7. Search: the search radius grows; dense hits glow, keyword hits get a ring; the callout shows meaning, keywords and the fused list (`data.hybrid`).
8. Expand: the camera rides `PATH` node by node (passage #2, Porto warehouse, Nortrans, Clause 7) to passage #7; the path draws in and the clause appears in full.
9. Rerank: pull back; the six candidates line up in fusion order, then reorder by the example's reranker scores (`RERANK`); the bottom three step aside and dim.
10. Answer: zoom far out; the world shrinks behind the answer, and the three kept passages fly into cited cards, each joined to its numbered citation.

Reduced motion: no camera travel or transitions; each step renders its finished framing (`local` ~1); no infinite
animations. On narrow screens, step 5 drops the four relation labels (lines stay) so they do not cover entity names.

Verified with the acceptance script at 1440x900 and 390x844 (scroll steps 0-10, Present keys and buttons, FR while
presenting, reduced-motion stills, focus visibility, no console errors, no horizontal scroll). Not verified: Safari
and Firefox (the scene mask uses `mask-composite: intersect`), real touch devices, and screen-reader output beyond
the stage's `role="img"` label.
