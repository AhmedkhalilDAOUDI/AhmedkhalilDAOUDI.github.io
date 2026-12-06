# coastal-cards-a

## Taken from the template
- Soft grey page (#eceef2), minimal top bar, small dark pill button on the right ("Open workspace", links to `/#workspace`).
- One large centred headline with the lede and actions under it.
- A hand of tall rounded pastel cards rising from the bottom edge on a wide arc, turning slowly.

## Adapted for RAGIFY
- Each card is a document from the current landing page (the ten `cover.N` titles, with PDF/DOCX/MD/TXT labels), drawn
  with CSS gradients only: a soft pastel "image", the title and passage lines.
- The card passing the top of the arc rises, shows a `[1]` citation chip and gets one line marked in highlighter
  yellow, like the retrieved passage. 30 cards sit on one wheel (12° apart); `variant.mjs` only sets each card's
  angle and lift (`--a`, `--lift`), and the CSS does the geometry.
- The animation pauses off screen and in a hidden tab, and stays still under `prefers-reduced-motion: reduce`.
- Retrieval modes are six tinted cards with the meaning, keyword and graph signal dots; the closing call to action
  has a small static fan of five cards.
- One new string: `coast.skip` (skip link), registered in EN and FR.

## How it works and Present (p14): fan + regroup on arc
`arc-story.mjs` replaces the shared canvas with a DOM/SVG renderer driven by the shared controller in `js/story.mjs`
(`initStory(el, { render, resize })`). Every element has a pose at the end of each step (an angle and lift on a wheel
whose hub sits below the stage, or a plain position); a frame blends the previous step's poses into the current
step's by `local`, with a small stagger, so scrolling scrubs both ways and Present plays each step on its clock.
Under reduced motion `local` arrives at ~1, so each step is its final still. Captions sit centred above the fan, as
in the hero; the bottom edge is a soft band that sunk cards disappear into. Data: `example(lang)`, `GRAPH`, `PATH`,
`RERANK`; the vector-index links use the same two-nearest-neighbour rule as the canvas story.

- 0 Intro: the three documents as a closed hand.
- 1 Upload: the hand opens on the arc; each document's text appears as a scan line passes; the PDF's chip turns from "scan" to "OCR".
- 2 Split: the documents give way to their 12 passage cards dealt across the fan, each tagged `#n · p. N`.
- 3 Embed: the fan turns once while the cards gather into three topic clusters on the arc (labelled), each card gains a vector fingerprint; one card shows the example vector and "2,048 numbers".
- 4 Index: arcs link each card to its two nearest neighbours (vector index); a BM25 keyword index panel lists terms and passage numbers.
- 5 Link: entity chips above the fan, dashed lines to the passages that state them, labelled relations between them.
- 6 Ask: a dark question card is dealt into the fan above the passages, with its own vector.
- 7 Search: blue lines/rings for nearest-in-meaning cards, amber for keyword matches; the question's terms are underlined; the five fused candidates rise, the rest fade.
- 8 Expand: a green walk from passage #2 through Porto warehouse, Nortrans, Clause 7 to passage #7, which rises with a green ring.
- 9 Rerank: non-candidates sink below the edge; the six candidates regroup on the arc in reranker-score order with the example's scores (labelled "Example reranker scores"); the top three rise, the other three sink and read "dropped". On phones the kept three spread above and the dropped three sink below.
- 10 Answer: the answer card writes itself; as each [n] appears, its kept card turns over to show the source (document, page, highlighted passage) and a line joins [n] to it.

Present: full screen on the page grey, caption centred, the fan below; prev / count / next / exit pill top right,
language switch top left, so EN/FR can be switched while presenting. The hero section is hidden while presenting
and isolated (`isolation: isolate`) so its wheel's z-index never paints over the story.

New string: `arc.scores` (EN, FR). The Present button now also shows on screens under 900 px.

## Unfinished / known limits
- Under 420 px the header shows only the logo mark, not the word RAGIFY, so the FR button label fits.
- On phones the small fan in the closing section is clipped at the side edges.
- Phones: the passage cards are small (about 9 px text) and overlap in the fan; the outer cards of the fan are cut by the side edges by design.
- Verified in headless Chrome only (1440x900, 390x844, reduced motion); not checked on real touch devices, Safari or Firefox, nor with a screen reader.
