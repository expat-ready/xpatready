Title: screens: bulk Minor fixes, group G (raw errors and money robustness) — QA-912, QA-845, QA-615, QA-282, QA-1346 (b), QA-1190 (2)

No migration. No shared contract changed. Live AI off, US$0.

Touches: prototype/studio/api/src/client-money/trust/reads.ts, prototype/studio/api/src/client-money/trust/list.ts, prototype/studio/tests/check_fo7v_reversals.ts, prototype/studio/web/src/modules/client-money/trust/requests/prepared-actions.tsx, prototype/studio/tests/check_fo7s3r_trust_request_list_browser.ts, prototype/studio/api/src/client-money/invoices/drafts.ts, prototype/studio/tests/check_minor_g_draft_busy.ts, prototype/studio/api/src/main.ts, prototype/studio/tests/check_minor_g_browser_401.ts, prototype/studio/tools/demo-golden.sh, prototype/studio/tests/qa/check_qa1190_golden_words.cjs, prototype/studio/web/src/modules/platform/messages/templates/templates-page.tsx, prototype/studio/tests/check_minor_g_template_missing.ts

**Bulk Minor lane G (raw errors and money robustness).** Item: none (lead). The founder asked on 16 Dec for bulk PRs so the open-bug count moves. Each bug is fixed in its own commit with a check that fails before and passes after. Builders never edit qa/BUGS.md (P-314): qa closes the rows on its retest.

Duplicate check: searched open PRs' bodies (46 open PRs, REST, 16 Dec ~23:1x IST), every origin `claude/` branch's own `qa/reviews/<branch>.pr-body.md` (400 newest), `qa/BUGS.md` and main's commit subjects since 4cb1d34531; no open PR is lane G or of this kind. Found and skipped below.

## Plan (step 1 map, on origin/main 236fd5dd13)
The file list above was checked with `touch-overlap.py` (open PRs' files read over REST into `TOUCH_PRS`: a cloud session cannot use GraphQL): exit 0, no open PR changes any of them.

| Row | Still on main 236fd5dd13? | Fix | Check (fails on main, passes here) |
|---|---|---|---|
| QA-912 | yes: `trust/reads.ts:39`, `list.ts:62` sum payments gross | a request's paid amount is net of the corrections against its deposit, as the cancel's own rule reads it (`netPaid`, one SQL piece for both reads) | `check_fo7v_reversals.ts` QA-912 (3 lines): 30/31 on main's reads, 31/31 here |
| QA-845 | yes: the refusal lives in `PreparedActions`' own state | a CANCELLED or ALREADY_SENT refusal (Send, Edit amount, Don't send) goes to the page's status line (`useActionAnswer`, as a warning, focus on it), which outlives the row's actions | `check_fo7s3r_trust_request_list_browser.ts` QA-845: 23/24 on main's web build, 24/24 here |
| QA-615 | yes: the four draft transactions set no limits; P2028 is a 500 | `DRAFT_TX` (maxWait 10 s, timeout 20 s) on create, add a line, Bill-to and case; P2028, a write conflict, a lock wait that ran out or a line position taken at the same moment → 503 `DRAFT_BUSY` in words | `check_minor_g_draft_busy.ts` (new, no server): fails on main, 10/10 here |
| QA-282 (file-address part) | yes: the 401 as raw JSON | the one error filter answers a GET that asks for a page first (a browser's Accept: text/html) with a 401 page "Sign in to open this" and a Sign in link; the app's calls keep the problem answer | `check_minor_g_browser_401.ts` (new): 2/3 on main's API, 3/3 here |
| QA-1346 (b) | yes: "No such template · No such template." | a 404 reads "Template not found", one sentence, the way back, as the other pages | `check_minor_g_template_missing.ts` (new, browser 1440 px): 2/3 on main's web build, 3/3 here |
| QA-1190 (2) | yes: curl's "Failed to connect" line first | the first curl runs with `-s` alone: one plain refusal line | `tests/qa/check_qa1190_golden_words.cjs` line (2): FAIL on main, PASS here; a real run on an empty port prints only "refused: no demo copy answers on :4479" |

Partly fixed rows stay open for qa: **QA-1346** (a), (c), (d) (offices, conflict checks, bookings pages: other files, not of this kind's one-line fix) and **QA-1190** (1) (stage keys: `api/src/demo-golden-check.ts`, changed by open #7442). QA-282's 1024 px part was already fixed (#7017).

Skipped or dropped (for qa and the tech lead):
* **QA-802:** named by open #7007 (WORDING-RUNTIME-FORMS).
* **QA-869, QA-914, QA-541: already fixed on main** by 593c6e813c, 21cb4aaae0 and b7a392634a (bulk lane A, #7429, after the re-check's 4cb1d34531). qa can close them on retest.
* **QA-913:** its expected fix is a column on `money_invoice` (who made the pay link), so a migration: not a bulk Minor; recommendation: its own row.
* **QA-923** (`front-office/public-sign/sign-page.tsx`, changed by open #6838) and **QA-1330** (`web/src/runtime/cases.tsx`, changed by open #7410): touch overlap; after those merge.
* QA-175, QA-187, QA-190, QA-258, QA-259, QA-260, QA-281: bulk lane C (#7425).
* **QA-155:** a waiting line's id is the engine's derived id, not a stored line, and `POST /runtime/checklist-lines/:id/request` has no case in its path to find it by; a fix changes the checklist's contract (the list's ids or the route): its own row.
* QA-1351 (the 403 in the console): the call qa names (`App.tsx:111`) is now the `/_throw` page's, not the case pages', so the cause is not known without a walk; QA-1292: already fixed on main (bulk lane A's note).
* Pool: 10 to 15 was the aim; after lanes A to F and the open PRs' files, 6 rows of this kind were free, still failing and fixable in a Minor's size (2 of them in part).

## Done when; stop after 3 tries
* Each row's check above exits 0 here and fails on main's code.
* `run-suites.sh --only` on the touched areas' suites exits 0.
* The reviewer agent's normal round says Approve on the head.
* Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: QA-912 — put back the gross sum in `trust/reads.ts` (`netPaid` → `sum(p.amount_minor)`) → `check_fo7v_reversals.ts` QA-912 fails (30/31; run on main's reads: the request read paid 40000, Paid).

Docs read: none (no new library API)

## Explainer
What changed: a trust request's paid amount now nets out reversals; a stale tab's Send on a cancelled deposit request says why; draft invoice writes under load answer "try again" in words; an API address opened in a browser while signed out is a page with a Sign in link; a wrong template id reads "Template not found"; the golden demo command's refusal is one line.
Why: open Minor rows of one kind (words people see on an error, and money paths that need a netted sum, a lock or a limit), the founder's ask of 16 Dec.
What could break: the trust request list and page (paid and status), the prepared deposit request's actions, draft invoice writes, every API 401 answered to a browser page request, the template page's error.

## Checks and results
In progress.
