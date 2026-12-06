# facet-glass-a

## Taken from the template
- Near-black page, a backdrop of large angular glass facets with thin bright edges, soft tinted reflections
  and one small light glint.
- Large left-aligned white headline over the left half, one line of copy, two small buttons, a minimal
  top navigation (brand, two links, EN/FR).
- Calm motion: no autoplaying effects beyond the glint's slow twinkle.

## Adapted for RAGIFY
- The facets are a shattered document page: a tilted page with a heading and paragraph lines, broken into
  pieces from one impact point. The text lines stay visible inside each facet and are offset where the
  pieces moved apart.
- One line on the page is marker yellow: the cited passage. The glint sits on it, and the headline ends
  with a yellow `[1]` citation chip.
- A thin constellation of nodes and links floats in front of the glass (the knowledge graph).
- Shards lean with the mouse by depth, open slightly on arrival and spread apart as the hero scrolls away
  (`variant.mjs`, CSS custom properties `--mx`, `--my`, `--spread`). Reduced motion turns all of it off.
- The scroll story is now this variant's own renderer (see below), on dark glass.
  Done steps are violet instead of blue to match the page.
- Retrieval modes are six frosted facet cards, each with one cut, lit corner; GraphRAG is tinted violet.
- The closing call to action repeats a small shard cluster with its own glint.
- All facet geometry is static inline SVG, generated once by a deterministic script (not shipped) and
  pasted into `index.html`. No images, fonts or requests from outside.
- New strings (English and French): `fg.skip`, `fg.scores`, `fg.answer`, `fg.keys`.

## Notes and limits
- The glint is an HTML element positioned over the SVG with container-query units, not part of the SVG:
  an endless animation inside the shard SVG makes the whole SVG repaint every frame.
- Headless Chrome with software rendering at device pixel ratio 2 stalls on screenshots once the shard SVG
  is resized (for example after switching to French, which makes the hero taller). A real Chrome window
  at ratio 2 re-rendered the same sizes in about two frames. Screenshots were therefore taken at ratio 1.
- The parallax repaints the shard SVG while the mouse moves; in headless software rendering this costs
  about 25 ms per frame. GPU rendering should be faster, but it was not measured.

## How it works + Present (p14): fracture + realign
The shared controller in `js/story.mjs` still drives everything (scroll, Present, keys, steps, language,
reduced motion). `variant.mjs` passes it a DOM/SVG renderer (`makeScene`) through `initStory(el, { render, resize })`.
Each element has a pose for the end of every step (position, rotation, scale, opacity, plus shard-only
layers: text, number, edge, frost, highlight). During a step it is interpolated from the previous step's
pose by `local`, so scrolling scrubs both ways and Present plays each step on its clock. Only transform and
opacity change per frame; nothing is written when the state has not changed. Two world geometries (wide
1200x700, tall 440x680) are scaled to fit; text is 15 px (wide) or 14.5 px (tall) in world units, which is
about 12.6 px at 1440x900 and 11.3 px at 390x844. Every value comes from `example(lang)`, `GRAPH`, `PATH`, `RERANK`.

0. Three glass pages lie in a pile, labelled "Your documents"; no text yet.
1. The pages spread out and their passages appear; a marker-yellow scan line reads the PDF page and its badge turns from "scan" to "OCR".
2. Each page fractures along its passage boundaries into four shards; each shard carries its document type and page.
3. Shards shrink to numbered chips and drift to their example positions, at a depth per topic; cluster labels and one vector readout appear.
4. Nearest-neighbour links join the chips (vector index); a keyword index pane lists each keyword and its passages.
5. A tilted violet plane (the graph) shows the entities and relations; dashed lines run to the passages that state them.
6. The question appears as a glass bar; a light beam drops into the space to the question's point.
7. The dense-search radius shows; the beam turns toward the right, and the five hybrid results fly out, turn to face it and line up as a column in rank-fusion order, marked meaning / keywords, with the searched keywords underlined.
8. A violet path runs from passage 2 through Porto warehouse and Nortrans to Clause 7; the clause shard rises out of the graph plane and swings round into the column as candidate 6.
9. The column re-sorts by the example's reranker scores (labelled as such); the top three stay clear, the other three frost over and move down under "dropped".
10. The dropped shards fade; the answer card appears; each citation lights in turn, draws a yellow line to its shard and gives that shard its [n].

Present: full screen, the caption on a cut glass panel, step rail, prev/next/exit, count, keyboard hint and
its own EN/FR switch (the header is hidden while presenting). On phones the caption sits on top, the scene in
the middle and the controls at the bottom; the Present button is no longer hidden on narrow screens.
Reduced motion: no scroll track, the step rail picks a step and the scene shows that step's finished state;
the hero glint and scroll cue animations are switched off.

## Verified (headless Chrome, device pixel ratio 1)
Steps 0-10 by scroll at 1440x900 and 390x844; Present enter, next/back by buttons and keys, Space, Enter,
Home, End, Escape, count updates, French while presenting (desktop and mobile); reduced motion, every step,
desktop English and mobile French; keyboard Tab order and focus ring; no console errors; no horizontal scroll.

## Not verified
Real Fullscreen API behaviour (headless refuses it; the fixed layout is used), touch gestures on a real
phone, Safari and Firefox, GPU frame timing, widths between 900 and 1200 px (the tall geometry takes over
when the wide one would drop text under 12 px), and 360 px width.
