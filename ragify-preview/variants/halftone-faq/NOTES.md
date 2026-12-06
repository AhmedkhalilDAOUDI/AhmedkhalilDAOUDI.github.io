# Halftone FAQ

The hero is a cream printed page with a red halftone "Q?" and a yellow band. The How it works scene is the same
printed FAQ sheet: a rule-topped header, the example question as an FAQ row, a stage under it, and a yellow band
carrying the step's note (`data.text.notes`).

## Motion language

- One persistent set of 12 passage slips (`#n p.x`, a colour stripe for their document) moves from step 2 to 10.
  Every object's pose is a pure function of `(stage, local)`: its pose for the previous step eases into this
  step's pose while `local` runs, so scrolling scrubs both ways and Present plays on the controller's clock.
- Halftone ink: a CSS radial-gradient dot field over a label; the dot radius (`--d`) shrinks to zero as the label
  resolves into readable print. Rejected slips go back to a light halftone.
- Folding and printing: the FAQ row unfolds the sheet (clip reveal), proofs unfold from the top, source flaps lift
  their yellow halftone cover.
- Reduced motion: nothing moves; each step shows its finished state (dots resolved, flaps open, path drawn).

## Step by step

0. The sheet shows the hero's red halftone "Q?" under a closed FAQ row (+).
1. The row opens (+ turns to −); the Q folds away; three printed documents appear; the scan's lines resolve from halftone and get an OCR stamp.
2. The documents fold to their headers; 12 slips set into the three columns like type and resolve from halftone; passage #2 unfolds as a proof with its full sentence.
3. Slips move to their example positions, grouped by topic over three halftone discs; the example vector card resolves.
4. Slips line up in a 4x3 vector index; the keyword index (BM25) ledger resolves with the real keyword-to-passage lists.
5. Entity stamps resolve; red relation lines with their labels; dashed ties back to the passages that state each fact.
6. The question drops off the FAQ row as a card and resolves into its vector.
7. The query terms are underlined in the FAQ row; meaning and keyword marks appear on slips; the 5 fused candidates move into a ranked column, the rest fade.
8. A red path runs from #2 through Porto warehouse, Nortrans, Clause 7; slip #7 prints red and joins the column; the clause unfolds as a red proof.
9. The column reorders by the example's reranker scores (labelled as such); the three kept turn yellow; the three rejected fade to light halftone.
10. The answer resolves from halftone; the three kept slips fly into source flaps under [1] [2] [3]; the flaps lift to show each cited sentence.

The flaps and the inline [1] [2] [3] are buttons (aria-expanded, Enter/Space/tap, visible focus); Enter/Space on a
sheet button does not also advance Present. The FAQ row is a button that starts the story.

## Verified

The acceptance run (desktop and mobile) (1440x900, 390x844): ok, no problems, no console errors.
Contact sheets read for overlap and text size; mid-step frames checked for visible motion; flap toggling checked
with Enter and Space under reduced motion. `node --test RAG/CODE/frontend/tests/` passes.

## Not verified

Real touch devices (only emulated mobile), screen readers, Safari and Firefox, Present at step 10 on a phone
(the step scrolls inside the sheet if the answer and flaps outgrow it), widths between 600 and 900 px.
