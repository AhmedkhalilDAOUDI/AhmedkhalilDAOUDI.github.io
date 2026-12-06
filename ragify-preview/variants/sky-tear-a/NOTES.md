# sky-tear-a

## Taken from the template
- Top half is a bright blue sky with soft white clouds. The clouds are SVG puffs with a turbulence filter and drift slowly.
- A torn hole in the sky, with ragged white paper edges, shows a different surface behind it.
- Below, on pale paper, a centred editorial serif headline, then the product view (the story canvas).
- Later sections pair an interface panel with classical collage imagery: a drawn marble bust in front of a torn patch of sky.
- The closing call to action is a band of sky torn top and bottom.

## Adapted for RAGIFY
- The main tear shows the source behind an answer: the cited passage from the story's worked example (Supplier contract, Clause 7), highlighted. A taped answer strip on the sky carries the example answer with its citations, and a dashed thread runs from citation [3] to the passage it points to.
- A second, smaller tear shows the knowledge graph around that passage (Porto warehouse, Nortrans, Lisbon, Clause 7).
- All of the hero text comes from the story example in `js/story.mjs`. It is registered in EN and FR under `sky.*` keys.
- Motion: on load the tear rips open over about 1.1 s and the marker sweeps across the cited passage. Scrolling widens the tear slightly. The clouds and the collage pieces move with the pointer at different depths. With reduced motion the tear is drawn fully open and nothing moves.
- Tear outlines are generated in `variant.mjs` from seeded noise, so each tear keeps the same shape on every visit. Each hole is clipped through an `objectBoundingBox` clipPath, so it scales with the layout.
- There is no Sign in anywhere. "Open workspace" links to `/#workspace`.

## How it works (p14): tear + thread
The shared canvas is replaced by a DOM/SVG scene in `variant.mjs` (`createScene`), driven by the controller in
`js/story.mjs` through `initStory(el, { render, resize })`. Every element is a pure function of
T = stage + local, so scrolling scrubs the scene forwards and backwards and Present plays each step on the
controller's clock; there are no timers of its own. Only transform, opacity, a few CSS variables and SVG
dash lengths change per frame, and only when their value changes. All text and numbers come from
`example(lang)`, `GRAPH`, `PATH`, `RERANK`, `QUERY` and `RADIUS`; no new strings were needed.

Motion language: paper strips and tags on a torn patch of sky; tears open in the sky to show the paper behind;
a yellow thread ties evidence together; yellow tape labels with an ink leader annotate each step
(`data.text.notes`). Two fixed worlds: wide (1000x680, desktop and Present) and tall (520x760, phones),
scaled to fit the stage.

0. Three documents pinned on the sky with tape; the PDF is a grey, blurred scan ("scan").
1. The documents straighten into a row and are read top to bottom; on the scan a paper tear runs down and leaves recognised text; badge turns to "OCR".
2. Each document rips along passage boundaries into four strips; each strip shows "#n, p. X".
3. Strips fold into small tags at their embedding positions (the example's coordinates); the three topics sit at different heights with their names; passage #2 shows its vector stub ("[0.12, -0.48, 0.91, ...]", 2,048 numbers).
4. Threads join each tag to its two nearest neighbours; a vector ledger receives one stub per passage; a keyword ledger lists each term with its passages.
5. Entity tags appear with their type; the yellow thread stitches the four relations; dashed lines tie each entity to the passages that state it.
6. The question strip is taped into the sky; its point drops into the same space.
7. The sky tears open in a circle of the search radius around the question (nearest in meaning: #2, #3, #1); the question's terms are underlined; keyword-only matches #6 and #12 get their own tears; five rows line up in rank-fusion order with meaning/keyword marks.
8. The thread runs from #2 through Porto warehouse, Nortrans and Clause 7 to #7, which tears open last (green, graph); it joins the list as the sixth candidate.
9. The example's reranker scores appear as bars; rows reorder by score; a cut line marks kept (taped) and dropped (peeled off) rows: #2, #6, #7 stay.
10. The answer note with [1][2][3]; each citation's thread runs out to a source card that tears open with the passage, its page and document, highlighted.

Present: the whole screen is sky; the caption, steps and prev/next/exit/count sit on a taped paper note with a
torn bottom edge (on phones the note is on top and the controls are centred at the bottom). The step buttons
are paper tickets on a dashed yellow thread. Reduced motion: every step is drawn at its finished state and
nothing moves.

## Unfinished / known limits
- The bust is a stylised vector drawing, not a sculpted rendering.
- The hero Present button is now shown on phones too (it was hidden in p13), so Present can be started there.
- On phones the scene's small labels are about 9 to 10 px on screen (the tall world is scaled to about 0.69); the captions carry the explanation.
- Verified only in headless Chrome (1440x900 and 390x844, normal and reduced motion, EN and FR). Not checked in Safari or Firefox, with a real touch device, or with a screen reader.
