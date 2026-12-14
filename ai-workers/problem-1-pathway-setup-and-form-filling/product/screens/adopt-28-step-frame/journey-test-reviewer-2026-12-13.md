# ADOPT-28 one shared step frame: journey test (reviewer), 13 Dec 2026

Head `764bef3b9fe82f1f25c6a07bac59e5f785caec51`, isolated copy :4574 (DB `xr_studio_screens_sf`), never :4400.
Tools: Playwright on Chromium; I wrote my own probe scripts (kept out of the repo) and ran the three checks named in the PR.

## Journeys
1. **Main path, Owner, merge dialog.** Open Merge… → step 1 → Next → step 2 → Next → step 3, then Cancel.
   Result as expected. Each move puts focus on "Step n of 3: name", the live line says the same words, the list moves
   `aria-current`, and the footer reads Cancel, Back, Next, then Merge 2 people.
2. **Keyboard only, merge dialog** (new check S1–S4). Tab reaches Next and Enter moves the dialog. A second Enter on the
   heading does not skip a step. Back returns to step 1 and is announced. Escape closes the dialog: nothing merged and the
   pair is still OPEN in the database.
3. **Recovery: reopen after Cancel at step 3.** The dialog opens at step 1, focus is on the dialog box (the same as a
   first open) and the live line is silent. No stale step is announced.
4. **Recovery: workspace tab switch at step 2** (Alt+PageDown, then Alt+PageUp). The dialog comes back at step 2 with
   focus on the strip's tab button, as on main. No error.
5. **Main path, import.** New import → upload → Columns → Preview. The pills move "1. File" → "2. Columns" →
   "3. Preview" with the same classes as main. There is no focus move on the first view or after a reload; after Preview,
   focus is on the page `h1`.
6. **Import, consent column.** A file with a Marketing column maps to `marketingConsent` and shows the declaration box.
7. **Screen sizes** (new check S5) at 375, 1024 and 1440 px. The step list fits inside the dialog with no sideways
   scroll, and axe finds no serious or critical issue on steps 1–3.

Data underneath: S4 reads `fo_person.merged_into_id` (empty) and `fo_dup_review.status` (OPEN) after Escape. No step-frame
code reaches the server.

## Break pass
* Reopen with a stale `moved` ref (journey 3): no early focus, no announcement.
* Remount through a tab switch (journey 4): no early focus on the heading.
* A double Enter on Next (S3): this stays on step 2.
* Reload mid-import (journey 5): no focus jump.
* Not tried: two tabs merging the same pair. That server path is unchanged by this diff and covered by fo9s.

## Findings
* **Nit** (review.md finding 1): no test asserts the import's pills list (`aria-current` moving across steps).
* `check_pf10s_import_browser.ts` stops at `[data-declare]` (its line 82) in 4 of 4 runs on this copy, but my probe of the
  same flow shows the box. This part of the flow is outside the diff. It is a question for the Lead, not scored here.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 2 and 5 complete; fo9s 25/25 |
| Next step obvious | 1 | Back and Next placement unchanged; the step list marks where you are |
| Plain words | 1 | "Step 2 of 3: What moves", "1. File": unchanged |
| Feedback and state | 1 | Polite live line on each move, silent on open (S1, S2) |
| Correct data | 1 | Escape merges nothing (S4, read in the database) |
| Error recovery | 1 | Reopen and tab-switch recovery hold (journeys 3 and 4); fo9s refusal paths pass |
| Accessibility and screen sizes | 1 | Keyboard-only path; axe at 375, 1024 and 1440 px clean; focus on the heading |
| Speed | ½ | Step moves are under 1 s in the checks; LCP/CLS were not measured (`JOURNEY_STRICT` was not run) |
| Visual quality | 1 | Classes and DOM byte-identical to main (review.md) |
| Trust and sources | 1 | Sample rows only, no AI; nothing in the diff affects this |

**9/10, no 0: pass.** To reach 10, run the new check with `JOURNEY_STRICT=1` and record LCP and CLS.

Could not test: a real screen reader, 200 % zoom by hand, or an unaided walk by an intended user (D17/D20 stay with the founder).

---

## Round 2 (head 1b72d67ea85bb6d987401edc3428f3e1d7653a5c, :4576, diff only)
I walked the paths the diff touches again, keyboard only (probe 10/10, plus the PR check 19/19):
* Merge: open is silent; held Enter goes to step 2 only, focused and announced; Back is focused and announced; a stale
  refusal then Reload goes to step 1, focused and announced; reopening the same pair or another pair after a move is
  silent, with focus on the dialog box; the first move after that is focused and announced.
* Import: New import marks "1. File" current; after an upload, "2. Columns" is current and "1. File" no longer is (S6).
* The round 1 Nit is closed by S6. Every other row is unchanged from round 1.

**9/10, no 0: pass.** Speed stays ½: LCP and CLS were not measured (`JOURNEY_STRICT` was not run).
