# Review: CP1-STILLNEEDED part 2 (R1.101, the family link), PR #6434, head 0e1849989337f96084727126cc5ac7a03b2b5051

**3 Important, 2 Nit, 1 Pre-existing.** Round 1 (whole diff `origin/main...HEAD`). Verdict: **Ship after fixes**.
Isolated copy `rvw` on :4434 (db xr_studio_rvw, AI_LIVE=off), web rebuilt from the branch; the copy is stopped now.
The PR's own test: `check_cp1_stillneeded_family_browser.ts 4434 xr_studio_rvw` gave **10/10, exit 0**, which matches the body.
Journey score **7/10, not a pass** (`journey-test-reviewer-2026-12-11.md`).

## Findings
1. **Important: wrong door for a second relative** (bug class: wrong match key; the test misses it). `web/src/runtime/cases.tsx:602`.
   `partOf` matches on `section` plus a `<person>/` prefix. The mother's and father's parts both have section `applicant`,
   so `findIndex` returns the mother's part for both. Live: "Sample Client CP1 …'s father: 7 answers to give" links to
   `?part=32`, which opens "…'s mother". The spouse's father does the same (`?part=61`). This is 2 wrong links out of 84
   answer links checked one by one. F2 tests only the child's item (`check_cp1_stillneeded_family_browser.ts:47`), and the
   child has no parents' parts, so the test passes either way.
   Fix: match the part's own title too. The engine keys an item on `owner|title` (`engine/runtime/still-needed.ts:38,44`),
   so either compare `(s.title ?? s.section)` with that title, or let `opens` carry the first part's `subjectId`. Add an F2
   case for the principal's father that fails today.
2. **Important: the answer link lands about 13 screens above the part it opens** (bug class: lost feedback, off-screen
   target). `cases.tsx:606`, `onClick={() => window.scrollTo({ top: 0 })}`. With the list unfolded (91 items on a fresh
   family case), "Answer these questions" changes the address to `?part=10` and scrolls to the top. The fold stays open,
   so the screen still shows the list, and the part's heading sits at y = 12,221 px with a 900 px viewport
   (`var/rvw-walk/1440-after-click.png`). Focus does move to the part's h1, but a mouse user sees nothing change.
   This breaks EXPERIENCE §2.5 (one next action) and BIC-18 (states drawn and teaching).
   Fix: close the fold on click, or scroll to the part's h1 instead of the top of the page. The F2 test should then assert
   that the part's h1 is inside the viewport.
3. **Important: the list sits above the page title and outside its column** (bug class: heading order and layout).
   `cases.tsx:587`. In the DOM, h2 "Still needed" comes before h1 "Client questionnaire". At 1440 px the list spans the
   full 1392 px, while the questionnaire is a centred column of about 576 px (`1440-top-2.png`). BIC-20 asks for
   "headings in order". EXPERIENCE §1 [M] (page title, then one-line description) also applies. The axe run in the test
   uses only WCAG tags, so it cannot catch `heading-order`.
   Fix: draw the list inside the questionnaire's column, after its title and description. A small slot prop on
   `Questionnaire`/`Sqr` would do it. The Lead's PL-17 ruling (the list stays out of `questionnaire.tsx`) only allows
   that slot with the Lead's agreement, so put the trade-off to the Lead in the PR or a `challenge.md`.
4. **Nit: the same words twice.** `cases.tsx:608`. When the fold is open, "Still needed: 91" is followed straight away
   by the h2 "Still needed" (`1440-open.png`). Inside the fold, the heading could be `sr-only`.
5. **Nit: the count needs its unit** (EXPERIENCE §2.7, "counts say what they count"). `contracts/still-needed.ts:46`.
   "Still needed: 91" sits next to "0 of 85 parts done". Saying "91 things still needed" would make the two counts
   easier to tell apart.
6. **Pre-existing: a 403 on every page load.** `GET /api/demo/status` returns 403 on the isolated copy, which shows as a
   console error on every load. This is the DEMO-MENU probe, and the PR does not touch it. It would fail JOURNEY_STRICT.

## What held
* Server authorisation. `GET /api/runtime/cases/:id/still-needed` returns 200 for the client (user-P), 200 for the
  officer and **404 for Client B** (user-Q). The officer sees only the hand-off notice (F1 fail).
* A file sent on the secure link in another tab leaves the list on return, without a reload. The read is under the
  view key, so every questionnaire save also refreshes it (questionnaire.tsx:578, 731).
* Of 84 answer links, 82 open the right part. The relative's "Other documentary evidence (2 of 2) · Your parent 1"
  resolves correctly. The index is built from the same `byPerson` order that `Sqr` gets (questionnaire.tsx:409), and
  `?from=` is kept.
* No sideways scroll at 400, 1024 and 1440 px, or at 200 % zoom. CLS is 0.002 to 0.07 and LCP 0.66 to 0.98 s. The list
  arrives within 10 ms of the questionnaire, so there is no visible shift. The keyboard order is the fold's summary,
  then Start, then the parts.
* The body is truthful: the test result, the mutation, the neighbours and the "not in this PR" list all match. The
  three new words are Sample and our own. No API or schema change, so the PR is not risky (REVIEW.md §5).
* Graph (P-86, every element serves a capability): the new element serves R1.101 and a named test covers it. No new
  route.

## D1–D20 (only the dimensions this change touches)
D1 concept fit: Partly (findings 1 and 3). D4 words: Met (Sample, plain, grade 6-8). D7 feedback: Not met (finding 2).
D9 accessibility: Partly (finding 3; keyboard and focus are fine). D11 correctness: Partly (finding 1).
D12 authorisation: Met (404 for another client). D17 and D20: simulated only.

## BIC scorecard (the ones the change touches; the others are N/A for this list)
| BIC | Result | Evidence |
|---|---|---|
| BIC-10 task list | Met | verb-led items, any order, `1440-open.png` |
| BIC-11 one primary | Met | the list adds no filled button |
| BIC-14 help in place | Met | "Show the questions" fold per item |
| BIC-18 states drawn | Partly | empty line from part 1; loading draws nothing (stated); finding 2 |
| BIC-19 layout | Partly | finding 3 (full-width panel over a narrow column) |
| BIC-20 accessible | Partly | keyboard and zoom fine; headings out of order (finding 3) |

## What I could not check
A real screen reader. The 1024 px walk was a screenshot plus a scroll check, not a full walk. I did not rerun the
neighbour suites (the body reports them green). No `concept.md` exists for this row, so the backlog row was used as the
concept.

Reviewer: Changes 0e1849989337f96084727126cc5ac7a03b2b5051
