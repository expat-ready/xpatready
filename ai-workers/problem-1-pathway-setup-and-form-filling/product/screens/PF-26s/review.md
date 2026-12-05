# PF-26s review, round 1: "More › Export personal data" on the lead and prospect headers (R1.34, one person's data export)

Reviewer: fresh context, did not build. Head `4b7c4e663e8b5cf833eb6f0b083b144e596aa461` (branch claude/runtime-pf26s), diff `origin/main...HEAD`.
Concept: `concept-addendum.md` (§8 overrides §2-§7) and `challenge.md`. Isolated copy pf26srev on :4502 (live AI off, US$0), stopped after.

**1 Important, 3 Nit, 0 Pre-existing**

## Verdict
**Ship after fixes** (Changes). The screen does what the addendum says: the real flow (ask → "Preparing export…" →
"Download (expires …)" → the JSON file, three audit lines) works end to end, the server decides who sees "More", and
keyboard, axe, 375/1024/1440 px and 200 % zoom hold. One Done-when check fails on this head every time I ran it.

## Findings

**1. Important: the Done-when suite fails on the reviewed head (racy test assertion; a claim the tests do not prove).**
`prototype/studio/tests/check_pf26s_export_browser.ts:121-123`. Three full runs at 4b7c4e66 on :4502 each gave **55/56,
exit 1**: `FAIL T2/§8.5: Esc closes the dialog and the focus is back on "More"`. The PR body says 56/56 (run at d298947676;
the app code is the same, only the PR body changed since). Cause found with a probe: in the "Not available yet" dialog
(Close button only, no input), after Esc the dialog node detaches first and the focus sits on `<body>` for one tick
(~30 ms) before Radix moves it to "More"; line 123 reads `document.activeElement` straight after the detach. In the Ask
dialog the focus is already on "More" at detach, which is why T5 passes. The app is right (focus reaches "More" in both
modes, sampled every 30 ms); the check is not. Failure scenario: `run-suites.sh` or CI runs this check and the row's
proof goes red on a correct build, or a builder "fixes" it by loosening the check. Fix: wait for the focus, e.g.
`await p.waitForFunction(() => document.activeElement?.hasAttribute("data-record-more"), null, { timeout: 2_000 }).catch(() => undefined)`
before the `ok(...)` on line 123 (and the same before line 271 for safety), then rerun the whole check twice.

**2. Nit (state not followed).** `web/src/modules/front-office/person-export/export-dialog.tsx:265`: the "sent" dialog
reads only `line.kind === "ready"`; if the latest export turns FAILED (or stale) while the dialog is still open, the dialog
keeps saying "Preparing export… You can close this" while the line under the header says "Export failed". Fix: when
`scope.line?.kind === "failed"`, show the failed Notice and "Try again" (the `mode === "failed"` body).

**3. Nit (stale error).** `export-menu.tsx:197, 213`: a download error ("Could not download the export…") is cleared only
by the next download click, so after "Request again"/"Try again" it stays beside "Preparing export…". Fix: clear `error`
when `line?.kind` or the ready `id` changes.

**4. Nit (live region hidden when empty).** `export-menu.tsx:208`: `empty:hidden` makes the `role="status"` region
`display:none` until the first export, so its first change is not reliably announced (§8.4 asks for an element that stays
mounted and changes in place). The dialog's own `role="status"` covers the first "Preparing", so this is small. Fix:
`min-h-0`/`sr-only`-style empty state instead of `display:none`.

## D1-D20 (1-5)
| D | Score | Evidence |
|---|---|---|
| D1 Requirement fit | 4 | §3 table, §4 states, §8.1-8.11 all present; client records a named gap (§5) |
| D2 Data integrity | 5 | Double Enter on Send made one row; reason trimmed and stored as typed (incl. "—", "données") |
| D3 Reuse | 5 | `MenuRoot`, platform `Dialog`/`Field`/`Notice`, sales `arrivedLabel`; no new library |
| D4 Rule integrity | 5 | 503 by code, stale QUEUED after 30 min, 410 → expired: R0 pass and fail lines |
| D5 Stability, recovery | 4 | Try again / Request again; reload shows the latest export; Nits 2-3 |
| D6 Governance | 5 | requested, ready, downloaded audit lines (T6, checked in SQL) |
| D7 AI trust | N/A | no AI |
| D8 Orientation | 5 | dialog title names the person; More's label names person and number |
| D9 Flow | 5 | 3 clicks + a reason; line under header carries the result after the dialog closes |
| D10 Language | 4 | API's own words; "This is required." alone is the concept's platform wording (BIC-13 Partly) |
| D11 Feedback | 4 | Preparing / Download / failed / expired visible and `role=status`; Nit 2 |
| D12 Visual | 4 | team components; "Download" link has the link button's left padding (screenshot ready-zoom200) |
| D13 Accessibility | 4 | keyboard, axe 0 serious at 3 widths, 200 % zoom no sideways scroll; Nit 4 |
| D14 Team look | 5 | outline sm button as the page's other actions |
| D15 Speed | 5 | "More" shown 200-400 ms after load; ready in ~4.8 s (one 5 s poll) |
| D16 Testability | 3 | rules have pass/fail, real end to end T6; but the suite is red on head (Finding 1) |
| D17 First use | simulated only | founder's walk |
| D18 Provenance | 4 | who/why logged; file name carries the firm's day |
| D19 Closure | 3 | R1.34 not complete until the client record screen (named) |
| D20 Wow | simulated only | founder's walk |

## BIC (EXPERIENCE.md §6)
BIC-04 Met (Why marked by "Why" + hint, refused empty at the field) · BIC-11 Met (one primary per dialog: Send / Try
again / Close) · BIC-13 Partly ("This is required." per concept §4; API field messages on the field) · BIC-14 N/A (no
icon-only button or chip added) · BIC-18 Met (no flash while loading; failed/expired states drawn) · BIC-19 Met
(screenshots 1440, 1024) · BIC-20 Met (keyboard walk, 200 % zoom, no sideways scroll) · BIC-01-03, 05-10, 12, 15-17 N/A.

## Graph and scope
`graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `tsc --noEmit` (web) clean. Every element serves the export capability; no
scaffolding on the demo path (T1/T2 stubs are named "stubbed"; T6 is the real flow).

## Questions (left-out work, for the Lead's X-row or register)
* Client and past-client records' "More" (§5): R1.34 stays open; j_34 waits for that screen.
* The possible-match note shows only when `possibleMatch.personId` is set (PR body names it); §4/§8.11 say "when the lead
  carries possibleMatch". Lead to confirm the narrower rule.
* `challenge.md` "Lead response" and "Agreement" are empty; the approval (Lead 22) is only in the PR body.
* No retry when `exports/allowed` errors (the addendum's own named Minor gap).

## Not checked
A real screen reader; an intended user's unaided walk (D17, D20); the prospect page with `person: null` in the browser
(code path `export-menu.tsx:162` read only).

Journey score (one per check): **9/10, pass** (`journey-test-reviewer-2026-12-05.md`).

Reviewer: Changes 4b7c4e663e8b5cf833eb6f0b083b144e596aa461

## Round 2 (diff only, `git diff 4b7c4e663e..aedbf83fc -- prototype`; head aedbf83fcce5b3ec937c7b695656d9c10d50f4c1)
**0 Important, 0 Nit, 0 Pre-existing.** The rest of the range is a merge of origin/main; it touches no PF-26s file.
* Finding 1 (Important) **fixed** (`check_pf26s_export_browser.ts:127, 330`: the check now waits for the focus to come back before it asserts). The fix is in the test, which is where the cause was (root cause, not a symptom).
* Nit 2 fixed (`export-dialog.tsx:13-18, 59`: after Send the dialog follows the line in all four states). Nit 3 fixed (`export-menu.tsx:65-66`: a new line state clears an old download error). Nit 4 fixed (`export-menu.tsx:77`: the status line is visually hidden with `sr-only`, no longer `display:none`).
* Breaker fixes in the same diff, read and sound: M1 (`api.ts:39-45`: one timer re-renders at createdAt + 30 min); m1 (`export-dialog.tsx:28-29, 37-39`: closing during Send keeps the dialog closed); m3 (`api.ts:64-65`: a 401 on Download ends the session, as `staffApi` does). Each has a T7 pass-and-fail check.
* My two runs on an isolated copy (:4502, live AI off, stopped after): **60/60 both times**, T7 included. `tsc --noEmit` (web) is clean.
* Journey score unchanged at **9/10, pass**. The two ½ scores (feedback, visual) are raised for feedback by the Nit 2 fix; visual quality (the Download link's padding) is unchanged.

Reviewer: Approve aedbf83fcce5b3ec937c7b695656d9c10d50f4c1
