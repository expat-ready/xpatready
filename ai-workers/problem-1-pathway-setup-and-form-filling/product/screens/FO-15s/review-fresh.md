# FO-15s fresh review (REVIEW.md §6, whole head; 5 Dec; head cea7705854b5ac2c933ce2a14d8b0b5f25de9f5d)

**0 Important, 2 Nit, 0 Pre-existing** (round 1's two Pre-existing, review.md 5 and 6, still stand; not repeated).
Verdict: **Ship** (Approve). The panel, the cards and the badge do what the concept says. Every Important from rounds 1
and 2 is fixed with a test that fails without it, and my own walk and break-it pass found no new bug.
Read: `git diff origin/main...cea7705854` (19 files), task spec, concept.md, challenge.md, then (after my own view)
review.md, review-r2.md, answers-r1.md, break-report.md. Not a risky PR (no money, permissions, schema or CI change;
`GET prospects` gains one additive field, gated on the server by `agent/assessment:view`).
Ran on my own copy (`fresh_fo15s`, :4563, PLATFORM_IDENTITY=local): the builder's check **56/56, run three times**.
Then a Playwright probe of my own (scratch, not committed) with the database read after each step. Live AI off, US$0.

## Findings
1. **Nit: the run from the prospect page is not tested (test proves nothing).** `run-sheet.tsx:75` sends `prospect_id`
   (challenge m4, "done"), but `check_fo15s_assessment_browser.ts:257-259` only opens the prospect page and counts its
   cards. Removing the `prospect_id` spread breaks no check. My probe ran Ontario from the prospect page: 1 run stored with
   that prospect's id, so it works. Fix: in J5, run once from the prospect page and assert `fo_assessment.prospect_id`.
2. **Nit: console errors are not caught (weakened check).** The check collects only `pageerror`
   (`check_fo15s_assessment_browser.ts:73`). It does not run through `acceptance/lib/browser.ts` with `JOURNEY_STRICT=1`
   (LR-125), so a console error, LCP over 2.5 s or CLS over 0.1 would pass. My probe saw 0 console errors.
   On the empty lead page: LCP 544 ms, CLS 0.088 (close to the 0.1 line). Fix: add a `console` listener for
   `type() === "error"` to `errors`, or use the shared strict helper.

## Earlier rounds, checked on the head
* Round 1 Important 1 (B1, M1 and M2 not proved): fixed. Each has a check that fails when its rule is undone.
* Round 2 Important 1 ("7e" then emptied stays refused): fixed. Root cause, not symptom: `submit` reads each number box's
  `validity.badInput` when Run is pressed (`run-sheet.tsx:95`), and check "review r2 I1" proves it.
* Round 2 Nit 2 (no test that focus moves to Reason after the server's 400): the builder's reason is accepted (that path
  needs a run from another window). Round 2 Nit 3: fixed. Breaker MJ-1 to MJ-4: fixed, each with a check (review-r2.md).
* `badgesOf` (`service.ts:108-125`), checked again on my own: it picks the newest run first by time, then by id. Erased
  runs are left out and the newest override wins, the same as `currentRuns` and `badgeRuns`. The query is parameterised
  and scoped to the firm. On my copy the board word equalled `GET badge` after three overrides.

## Concept fit (BR-1 to BR-10)
All met, as round 1 recorded. I checked again: BR-3 (a re-run's reason, stored exactly in Japanese and Cyrillic), BR-5 (a
disclaimer in each card, no close control, "Sample wording"), BR-6 (Case Officer override over the API → 403; a reason of
only spaces → 400), BR-9 (word only), BR-10 (Billing: history 403, 0 non-null badges on the list, 0 assessment requests).
FSW gap to pass is not shown. That is accepted: the port has no pass mark (concept Q1), and inventing 67 would break AGENTS rule 4.

## D1–D20 (simulated walk)
D1 1 BR-1..10 · D2 1 double-click Run → 1 run; values typed correctly (M3) · D3 1 facts asked once · D4 N/A · D5 1 reload
with the sheet open: sheet closed, data intact; Escape returns focus to Assess · D6 ½ read dates, no overdue cue · D7 N/A
· D8 1 · D9 1 one primary · D10 ½ door wording "Sample wording of the fact…" in labels (challenge m6, Not built) · D11 1
field notes follow typing · D12 1 · D13 1 axe clean, keyboard path, 200 % at 1024: 0 sideways scroll on lead, sheet and
board · D14 1 Panel/Pill/Table/Notice · D15 1 under 1 s; list with 21,000 runs 672 ms · D16 ½ Nits 1-2 · D17 simulated
only · D18 1 URL and read date, Sample marks · D19 1 lead → prospect → board · D20 simulated only.

## BIC scorecard (EXPERIENCE §6, best-in-class checks)
| Check | Result | Evidence |
|---|---|---|
| 01 ask once, 02 say why asked, 04 empty is not "no" | Met | "Asked for: <programs>"; "never as no" (zoom-sheet probe shot) |
| 03 a changed answer flags the earlier result | Partly | History says "replaced"; the card shows no "answers changed since" (Should) |
| 11 one primary, 14 status in words, 18 states, 19, 20 | Met | lead-1024 and 1440 probe shots; empty, loading and failed states with Try again |
| 13 errors say how to fix | Partly | message at the field; no top summary (one or two fields per sheet; Should) |
| 05-10, 12, 15-17 | N/A | no documents, case structure, signing or filing here |

## Journey test (reviewer, fresh, 5 Dec): 9/10, pass
Journeys (Owner unless named): J1 assess two streams; J2 a missing link focuses its field; J3 override with and without a
reason; J4 Case Officer sees no Override (API 403); J5 badge on board and List = `GET badge`; J6 score table "—"; J7 run
again with a reason. Mine: double-click Run; re-run with a non-English reason; an override reason holding
`<img onerror>` (shown as text, script not run); two tabs overriding at once (both kept, newest shown, board agrees);
reload with the sheet open; run from the prospect page; Billing by URL; 200 % at 1024.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | every journey ends on the card or the badge |
| Next step obvious | 1 | one primary; "Answer:" links |
| Plain words | ½ | door wording carries "Sample wording of the fact" (m6) |
| Feedback and state | 1 | toasts, field notes, focus returns to the opener |
| Correct data | 1 | one run per click, reasons exact, list badge = `GET badge` |
| Error recovery | 1 | errors at the field, sheet kept; "7e" recovers |
| Accessibility and sizes | 1 | axe 0 serious at 375/1024/1440; keyboard; 200 % |
| Speed | 1 | LCP 544 ms, CLS 0.088, list 672 ms |
| Visual quality | 1 | lead-1024 probe shot: cards, pills and wrapping clean |
| Trust and sources | ½ | rules cited and disclaimer present; the board badge has no disclaimer or version (Question 1) |
Could not test: a real screen reader; an intended user's walk without help (D17 and D20 stay with the founder); real FSW/CRS grids (AS-1c).

## Graph (P-86)
`graph.mjs`: the browser check reaches the lead, prospect and pipeline pages. The assessment routes still show as
untested by this screen, because the graph cannot read paths built by `base()`. This is round 1's Pre-existing 6.

## Questions (left-out work, for the tech lead; P-582)
1. AG-3-36 asks for a badge that is "version-stamped and disclaimer-bearing" on the board card; BR-9 and the build show
   the word only (`badge.tsx:11`). The concept was challenged and approved for the word only, so this is not a finding
   here, but the requirement gap needs a row or a recorded reading.
2. challenge.md "Agreement" is still empty: the tech lead's approval under P-223 (4) (an addendum concept approved after
   a fresh challenge) is not recorded (raised in round 1, still open).
3. Rows to name: FSW gap with a cited pass mark (AS-1c), factor labels (round 1 Pre-existing 5), the badge on the Leads
   list (concept Q2), founder question 2 (Sample disclaimer wording).

Fresh reviewer: Approve cea7705854b5ac2c933ce2a14d8b0b5f25de9f5d
