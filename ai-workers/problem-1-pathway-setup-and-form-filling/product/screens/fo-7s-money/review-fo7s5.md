# Review: FO-7s5 (R1.111): Send statement and Money › Exports, round 1

Independent reviewer (Opus 5.5, did not build it), 30 Nov 2026. Commit **`ec24e41951731b2426c27060dab5c596b42e92f5`** on `claude/amazing-cerf-d5lb8y`, draft PR #4403, diff `origin/main...HEAD` (9 files, all under `prototype/studio/web` and `tests`; no `api/`, schema or migration). Judged against `task-spec.py FO-7s5` (AG-6-28, AG-6-31) and `concept-payments.md` (j). Isolated copy `rev_fo7s5` on :4443 (never :4400), `AI_LIVE=off PLATFORM_IDENTITY=local`, US$0, stopped at the end. Journey report: `journey-test-reviewer-fo7s5-2026-11-30.md`. Risky PR (money, REVIEW.md §5).

## Summary
**1 Important, 2 Nit, 1 Pre-existing.** Journey score 9/10 (pass). Screen-review verdict: Ship after fixes.
* `check_fo7s5_statements_browser.ts 4443 xr_studio_rev_fo7s5`: **27/27 PASS** on my copy. My own probe script (in the scratchpad, not committed) covered the rest.
* What holds:
  * Trust movements show only while trust shows.
  * Four blocks: Invoices and payments, and Trust, each in CAD and USD. Each block's closing equals the API's, and no sum across currencies appears.
  * No schedule control.
  * An empty period gives header-only files, each saying "No records in this period".
  * A Case Officer sees no Exports item and gets the refusal in words.
  * An expired link gives 410 and the Expired words; another firm's export gives "Export not found" and 404.
  * Send disables on the first click and focuses the result, and one `statement.sent` audit line is written.
  * The server keys hold: a Case Officer gets 403 on send and no button.

## Concept fit (j) and the Done-when lines
* **Send statement:** met, apart from I1.
  * Everything is the default; Dates offers from and to.
  * To is the client, read only. The wording is the fixed "Your statement", marked Sample.
  * The preview uses FO-7r's route, and Download PDF returns `%PDF-`. Success reads "Statement sent to <client>".
  * The button is absent without `agent/invoice:issue` (`send-statement.tsx:144`).
* **Exports:** met.
  * Period from and to; checkboxes, with Trust ledger only while trust shows (`contract.ts:21`); one primary "Start export".
  * States: Preparing ("Still preparing…", polled every 2 s), then Ready with Download on each file, then Failed, then Expired.
  * No key → "You do not have access to exports". The menu shows the item only with the key (`area.tsx:17`, `shownFor`).
* **Builder's choices:**
  * **Credits file:** accepted. The API offers it (Lead 1 on #3887), but it is not in the concept or the AG-6-31 list: see Questions.
  * **7-day expiry instead of 24 h:** accepted. The page shows the API's true time, marked Sample.
  * **party.tsx gets 2 lines, not 1:** accepted. One is the import, the other the mount, and neither touches what #4373 edits.
  * **`?export=<id>`:** accepted. Reload and Back work; a malformed id is ignored (`exportIdOf`).
  * **Send only with `invoice:issue`:** accepted, as AG-6-28 §8 says.
* **House rules (REVIEW.md §9 rule 12):** every file in the diff belongs to the row. Screenshots are git-ignored.

## D1-D20
* D1 Requirement fit, 4: every Done-when line is met and tested, except that a send refusal can be lost (I1). D2 Data integrity, 5: every figure is the server's, parsed with zod. D3 Reuse, 4: `money()`, `Panel`, `Field`, `Notice`. D4 N/A.
* D5 Stability, 4: reload and Back hold on Exports, the double click is guarded; I1. D6 N/A. D7 N/A (no AI).
* D8 Orientation, 5: "Money › Exports", active menu item. D9 Flow, 5: 3 clicks to start an export (AG-6-31 §12), 2 to send.
* D10 Language, 4: N2. D11 Feedback, 3: the states are drawn, but a refused send in Everything shows nothing (I1).
* D12 Visual, 4: N1. D13 Access, 5: keyboard paths, axe 0 serious at 3 widths; at 200 % zoom (720 and 512 px CSS) no sideways scroll. D14 Team look, 4.
* D15 Speed, 5: Preparing then Ready in about 2 s; the preview loads 200 lines a page; no request per row.
* D16 Testability, 4: a pass and a fail for each Done-when line, but no test sends to a client without an email (I1). D17 simulated only. D18 Provenance, 5: the API's figures, Sample marked. D19 not yet evidenced (the walk's steps 4-5 are reached from here; the cases view comes later). D20 simulated only.

## BIC scorecard (EXPERIENCE §6)
| Check | Score | Evidence |
|---|---|---|
| BIC-01 to BIC-03 | N/A | no facts asked |
| BIC-04 Incomplete / invalid | Met | an empty from date gives "Choose the first day of the period."; a to before the from is refused at the field |
| BIC-05 to BIC-10 | N/A | no AI, documents, applications or task list |
| BIC-11 One primary | Met | "Send statement" in the panel footer; "Start export" (`fo7s5-statement-panel-1440`, `fo7s5-exports-start-1440`) |
| BIC-12 | N/A | no filing |
| BIC-13 Errors in place | Not met | I1: the API's "<client> has no email address on file…" is not shown in Everything; in Dates it sits under the To *date* |
| BIC-14 Tooltips | N/A | no chip or figure needing one beyond the words shown |
| BIC-15 to BIC-17 | N/A | |
| BIC-18 States | Met | Loading, empty ("No entries for this client in this period."), Preparing, Ready, Failed, Expired, not found, no access |
| BIC-19 Low load | Met | one heading per panel, red only for errors, counts say "rows" (`fo7s5-exports-ready-1440`) |
| BIC-20 Accessible | Met | Tab and Enter open the panel, Escape returns focus; Tab order on Exports is From, To, the 7 boxes, Start; 1024 and 200 % with no sideways scroll |

## Findings
**I1 (Important; bug class "error swallowed, field mis-mapped"):** `web/src/modules/client-money/statements/send-statement.tsx:159,167,194`.
* **The routing:** `send()` maps an API refusal naming `to` to the To date field (`shown`), and the banner skips it (`!(refusal.field === "from" || refusal.field === "to")`).
* **Why that loses it:** FO-7r answers 422 `to` when the client has no email address or one that cannot receive mail (`api/.../reports/send.ts:83-84`), and when the period has over 5,000 lines (`send.ts:122`). In **Everything**, the default and the concept's walk step 4, no date field is rendered.
* **Reproduced on :4443:** a client with no email; click "Send statement". The API answers 422 "NoMail… Sample has no email address on file: add one first. Nothing was sent.", but the panel shows no alert, no banner and no result. Send is enabled again, and the panel still says "Their email address on file".
* **In Dates:** the same words appear under the To *date* field.
* **Money and safety:** nothing is sent, but the person cannot tell, and may think the statement went out.
* **Fix:** show a `to` refusal in the "Nothing was sent" Notice. Keep it on the To date field only in Dates mode, and only when it is about the dates; for example, route by the local check, or show the banner whenever the To date field is not rendered.
* **Test first:** in `check_fo7s5`, a client with no email, then Send in Everything, then `[data-statement-refusal]` contains "has no email address on file", and no `statement.sent` audit line is written.

**N1 (Nit; "preview overclaims"):** `send-statement.tsx:197`.
* The heading "What <client> gets" sits over a preview that leaves out what the PDF prints: the summary, and the "Held in trust for …" lines (`statement-document.ts:50`; AG-6-28 r3).
* Fix: title it "Statement lines" (or similar), or add the held-in-trust lines.

**N2 (Nit; "mixed date formats"):** `exports/contract.ts:55` and `send-statement.tsx:81` use `en-CA` `toLocaleDateString`, which gives "Dec 7, 2026" and "Nov 30, 2026".
* The same card's heading uses `day()`: "1 Nov 2026".
* The concept writes "17 Nov 2026, 23:10". Use one format, `day()`'s.

**P1 (Pre-existing; "ambiguous error field"):** FO-7r's send route names `to` for both the recipient address and the to date (`send.ts:83-84` vs `115,122`).
* This is the root of I1's ambiguity. Log it for an API row, for example a `recipient` field. It is not fixed here.

## Questions (left out, for the Lead's rows, P-582)
* **Send statement from a case's Money view:** concept (j) names one, and FO-7r takes `caseId`. It waits on `/money/cases/:id` (FO-7s3b part 1b).
* **Credits file:** concept (j) and AG-6-31 r1 list six files. Should the concept be updated to name Credits?
* **The Monthly check file:** waits on FO-7m part 2.
* **The Payments CSV's "received into" column while trust is off:** gap G17. I did not check it here.

## What I could not check
* A real screen reader, and an intended user's unaided walk (D17, D20).
* The HELD daily-cap state and the NOT_SENT state in a browser.
* A Failed export in a browser.
* `graph.mjs` exits 0, but its 29 pages do not parse the `/money/*` module routes (as noted in earlier reviews).

Reviewer: Changes ec24e41951731b2426c27060dab5c596b42e92f5

## Round 2 (diff only, P-277: `git diff ec24e41..c6bba7e`)
Same reviewer, 30 Nov 2026. Head **`c6bba7e50c974378c47e0e7dfb8a9e117d3bc5e0`**. I read only the diff: 4 code files (`send-statement.tsx`, `exports/page.tsx`, `exports/contract.ts`, the check) and the records. Isolated copy `rev2_fo7s5` on :4446 (never :4400), `AI_LIVE=off PLATFORM_IDENTITY=local`, US$0, stopped and removed at the end. `check_fo7s5_statements_browser.ts 4446 xr_studio_rev2_fo7s5`: **30/30 PASS** on my copy. My probe script is in the scratchpad (not committed). Risky PR (money, REVIEW.md §5): the one round-1 Important is fixed.

### Summary
**0 Important, 2 Nit, 0 Pre-existing** (new in this round; P1 from round 1 stays logged for an API row). Journey score 10/10 (pass; see the round-2 section of `journey-test-reviewer-fo7s5-2026-11-30.md`).

### Round-1 findings
* **I1 / break M1 (refusal swallowed): fixed, and the screen-side root cause is fixed.**
  * `send-statement.tsx:95,132`: a `to` refusal never goes to the To date field and always shows in "Nothing was sent". Only a `from` refusal in Dates stays on its field.
  * The API's ambiguous `to` (P1) is left alone; this is the safe reading of both its meanings.
  * The new check "S3 fail (review I1)" fails without the change, because before it `[data-statement-refusal]` never appeared. It asserts the words, no `statement.sent` line, and that Send is enabled again.
  * Probe in **Dates** (from date only) on a client with no email: the banner reads "… has no email address on file: add one first. Nothing was sent." and there is no red text under either date field.
* **N1 (preview overclaims): fixed.** The heading is now "Statement accounts" (`:135`), and a note says what the PDF adds (`:45`).
  * **BR-1 (Trust words only while trust shows) holds.** The note mentions "money held in trust" only when `first.trustShows`, and the S1 fail check (trust Unanswered: no trust word) passes.
* **N2 (mixed date formats): fixed.** `at` uses `day()` (`send-statement.tsx:16`), and `whenWords` gives "7 Dec 2026, 23:10 UTC" (`contract.ts:53-57`); see N4.
* **Break m1 (export double start): fixed.**
  * `exports/page.tsx:93-99` keeps one export id per form and adds a ref guard.
  * Checked against the questions in the brief:
    * **No changed period under an old id:** the id is cleared on every change to From, To or a file box (`:104,105,112`). `offered` is fixed for each mount, and a new form (Start another export, Back) mounts with a fresh ref.
    * **Probe:** a POST aborted by the network and retried unchanged reused the same id, which the API answers once (`exports.ts:93-109`). A retry after changing To sent a new id.
    * **Server backstop:** even if the client slipped, the API answers 409 "already used for another period", never a silent wrong export.
    * **The ref guard resets on error:** `onSettled` clears it on success and on error. In the probe, the second click after the abort went out.
  * The check "E1 (break m1)" counts jobs: 5 clicks in one task start 1 job.
* **m2 (stuck export has no way out): fixed.** "Start another export" now shows in every state (`:84`).
* **m3 (damaged address shows a blank form): fixed.** A present but malformed `?export=` says "Export not found" with a way out (`:136`). The no-access check still comes first (`:132`). Checked by "E3 (break m3)".
* **m4 (red date error before typing): fixed.**
  * The local period error shows only once a date is typed (`send-statement.tsx:95`).
  * With both dates empty, Send and Download PDF stay off, and the preview area says "Choose the dates to see the statement." (probe). So the off state is explained without red text.
* **m5 (long name overflows): fixed.** The description and heading no longer carry the name (`:112,135`), and the name's row keeps `[overflow-wrap:anywhere]`.
* **m6 (trust check failure is silent): fixed, but see N3.**
* **m7 (two fields labelled "To"): fixed.** The labels are now "From date", "To date" and "Send to" (probe).

### New findings in the diff
**N3 (Nit; bug class "rule leak in an error path"; BR-1 Trust words only while trust shows):** `exports/page.tsx:116,139`.
* The fix for m6 shows "Could not check the firm's trust setting, so the Trust ledger file is not offered." on any shortfall error other than 404.
* **Probe:** with the shortfall read forced to 500 on sample-solo (trust off), that sentence appears on a firm that must see no trust word.
* **Normal path is clean:** in that same firm with no forced error, the page has no "trust" word, because 404 means trust off.
* **Why a Nit, not Important:** it needs a server failure of that one read. The 403 route (a role with `billing:export` but not `invoice:show`) is not reachable today: every built-in role with export has `invoice:show` (`pf3_platform_tables/migration.sql:541-543,807-811`), and there are no custom roles yet.
* **Fix:** neutral words, for example "Could not load every file choice. Reload the page to try again."

**N4 (Nit; bug class "duplicated formatter", D3 Reuse):** `exports/contract.ts:55-56` copies `day()`'s month list.
* Fix: `` `${day(d.toISOString().slice(0, 10))}, ${d.toISOString().slice(11, 16)} UTC` ``.

### Questions (unchanged from round 1)
Nothing new is left out by this diff.

Verdict: Approve
Reviewer: Approve c6bba7e50c974378c47e0e7dfb8a9e117d3bc5e0
