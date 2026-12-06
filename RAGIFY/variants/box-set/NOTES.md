# Box set: the evidence case

Motion language: one archival case on the hero's dark green field, in the hero's wood / paper / sage / tan palette
and Georgia serif. Every object persists across steps (case, hinged lid, three volumes, 12 numbered inserts
`#n p.x`, 24 index tabs, five entity tags, question card, rerank tray, answer sheet). Each object has a finished
state per stage; the scene interpolates from the previous stage's state by `local` (eased), so scrolling scrubs
both ways and Present plays each step on the controller's clock. Two layouts in design units, scaled to fit:
wide (desktop, Present) and tall (phones). Reduced motion renders each step's finished state; no CSS animations.
Inserts open in place (clip-path) to show their full sentence only in steps 2, 8 and 10.

- 0: The case is closed (lid labelled Case file, 3 documents / 12 passages).
- 1: The lid hinges open (rotateX); three volumes rise inside; the PDF volume carries the OCR note.
- 2: The PDF volume slides out; 12 inserts slide out of their volumes into rows; insert #2 opens with its page and sentence.
- 3: Volumes become the three topic dividers (the example's clusters); inserts file in behind them; vector note.
- 4: Vector and keyword (BM25) drawers slide in; each receives one tab per passage.
- 5: Entity tags appear on strings labelled with the example's relations; each tag lists the passages that state it.
- 6: The question card is laid on top of the case (question → vector).
- 7: Search terms are underlined; `dense` tabs lift from the vector drawer, `sparseRank` tabs from the keyword drawer; the five fused candidates lift in the case.
- 8: The PATH string runs #2 → Porto warehouse → Nortrans → Clause 7; insert #7 is pulled from the contract divider along it and opens.
- 9: Candidates move to the tray in fusion order, reorder by the example's reranker scores (`RERANK`), the three rejects slide back into the case with their scores.
- 10: The answer sheet slides over; the three kept inserts lie next to [1] [2] [3] with their sentences and passages.

Verified in Chrome via the acceptance script at 1440x900 and 390x844 (scroll steps 0-10, Present keys/buttons,
FR while presenting, reduced-motion stills, focus visibility): both runs ok. Also checked FR stills for steps 5, 8, 9.
Not verified: Safari/Firefox, touch gestures on a real phone, widths between 560 and 900 px (tall/wide switch),
screen-reader output beyond the existing `role="img"` label.
