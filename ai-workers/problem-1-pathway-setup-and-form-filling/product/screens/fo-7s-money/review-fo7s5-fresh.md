# Review (fresh reviewer, REVIEW.md §6): FO-7s5 (R1.111): Send statement and Money › Exports

Fresh reviewer (Opus 5.5), with no earlier round on PR #4403, 30 Nov 2026. I reviewed the **whole head** `c602f6aa297de917d47c7beaa6693c7ee09a9671` (`git diff origin/main...HEAD`, 14 files: the web module, two checks, MODULE.rows and records; no `api/`, schema or migration).
* **Judged against:** `task-spec.py FO-7s5` (AG-6-28, AG-6-31, AG-14-39) and `concept-payments.md` (j).
* **Earlier rounds:** I read `review-fo7s5.md` and `break-report-fo7s5.md` for context only.
* **Running copy:** isolated `fresh_fo7s5` on :4448 (never :4400), `AI_LIVE=off PLATFORM_IDENTITY=local`, US$0, stopped and removed at the end.
* **Risky PR:** it touches money screens (REVIEW.md §5).
* **Journey report:** `journey-test-reviewer-fo7s5-fresh-2026-11-30.md`.

## Summary
**0 Important, 2 Nit, 1 Pre-existing.** Journey score **9.5/10** (pass). Screen-review verdict: **Ship**.
* **The builder's suite on my copy:**
  * Runs 2, 3 and 5: 30/30.
  * Run 1: 29/30. The S3 focus check failed once (N1).
  * Run 4: stopped at step 27. My own curl sign-in as user-S replaced the suite's session, so this was my interference, not the PR's.
* **`utc-day-check.py <merge-base>`:** ok. The two `// utc-day:` marks are justified: export periods and link ends are cut in UTC, as the API's "Period cut in UTC" column says.
* **Probe** (scratchpad, not committed):
  * After a send, focus landed on the result 32 of 32 times, checked both at once and 1.5 s later.
  * Shortfall read forced to 500: the page says "Could not load every file choice. Reload the page to try again.", with no trust word and 6 files.
  * A forced 409 on Start: the page says "This export could not start. Start the export again.", the next Start sends a **new** id, and the export queues.
  * 1024 px and 200 % zoom (720 and 512 CSS px): no sideways scroll on Exports or the panel; no page errors.

## Done-when lines (task spec)
| Line | Result | Evidence |
|---|---|---|
| Trust movements while trust is on; two currencies kept apart | Met | S1 checks: 4 blocks, closings equal the API's, the cross-currency sum "2,055.50" appears nowhere; trust Unanswered shows no trust block or word |
| No schedule control | Met | S2 scan, plus a planted "Send monthly" control that the scan catches |
| Empty period: header-only files and "No records" | Met | E1: January 2001, 7 files each say "No records in this period", the Payments CSV is its header only |
| No `agent/billing:export` means no Exports | Met | E2: a Case Officer's menu is Invoices, Payments, Trust, and the page says "You do not have access to exports" |
| Link expires; another firm's link gives 404 | Met | E3: 410 and the Expired words; sample-solo gets "Export not found" and the file 404, while the firm's own link gives 200 |
| Keyboard; axe 0 serious; three widths | Met | K checks at 375, 1024 and 1440 px, plus my zoom probe |

## Concept fit (j)
* **Send statement:**
  * Everything is the default.
  * Send to is the client, read-only, with no Cc.
  * The wording "Your statement" is fixed and marked Sample.
  * Preview and PDF come from FO-7r.
  * Success says "Statement sent to <client>".
  * The button is absent without `agent/invoice:issue` (`send-statement.tsx:145`).
  * Refusals appear in the API's words, including the no-email and the 5,000-line refusals (`:197`).
* **Exports:**
  * Period, checkboxes, and one primary Start export.
  * Trust ledger only while trust shows (`exports/contract.ts:21`).
  * Preparing, then Ready, Failed and Expired, in words.
  * "Start another export" is shown in every state.
* **The rounds' builder choices hold:** Credits file, 7-day link marked Sample, `?export=` in the address, 409 gives a fresh id (`page.tsx:154`).
* **Rule 12 (REVIEW.md §9):** every file in the diff belongs to the row. The `check_fo7s1` edit follows from the new menu item.

## Code
* **Server authorisation:** unchanged routes, already guarded by FO-7r (403 or 404 by key and firm, reconfirmed in E2 and E3).
* **No request per row:** the preview pages 200 lines at a time.
* **Double sends:** guarded by a ref, and one export id per form (E1 m1: 5 clicks give 1 job).
* **Data parsing:** zod parses data at the edge, and no code word reaches the screen.

## D1-D20 (one line each)
D1 5 every Done-when line tested · D2 5 server figures, zod · D3 4 N2 · D4 N/A · D5 4 reload/Back/double click hold; N1 · D6-D7 N/A (no AI) · D8 5 "Money › Exports", active item · D9 5 three clicks to export, two to send · D10 5 plain words, neutral outage line · D11 5 every state drawn · D12 4 team look (`fo7s5-exports-empty-1440`, `panel-1024`) · D13 4 axe 0 serious, keyboard; N1 · D14 4 · D15 5 Ready in about 2 s · D16 4 a pass and a fail per line; N1 flake · D17 simulated only · D18 5 Sample marked · D19 not evidenced (the case view comes later) · D20 simulated only.

## BIC scorecard (EXPERIENCE §6)
BIC-04 Met (field words for empty and reversed dates) · BIC-11 Met (one primary per surface) · BIC-13 Met (refusals in the banner; a `from` refusal on its field) · BIC-18 Met (Loading, empty, Preparing, Ready, Failed, Expired, not found, no access) · BIC-19 Met · BIC-20 Met, with N1 · all others N/A (no facts asked, no AI, documents, filing or tooltips).

## Findings
**N1 (Nit; bug class "focus before render race / flaky check"):** `statements/send-statement.tsx:168`.
* **The code:** `setDone(r); requestAnimationFrame(() => result.current?.focus())` relies on the frame landing after React's commit.
* **What I saw:** the suite's check "after sending, the result has focus" (`check_fo7s5…:191`) failed once in 5 runs on my copy. My 32 targeted tries did not reproduce it, so it is intermittent.
* **Effect:** when it misses, focus falls to the page body as Send is removed. The Notice is `role=status`, so the result is still announced.
* **Fix:** focus in `React.useEffect(() => { if (done) result.current?.focus(); }, [done])`. In the check, wait with `expect.poll` (or `waitForFunction`) before reading `activeElement`.

**N2 (Nit; bug class "duplicated helper", D3 Reuse):** `exports/page.tsx:81-95` and `statements/send-statement.tsx:84-95` each copy the fetch-with-token, 401 and blob-save code that the invoice PDF already has.
* **Fix:** one shared `downloadWithToken(url, name)` in a later tidy-up.

**P1 (Pre-existing; bug class "concept mismatch in API output", gap G17):** on sample-solo (trust off), FO-7r part 3's Payments CSV header still carries `received_into`. Concept (j) says that column is absent while trust is off.
* **Where:** API, outside this PR's touch list (`api/src/client-money/reports/exports.ts`).
* **Action:** log it for an FO-7r row.

## Questions (left out, for the Lead's rows, P-582)
* **Send statement from a case's Money view:** waits on `/money/cases/:id` (FO-7s3b part 1b).
* **Credits file:** should concept (j) name it?
* **Monthly check file:** waits on FO-7m part 2.
* **G17 above:** goes to an FO-7r row.

## What I could not check
* A real screen reader, and an intended user's unaided walk (D17, D20).
* A Failed export in the browser.
* The HELD and NOT_SENT send states in the browser (pure `sentWords`, read only).
* `graph.mjs`: it exits 0, but it does not parse `/money/*` module routes, so GRAPH.md names nothing for this screen (as in earlier reviews).

Verdict: Approve
Fresh reviewer: Approve c602f6aa297de917d47c7beaa6693c7ee09a9671
