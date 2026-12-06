# Book Library: Director's Cut

The site's home page. Book Library A (cover shelf hero, book-and-page-tab story, open-book Present mode) with the
Director's Cut writing added. The scene code is Book Library A's, unchanged; only the caption layer, the walkthrough
and their styles are new.

## Writing
Step copy and the detailed lists come from `../infinity-zoom-directors-cut/copy.mjs` and `detail.mjs`, so both
Director's Cuts tell the same worked example in the same words (one source to correct). Step 0 has its own
introduction (`blc.intro`), because the original mentions Infinity Zoom's camera.

Each caption: kicker, title, body, one example, "How it works, in order", and in / what happens / out / why. The
Go deeper toggle (N in Present, labelled "Presenter notes" there) adds technical notes, a worked example, the
project's real settings and limits. Below the story, "The walkthrough, written out" shows all of it for each step.

## Layout changes from Book Library A
- Caption column widened (4fr / 6fr) and scrollable; only the active caption is laid out, with a short fade-in.
- Present: smaller caption type so the fuller text fits the left page; the ordered list shows only with notes on.
- Mobile (900 px and below): caption limited to 34% of the screen height and scrollable; the ordered list and the
  in/out block show only when "In, out and why" is on.

## Verified (in-app browser, served at 127.0.0.1:8769)
Desktop 1440 × 900: steps by button, Go deeper, Present entry, next, Escape. Mobile 375 × 812: step 7 caption
scrolls, no horizontal overflow. No console errors. `node --test RAG/CODE/frontend/tests/` passes.

## Not verified
Safari and Firefox, real touch devices, the full scripted acceptance run, French in Present on a phone.
