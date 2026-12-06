# AS-2cs review: the "Share with client" dialog (R1.107), round 1

Reviewer: independent context, 5 Dec. Commit `badaa7dd0f95a805922bc971647e1a0d1768e054`, diff `f17faf2b1a..badaa7dd0f` only (stacked on FO-15s, #5263).
Copy: `isolated.sh rev_as2cs 4571` (PLATFORM_IDENTITY=local, live AI off, US$0), stopped after use. Never :4400.

**Summary: 1 Important, 2 Nit, 1 Pre-existing.** Verdict: Ship after fixes (one line in `share.ts` plus a test step).

## Evidence run
* `check_as2cs_share_browser.ts 4571 xr_studio_rev_as2cs`: **37/37** on a fresh copy (incl. axe on 7 states, keyboard at 1024 and 1440, 375/1024/1440 no sideways scroll, no page error).
* Own probe (API, setting "Review before sharing" off, unreviewed engaged run): preview PDF vs the stored PDF, line by line. **They differ** (I1).
  Bad and unknown `sid` give 404; the preview writes one `assessment.previewed` line; the preview answer carries `sandbox; default-src 'none'` (harmless: the screen reads bytes into an object URL, M3).

## Findings
1. **Important: the preview is not the copy that gets stored** (bug class: divergent render path). `api/src/front-office/assessment/share.ts:198`:
   with no review, the preview prints "Reviewed by not reviewed yet." while the stored copy prints "Reviewed by not reviewed (the firm's setting
   allows sharing before review)." With the setting off this is exactly the case the consultant shares from, and the dialog itself promises
   "the copy says so" (`share-dialog.tsx:84`) while the preview does not say so. Breaks the concept ("the exact copy the server would store", §Preview)
   and the reason for challenge M2. Fix: choose the line by the firm setting, not by `forShare` (setting off → the share's words in both; setting on →
   "not reviewed yet" in the preview only, since Share is refused then). Test: S6 compares the preview's text with the stored copy's text (fails today).
2. **Nit: B1's other two cases are not tested** (test gap). `tests/check_as2cs_share_browser.ts:222` proves person X's `sid` under person Y's path → 404;
   the challenge also asked firm B's `sid` → 404 and a lead hidden from the reader → 404 on all three routes. The code is right (all three go through
   `Assessments.person`, `share.ts:96-111`; `service.ts:151-162`), and the check runs with "everyone sees all" on (l.61), so visibility is never exercised here.
   Add the two steps when the file is next touched.
3. **Nit: two filled buttons in the Assessment panel** (BIC-11 one primary per panel). `assessment-panel.tsx:129`: "Share with client" is filled beside the
   header's filled "Assess" (and one per card when several programs show). Make it `variant="outline"` as Override and Mark reviewed, or record why it is the panel's next step.
4. **Pre-existing (AS-2c's template): the client copy reads "Reviewed by not reviewed (…)"**. Plain-words slip in the client-facing PDF (template line
   "Reviewed by {reviewed}"); the copy should read "Not reviewed by a consultant (…)" when there is no review. Log for AS-2c's template; not this PR.

## Questions for the tech lead (left-out work, REVIEW §1, P-582)
* **M5** (AG-3-38 "shall not be shown to a lead or prospect" vs sharing after Engage): open; the screen keeps `can_share` from the server, so the answer changes the server only. Founder question per AGENTS rule 2.
* **M6** three API routes outside the row's Touch list (`share.ts`): needs the Lead's recorded addition (challenge "Agreement" is still empty).
* **M4 small-screen half**: at 375 px the PDF frame is still drawn (`share-dialog.tsx:96`, screenshot `dialog-375.png`); mobile browsers do not draw a PDF in a frame. Word → download link is done.
* **m3** (a lost prospect sees "Engage the lead…") and **m4** (Open on an erased run's copy, listed as "Erased assessment (copy kept)") partly done; m7 not taken.
* Residual race after M2: the basis is re-read, then POST; an override in that gap still stores an unseen outcome. A server-side expected-basis check would close it (later row).

## D1–D20 (one line each; D17 and D20 simulated only)
D1 job fit: review, preview, share, find again — met. D2 concept elements: all drawn; "Send by email" rightly undrawn (waits on PF-19s). D3 states: loading skeleton
with aria-busy, error with Try again, held, reviewed, unreviewed, moved — met. D4 words: plain, server refusals in their words; I1 aside. D5 data correctness: I1.
D6 audit: share and preview audited, ids only (AG-3-41) — met. D7 authorisation: keys on the server (403 for Case Officer), person scope via `Assessments.person` — met.
D8 duplicates: double click → one copy (S6) — met. D9 concurrency: M2 basis check — met with the residual race above. D10 keyboard: open, review, share, focus back — met.
D11 axe: clean on every state. D12 widths: no sideways scroll at 375/1024/1440. D13 focus: returns to the card's button. D14 feedback: toast "Nothing was sent." D15 speed:
not measured against STANDARDS §9 budgets (preview renders a PDF per open). D16 visual: team look, right panel as Override. D17 simulated only. D18 no new library. D19 scope: Touch list exceeded (M6, question). D20 simulated only.

## BIC scorecard (EXPERIENCE §6; evidence = the builder's screenshots, re-read, and the check steps)
| Check | Result | Evidence |
|---|---|---|
| BIC-11 one primary | Partly | Nit 3; in the dialog only Share is filled (m8) |
| BIC-13 states | Met | skeleton, error, held, moved notices |
| BIC-18 loading | Met | `aria-busy` skeleton, `share-dialog.tsx:92` |
| BIC-20 trust | Met | disclaimer and sources in the PDF; "Nothing is sent" in title, toast |
| Others | N/A or Met | no case-side scope in this dialog |

## Could not check
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); PDF frame on a real phone; Word path (no converter-off copy); graph.mjs not run (no GRAPH.md change in this diff).

**Verdict: Block** (REVIEW.md: Changes) — fix I1 with its test, then round 2 on the diff only.

Reviewer: Changes badaa7dd0f95a805922bc971647e1a0d1768e054

## Round 2 (diff only, P-277): commit `be96116d383f8c2d0133b745c85e8e04d0342102`

Reviewer: independent context, 5 Dec. Read only `git diff badaa7dd0f..be96116d38 -- …/prototype` (commits `244b911c19`, `be96116d38`; 4 files).
Copy: `isolated.sh rev2_as2cs 4575` (PLATFORM_IDENTITY=local, live AI off, US$0), stopped after use (database and files removed). Never :4400.
`check_as2cs_share_browser.ts 4575 xr_studio_rev2_as2cs`: **45/45** (log `/tmp/claude-0/s/968491552314/scratchpad/rev2-check.log`).

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

### Earlier findings
| Finding | State | Evidence |
|---|---|---|
| Round 1 I1 (preview not the stored copy) = breaker M3 | **Fixed, root cause** | `share.ts:159-160,200`: the footer line now follows the firm setting, not `forShare`; setting off → both print "not reviewed (the firm's setting allows sharing before review)"; setting on → only the preview can be unreviewed (Share refused, REVIEW_FIRST). Test `check…:219-225` compares the preview's PDF text with the stored file's text; fails on the old code (builder's log). Passes here. |
| Round 1 Nit 2 (B1 cross-firm / hidden-lead steps) | Left, reason accepted | Breaker verified by hand: 404 on all routes (break-report "What held"). Still a test gap for the next touch of the file. |
| Round 1 Nit 3 (two filled buttons, BIC-11) | Fixed | `assessment-panel.tsx:130` `variant="outline"`. |
| Breaker M1 (Share before or without a loaded preview) | **Fixed, root cause** | `share-dialog.tsx:77` `blocked = held \|\| gone \|\| !preview.isSuccess` on both the button and `doShare`; a new basis after Mark reviewed gives a new query key, so Share waits for the re-read preview (S2 waits for it, `check…:142-143`). Fail test `check…:232-236` (500 preview → disabled, forced click stores 0); Try again → enabled. |
| Breaker M2 (dialog closes silently when its run stops being current) | **Fixed, root cause** | `assessment-panel.tsx:83-85` keeps the run as opened in `sheet` and passes `gone` when it leaves `current` or is erased; the dialog stays, says "This run is no longer the current one.", holds Share. Test `check…:239-247`. Erased case shares the same path (`live.erased`); not tested separately, the server's ERASED refusal remains behind it. |
| Breaker m4 (setting changed mid-dialog) | Fixed | `share-dialog.tsx:70-73` reloads standing and history on any refusal, so `held` and the body words follow the server. No test (Minor; acceptable). |
| Breaker m6 (focus after Mark reviewed) | Fixed | effect on `reviewed` (`share-dialog.tsx:41`) focuses the new line once it is drawn; `role="status"`. Keyboard steps at 1024/1440 still pass. |
| Breaker m7 (long name clipped) | Fixed | description wrapped in `[overflow-wrap:anywhere]` (`share-dialog.tsx:84`). Not re-probed with the 120-letter name. |
| Breaker m8 / round 1 M4 question (PDF frame at 375 px) | Fixed | iframe `hidden … sm:block` (`share-dialog.tsx:110`); check asserts not drawn at 375, drawn at 1024 and 1440. |
| Breaker m3, m9, m10 | Left, reasons for the tech lead | m3 lost-prospect line (challenge m3); m9 server-side repeat-share guard and the override race after the re-read (already a round 1 question); m10 merged-away id answering is `Assessments.person`'s behaviour (FO-15b). None is in this diff. |

### New finding (inside the diff)
1. **Nit: two notices that disagree in the "no longer current" state** (bug class: contradictory state message). When the run leaves `current`,
   Share's re-read finds no fresh run and sets `moved` (`share-dialog.tsx:60,64`), then the history reload sets `gone`: both notices show, the new
   "Close this and choose Share with client on the current card" (l.89) and the old "Read the new preview below, then choose Share again" (l.90),
   while Share is held. The test counts only the first notice (`check…:243`). Fix: render the `moved` notice only when `!gone`, and add that to the M2 step.

### Journey score (reviewer role, diff only)
Round 1's 8/10 moves to **9/10**: Correct data ½ → 1 (I1 fixed and proved). Plain words (template, Pre-existing 4) and Speed (not timed) stay ½.

### Questions for the tech lead (left-out work, unchanged)
M5 (AG-3-38 vs sharing after Engage), M6 (routes outside the Touch list; challenge "Agreement" still empty), m3, m9, m10, and round 1 Nit 2's two test steps.

**Verdict: Approve** — no open Important.

Reviewer: Approve be96116d383f8c2d0133b745c85e8e04d0342102

## Round 3 (diff only, P-293): commit `a4f900c0494cfaa892420bd12a605f1ddfbb0d16`

Reviewer: independent context, 6 Dec. Read only `git diff be96116d38..a4f900c049 -- …/prototype` (4 files): `f7d1903154` (AG02-D9(3) step) and
the merge `a4f900c049` of FO-15s head `b631c448ca` (PR #5263; FO-15s itself not reviewed here, only where it meets AS-2cs code).
No app copy started: the finding below is read from the code and from the check's own assertions. Builder's evidence on this head:
`check_as2cs_share_browser` 46/46, `check_fo15s_assessment_browser` 56/56, typecheck PASS.
Round limit: this is a push after the round 2 Approve, so it counts as round 3 (REVIEW.md §6). I found no `Lead allows round 3:` line in
`product/screens/AS-2cs/`; the coordinator asked for this round. The tech lead confirms the line (or treats this as a fresh-reviewer check) before the verdict counts.

**Summary: 1 Important, 0 Nit, 0 Pre-existing.**

### Earlier findings
| Finding | State |
|---|---|
| Round 2 Nit 1 (two notices disagree in the "no longer current" state) | Not in this diff; still open as a Nit, does not block. |
| Round 1/2 Important | None open (round 1 I1 fixed in round 2). |

### What the diff does to AS-2cs
* **AG02-D9(3) step** (`check_as2cs_share_browser.ts:260-266`): sound. `outboxBefore` is taken at l.110 before the first share, so the count at
  l.266 covers every share in the file; the three anonymous GETs (copies list, stored file, preview) expect 401. Small weakness, no finding:
  if `eItem` were missing the file path would be `/shares/undefined/file` and still give 401, but l.252 (`own`) already needs `eItem`.
* **Merged `assessment-panel.tsx`**: AS-2cs wiring survived intact. Share button `assessment-panel.tsx:131` (outline, `data-share-open`),
  engage line l.68, documents list l.78 (`ShareDocuments`), `ShareDialog` with the M2 `gone` logic l.83-86. The merge only swaps the
  Rules and History `<details>` for `FoldOut` (l.141, l.174), which AS-2cs does not touch.
* **Merged `contract.ts`**: `OUTCOME_WORDS` now takes the case check's words (P-236): Qualifies · Can't tell yet · Does not qualify. This meets
  AS-2cs code in the share dialog, below.

### New finding (inside the diff)
1. **Important: the share dialog now names a different outcome word from the copy it describes** (bug class: two sources of one word / wrong data).
   `share-dialog.tsx:105` builds "The copy {name} will receive: {OUTCOME_WORDS[run.outcome_shown]}, the rules it rests on, and the disclaimer."
   After the merge (`contract.ts:15`) that reads "…will receive: Qualifies…", but the copy itself is still drawn by
   `api/src/front-office/assessment/client-copy-template.ts:13-17` and says "Outcome: Likely eligible" (the check asserts exactly that at
   `check_as2cs_share_browser.ts:105`). Both words sit in the same dialog at 1024 and 1440 (the PDF preview frame under the line); at 375 the
   frame is hidden (round 2, m8), so the line is the only description and it is wrong. The check never reads this line, which is why 46/46 passes.
   The cause is the merge: the dialog took its word from the staff-screen map, which P-236 changed. **Fix (root cause):** take the line's word
   from the same place as the copy. Either move `outcomeWords` to `contracts/` and use it in both the template and the dialog, or, if the
   tech lead decides the client reads the P-236 words too, make the template read `contracts/case-check-words.ts` (that choice is the tech lead's: the
   P-236 header says the case-check words are for the staff page). Add a check step: the word in the dialog's "will receive" line equals the
   word after "Outcome:" in the preview PDF's text, for an eligible run and a not-eligible run.

### Journey score (reviewer role, diff only)
Round 2's 9/10 moves to **8/10**: Correct data 1 → ½ (the dialog tells the consultant a word the client will not read). Back to 9/10 when finding 1 is fixed and checked.

### Questions for the tech lead (left-out work)
Unchanged from round 2 (M5, M6, m3, m9, m10, round 1 Nit 2's two test steps), plus: which outcome words the client copy reads after P-236
(finding 1's fix depends on it), and the missing `Lead allows round 3:` line for this round.

**Verdict: Changes** — 1 open Important (finding 1), clear fix.

Reviewer: Changes a4f900c0494cfaa892420bd12a605f1ddfbb0d16
