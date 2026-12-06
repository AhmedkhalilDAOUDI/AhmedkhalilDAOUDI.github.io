# vhs-archive variant

## Taken from the template
- Pale grey page with a cover-flow arc: one sleeve face-on in the centre, the others turned into spines that recede in perspective on both sides, with a soft floor reflection.
- The centred item's title set below the arc in a large coloured display style (condensed italic capitals with a slight colour split).
- Very large faint characters at the far left and right as texture: a pilcrow and a section sign (passage and section marks), and citation brackets behind the closing call to action.
- A thin timeline scrubber with major and minor ticks along the bottom of the hero.

## Adapted for RAGIFY
- The arc is the example document archive: the ten example documents of the current landing page (same titles and file types, translated through the existing `cover.*` keys), drawn with CSS gradients only.
- Scrubbing moves through the documents. The scrubber is a native range input (keyboard and screen-reader accessible, `aria-valuetext` names the document); clicking a sleeve or dragging across the arc also scrubs.
- Retrieval modes are a numbered catalogue of index cards; the six modes and descriptions are unchanged.
- New strings (EN/FR): `vhs.skip`, `vhs.example`, `vhs.scrub`, and for the story `vhs.rec`, `vhs.step`, `vhs.question`, `vhs.answer`, `vhs.scores`, `vhs.log`, `vhs.e1`..`vhs.e10` (`vhs.statedIn` is registered but unused).

## Unfinished or limited
- The floor reflection uses `-webkit-box-reflect`, so Firefox shows no reflection.
- The display face relies on system condensed fonts (Avenir Next Condensed on macOS); other systems fall back to Arial Narrow or the system sans.
- The arc has no autoplay; it moves only when the visitor scrubs, clicks or drags.

## How it works: cover-flow + scrubber (p14)
The shared canvas is replaced by a DOM/SVG scene (`initTapeStory` in `variant.mjs`) driven by the shared controller
(`initStory(el, { render, resize })`). The scene is a recording screen (REC, step counter, step title) above a 3D arc of
cassettes; the step buttons are restyled as a frame scrubber along the bottom with a playhead that runs through the
current frame as the step plays. Each step adds a line to the "On tape" log and stickers to the cassettes, so evidence
accumulates. Everything follows the controller's `stage` and `local`, so scrolling scrubs both ways, Present plays each
step on its clock, and reduced motion shows each finished still. Per frame only transforms, opacity and a few CSS
variables change. All values come from `example(lang)`, `GRAPH`, `PATH`, `RERANK`, `QUERY`, `RADIUS`.
- 0 Intro: the three documents as sheets with unread (grey) lines, the example question; the arc holds three document cassettes.
- 1 Upload: lines are read (grey to ink); the PDF's scan line sweeps and its badge turns scan -> OCR; cassettes are inserted one by one.
- 2 Split: each sheet is cut along dashed lines into four passages tagged `#n · p. X`; the three cassettes open into twelve passage cassettes on the arc.
- 3 Embed: the twelve passages appear as points in the vector space (clusters tinted, named in a legend); #2 is shown with `[0.12, -0.48, 0.91, …]` and "2,048 numbers"; each cassette gets a barcode (illustrative stripes).
- 4 Index: the space draws each point's two nearest neighbours (vector index); the keyword index (BM25) lists each term with its passages; cassettes light two index LEDs.
- 5 Link: five entities with types and four labelled relations; dashed lines to the passages that state them; those cassettes get a green dot.
- 6 Ask: the question card, and the question as a point in the same space.
- 7 Search: the search ring and rays to the nearest passages; lanes for meaning, keywords (terms underlined) and the rank-fusion result (5 candidates); hit cassettes get blue/amber tabs and fused-rank chips and lift, the rest dim and recede; the arc turns to the hits.
- 8 Expand: the walk #2 -> Porto warehouse -> Nortrans -> Clause 7 -> #7, relations labelled; #7's text "found only through the graph"; its cassette gets a green tab and rank 6.
- 9 Rerank: bars with the example's reranker scores, labelled illustrative; three kept, three dropped; kept cassettes lift with their score, dropped ones sink.
- 10 Answer: the answer with [1][2][3]; under it the three cited passages with the same numbers and colours, tag, page and document; the same [n] stand on the kept cassettes in the arc.

Present: the screen fills the window, the caption reads as a subtitle under it with count and prev/next/exit to the right,
the frame scrubber along the bottom, the EN/FR switch top-right. On narrow scenes (< 620 px) the plot sits above its side
panel, the log keeps the two newest lines, and the arc turns further per step because fewer cassettes fit.

## Unfinished / limits (p14)
- Checked in headless Chrome only, at 1440x900 and 390x844 (scroll steps 0..10, Present keys/buttons/Home/End/Escape, FR while presenting, reduced motion, focus). Not checked on Safari, Firefox, real touch devices, or with real full screen (headless refuses it; the fixed layout is used).
- The far ends of the desktop arc are seen nearly edge-on; their labels are not readable there (the screen panel carries the content).
- On phones the vector-space plot is small and a few point labels touch each other.
