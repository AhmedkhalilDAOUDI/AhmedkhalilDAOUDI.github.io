# Forge gate

A restrained editorial landing page uses three chapter gates: upload, retrieval and answering. Deep green, cream and one amber accent; serif chapter headings; numbered thresholds. Content comes from the shared worked example (`example(lang)`, `GRAPH`, `PATH`, `RERANK`).

## Motion language

The gate is the main object of the How it works scene. A pair of deep green doors covers a cream chamber. Each chapter's doors slide apart only once that chapter's artifact exists (passages, candidate evidence, cited answer), and close between chapters while the chamber is rearranged behind them; the closed doors show the next chapter's number, name and what opens them. One persistent set of twelve passage tiles moves from step 2 to step 10. Every object is a pure function of `stage + local` (transform and opacity, written only on change), so scrolling scrubs both ways and Present plays each step on the controller's clock. Reduced motion renders each step's finished state; no CSS transitions or infinite animations. The scene is built in design units (a wide world for desktop and Present, a tall one for phones) and scaled to fit.

## Motion by step

- 0: Chapter 01 gate closed ("Opens when the passages exist"); the three documents wait in front of it.
- 1: Each document is scanned (the PDF badge turns from scan to OCR), the doors part, the documents pass into the chamber.
- 2: Documents shrink to header strips; twelve tiles (#n, page) split out under their document; passage #2 is zoomed with its sentence.
- 3: Tiles travel to their embedding positions, grouped by topic; #2's vector and the three topic swatches appear.
- 4: Nearest-neighbour links of the vector index draw between tiles; the BM25 keyword postings list (term → passages) appears.
- 5: Index fades; the five entities appear with their four relations and dashed lines to the passages that state them.
- 6: Gate closes; chapter 02 gate drawn; behind it the map compacts. Doors open on the question card; its point and search radius drop into the map.
- 7: Tiles inside the radius ring (meaning), tiles with the question's terms underline (keywords); the five fused candidates move into a ranked rack.
- 8: The graph walk draws from #2 through Porto warehouse, Nortrans, Clause 7; #7 leaves the map into the sixth rack slot; the clause sentence is shown.
- 9: The rack reorders into the example's reranker scores, bars fill, the cut line keeps three and greys the rest.
- 10: Gate closes; chapter 03 gate drawn; doors open on the cited answer; the three kept tiles land on their numbered source cards. Citation buttons highlight their source card.

## Checked

Acceptance run at 1440x900 and 390x844: ok, no problems (scroll stages 0-10, Present keys/buttons/FR/Escape, focus 12/12, reduced-motion stills, no console errors, no overflow). Scene text measured >= 12.5 px at 1440x900 and >= 11.4 px at 390x844.

## Not verified

- Sizes other than 1440x900 and 390x844 (tablet widths, very short landscape phones).
- Real touch input in Present; tested only through the acceptance script's clicks and keys.
- On phones the three source sentences in step 10 render at about 13 px, not 15 px, to fit the tall layout.
- Screen reader reading order of the scene's text nodes.
