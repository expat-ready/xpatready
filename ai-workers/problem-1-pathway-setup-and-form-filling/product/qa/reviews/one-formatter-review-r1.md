# Review r1: ONE-FORMATTER (branch `claude/runtime-one-formatter`, head fed093979771cef2fb24708320b36685b09431c5)

Round 1, full review against origin/main (merge base 3bc0a01d70). Reviewer: a fresh context that did not build it. Rules: root `REVIEW.md`, `product/rules/review-judgement-rules.md`.
Risky PR (REVIEW.md §5): it adds a route with a permission declaration (`@AnyStaff`), so each Important must be fixed or resolved with a reason before Approve.
Fix PR for QA-613 (staff times shown in the browser's zone) and QA-813's date part (ledger and statement written two ways): it fixes the **root cause** on the screens it moves (one formatter, always given a zone). The Leads list (`leads-page.tsx`, held by #6796) still has the symptom; the PR body names it.

**Summary: 2 Important, 3 Nit, 0 Pre-existing**

## What I ran
* `npx tsx --tsconfig studio/web/tsconfig.json studio/tests/check_one_formatter.ts`: 12 passed, 0 failed.
* `check_one_formatter_browser.ts` on an isolated copy (`review_onefmt`, port 4593, started and stopped in the same command): **9/9**, run twice.
* My own walk (scratch Playwright script, browser set to Asia/Tokyo, lead page as the Case Officer): Arrived read "1 Dec 2026, 22:30" at 678 ms after load. With `/api/platform/clock` answering 500, Arrived stayed `""` for 12 s with no notice (see Nit 2).
* Probe: `dateWords("2026-09-05T12:00Z", "UTC")` gives `"5 Sept 2026"` (Node 24.21, ICU 78.3). `dateWords("garbage", "UTC")` throws `RangeError: Invalid time value`.

## Checked and sound (no finding)
* **Hooks.** All 15 `useFirmZone()` calls are the first statement of a function component: ConfirmBody, ConflictStatus (before its early returns), both CheckRows, ExportLine, DeclinedNotice, DeclinedLine (before `if (!d) return null`), FirmSignCard, SignedFiles, RetainerBody, TemplatesBody, OwnerHistory, LeadBody, ListView, ProspectBody. None is conditional. Every moved caller is a React component. The one non-staff-looking user, `runtime/clients.tsx`, is a staff page with a staff token.
* **Route.** `FirmClockController` (`api/src/platform/settings/offices/routes.ts:48-54`) is `@AnyStaff`. The firm comes from `staffOf(r).firmId`, never from a parameter. `OfficeClock.zoneFor(firm, null)` goes through `firm()` → `firmScope`, the same path the bell and Needs you use. R1 shows a Read-only person gets 200 and no session gets 401. The zone is not sensitive.
* **`dateTimeWords`.** It builds the text from parts with `hourCycle: "h23"`, so midnight reads 00:00 (F3). The formatter cache is keyed by zone.
* **Missed callers.** tsc would refuse any `day(iso)` caller left without its zone in the four retainer files. I found none. The only `arrivedLabel` call without a zone is `leads-page.tsx:149`, as the PR says.

## Important
**I1. Four existing browser checks read the old text and will fail. The PR does not update them, and its suites line says `RESULTS_PENDING`.** Bug class: tests left on the old output. Each expectation below is the old en-CA text, and this PR writes "14 Dec 2026, 10:00" or "14 Dec 2026" instead:
* `studio/tests/journeys/j_110.ts:160-163` (J-110 W6): `expectWhen` is `Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" })` in the browser's zone. It is compared to the identity panel's `[data-checked]`, now `arrivedLabel(c.checkedAt, zone)`.
* `studio/tests/check_pf26s_export_browser.ts:210` (T3): `/^Download \(expires [A-Z][a-z]{2} \d{1,2}, \d{4}/` cannot match "Download (expires 14 Dec 2026, 10:00)".
* `studio/tests/check_fo6ds_r154_browser.ts:172`: `/signed on [A-Z][a-z]{2} \d{1,2}, \d{4}\./` cannot match "signed on 14 Dec 2026.".
* `studio/tests/check_fo5sd_declined_browser.ts:108,110,116,123`: `date = toLocaleDateString("en-CA", { dateStyle: "medium" })` ("Dec 14, 2026"), checked with `includes`, cannot match "declined version 1 on 14 Dec 2026, 10:00".

Fix: in each check, build the expected text with `dateWords`/`dateTimeWords` in the Sample firm's zone. This also makes J-110 W6 test QA-613 itself: it currently expects the browser's zone. Then run the four checks and replace `RESULTS_PENDING` with their results.

**I2. `lib/format.ts:15` and `:21` write September as "Sept" (en-GB CLDR). The money module and the house's other date writers write "Sep".** Bug class: locale data drift. Effects:
* The statement panel used `day()` (`client-money/invoices/contract.ts:67-71`, a fixed "Sep" table). It now writes "5 Sept 2026".
* The ledger and the statement now differ from the invoices and payments lists of the same Money module every September. That is QA-813's own class ("one date format"), coming back for one month a year.
* The repository already strips "Sept" where it uses en-GB: `web/src/modules/platform/terms/contract.ts:30` and `api/src/platform/audit/firm-read/render.ts:43`.
* F1-F4 test only December and March, so nothing catches it.

Fix: take the month from a fixed table, or apply `.replace("Sept", "Sep")` to both functions. Add an F line for a September date.

## Nit
**N1. A moved file could drop the zone again and still pass the guard** (`sales/time.ts:19`, `tests/check_one_formatter.ts:49`). Bug class: weak guard. `arrivedLabel(iso)` with no zone still compiles and falls back to the browser's zone, which is QA-613 itself. G3 only checks that the text `useFirmZone()` appears somewhere in the file, and G1 only bans `toLocale*` and `new Intl.DateTimeFormat`. Fix: G3 should also refuse an `arrivedLabel(` call with one argument in the MOVED files. After #6796, make `zone` required.

**N2. While the zone is null, the surrounding sentences break, and a failed `/platform/clock` blanks every time with no word on screen** (`firm-zone.ts:12`, `retainers/declined.tsx:18,37`). Bug class: silent failure state.
* While loading, the notice reads "Client A declined version 1 on ." and the conflict status reads "Cleared: no conflict found · Name, ".
* After the query's retries fail, every moved time stays empty for the whole session. My walk saw `""` and no alert.

Fix: leave out the "on <date>" or ", <time>" part while the zone is null. On a query error, show a short visible fallback (for example "time not available").

**N3. `dateWords` and `dateTimeWords` throw on an unparseable string** (`lib/format.ts:15,22`). Bug class: unguarded input. The retainer pages used `toLocaleString`, which wrote "Invalid Date". A bad value from the server now throws a RangeError and takes down the whole component. The inputs are server ISO strings today, so the risk is low. Fix: `if (Number.isNaN(Date.parse(iso))) return ""`, plus a line in F4.

## Questions (left-out work, P-582: the Lead adds rows)
1. Which zone should staff screens use: the firm's, or the reader's office? This is the PR's own question 3. The bell and Needs you use the reader's office zone (`notifications/routes.ts:42,67`). These screens use the firm's zone. For a firm with offices in several zones, the bell and the record beside it will disagree again. The Lead should confirm. I agree with the PR's recommendation: the firm's zone for records.
2. The Leads list (#6796) and QA-922, QA-311, QA-330 and QA-1129 are left out because other open PRs hold their files. They need the follow-up row the PR proposes.
3. QA-813's layout part is out of scope and QA-813 stays open: the Balance column at 400 px and breaks inside words.

## Journey test (reviewer role; the one score for this check)
**Journey:** a Case Officer whose laptop is set to Tokyo opens a lead and reads when it arrived, at 1440 and 375 px. I also ran a break pass with the time-zone route failing. Data underneath: `fo_lead.arrived_at` is 03:30 UTC on 2 Dec, and the screen shows the Toronto day, 1 Dec 22:30. The route follows a change of the firm's zone (Z1).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | L1: "1 Dec 2026, 22:30" |
| Next step obvious | 1 | Page unchanged apart from the value |
| Plain words | 1 | "1 Dec 2026, 22:30" |
| Feedback and state | ½ | Blank while loading; broken sentences (N2) |
| Correct data | 1 | Firm's day, not the browser's; Z1 follows the setting |
| Error recovery | ½ | Route failure leaves the times blank with no notice (N2) |
| Accessibility and screen sizes | 1 | axe 0 serious or critical at 1440 and 375 px; no sideways scroll |
| Speed | 1 | Filled 678 ms after load |
| Visual quality | ½ | Not inspected beyond the value; screenshots not reviewed |
| Trust and sources | 1 | Not applicable (no AI or sourced value); the zone is the firm's own setting |

**Score: 8.5/10**, a pass (8 or more and no 0).

Not tested: the retainer pages, the trust ledger and the statement in a browser (only the source guard G1/G2 covers them), a keyboard-only walk, a real screen reader, and an intended user's own walk (stays with the founder).

## Verdict
Changes. Fix I1 (update the four checks and run them) and I2 (Sep, not Sept, with a September test line). Both are small. Then ask for round 2 (diff only).

Reviewer: Changes fed093979771cef2fb24708320b36685b09431c5
