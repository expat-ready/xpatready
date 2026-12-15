Title: [Critical QA-1210] runtime + screens: GJ14-FIX — status expiry on an app-recorded decision (QA-1210) and "Add status expiry" in Government steps (QA-1211)

No migration. No new route. One shared contract field added: `MilestoneView.decisionId` (`contracts/milestones.ts`, additive; null on every step but a status expiry).

**GJ14-FIX (Lead 1's row, comment of 14 Dec 12:5x IST on #7051; Item R1.80), runtime + screens, US$0, live AI off, cloud lane.** Fixes the two findings that keep GJ14 "Renewal or extension" at fail in `qa/golden-journeys-2026-12-14b.md`.

## Explainer
What changed:
* **QA-1210 (Critical).** `POST …/milestones/status-expiry` refused every decision recorded through the app with 409 DECISION_SUPERSEDED. Cause: `case_decision.recorded_at` is stamped by `now()` in microseconds; the service counted "later decisions on the filing" with `recordedAt > d.recordedAt`, where `d.recordedAt` is the millisecond `Date` Prisma read back, so a decision was later than itself. The count is now one SQL statement that compares the rows in the database (`x.recorded_at > d.recorded_at`, or the same stamp and a greater id), never a round-tripped timestamp (`api/src/features/case-status-expiry.ts`).
* **QA-1211 (Major).** The case page's Government steps now lists, for each filing whose latest decision is Approved and has no status expiry open, "Approved for <person>, decided <date>" with an **Add status expiry…** button. Its dialog takes the status end date from the letter and an optional reference, and posts to `…/milestones/status-expiry` with one idempotency key per opening. Refusals in plain words: 422 DATE_PAST, DATE_TOO_FAR and BEFORE_DECISION at the date field; 409 STATUS_EXPIRY_EXISTS, DECISION_SUPERSEDED, DECISION_REFUSED, CASE_CLOSED and IDEMPOTENCY_KEY_REUSED in the dialog with "Nothing was changed." A lost staff sign-in keeps what was typed, as the section's other dialogs do (`web/src/runtime/milestones.tsx`).
* To know which filings already have one, the step view names its decision (`decisionId`, from the column migration 20261213150100 added).

Why: GJ14 counts only when walked by screens (P-1009); the qa lane's walk failed on these two lines.

What could break: (1) the status-expiry route's superseded check (now SQL; K5 keeps both its old cases and adds two); (2) Government steps for every case (one more read, `useCaseDecisions`, already shared by the decision panel and the header: the same query key, so no extra request); (3) the three dialogs share one draft keeper (`keep`), which retired two `react-hooks/immutability` suppressions.

## What and why
* `api/src/features/case-status-expiry.ts`: the later-decision count in SQL (firm, case, filing `is not distinct from`, kind DECISION).
* `api/src/features/case-milestones.ts`, `contracts/milestones.ts`: `decisionId` on `MilestoneView`.
* `web/src/runtime/milestones.tsx`: the offers list, `ExpiryDialog`, plain words for the codes above, the decisions read refreshed after a write.
* `tests/check_sa1b_keydates.ts`: K5 adds a decision stamped `15:00:00.123456Z` (as `now()` stamps) and a correction 333 µs later in the same millisecond.
* `tests/check_gj14fix_status_expiry_browser.ts` (new): the act walked by screens (e1-e4), including a correction to Refused made meanwhile (e4).
* Breaker m2: the date picker offers today to 10 years ahead (what the API accepts; the API still decides, in the firm's zone).
* `tests/qa/check_qa_gj14_renewal_screens.ts`: taken unchanged from `claude/qa-golden-journeys-20261214b` (the qa lane's check; also on that branch's PR).
* Module rows: `api/src/features/MODULE.rows/GJ14-FIX.md`, `web/src/runtime/MODULE.rows/GJ14-FIX.md`.

## Done when; stop after 3 tries on any one check
* `check_qa_gj14_renewal_screens.ts` passes with no test-only truncation, twice: **26/26, twice** (see the note on the count below).
* `check_sa1b_keydates.ts` green: **30/30**.
* `check_gj14fix_status_expiry_browser.ts`: **23/23**.
* Reviewer and breaker rounds (results below).

Mutation: restoring the old `tx.caseDecision.count({ … recordedAt: { gt: d.recordedAt } … })` makes `check_sa1b_keydates.ts` fail "SA1B K5 pass (QA-1210): an approval recorded at a sub-millisecond time … is its filing's latest decision" (29/30, exit 1). Tree restored after. Second mutation (breaker M1): dropping the decisions refresh from `useSend`'s `refresh()` fails "GJ14-FIX e4 pass: without a reload, the offer is gone once the filing's latest decision is a refusal" (21/23, exit 1). Tree restored after.

Docs read: none (no new library API).

**Note on 27/27 (for the Lead and qa):** the qa check has 27 lines only when its "k2 cause" line runs, and that line runs only after a 409 DECISION_SUPERSEDED, to apply the test-only truncation. With QA-1210 fixed the 409 never comes, so the truncation never runs and the check has 26 lines: 26/26 is the "no truncation" result. Its k2 "by screens" line passes on its static search of `web/src` for the route; `check_gj14fix_status_expiry_browser.ts` walks the act itself.

## Checks and results
* On head 833fdcb6d7 (after breaker round 1):
  * `check_qa_gj14_renewal_screens.ts`, fresh isolated copy `qa_gj14` :4476 each run: **26/26 exit 0, twice**.
  * `check_gj14fix_status_expiry_browser.ts`, isolated copy `gj14fix` :4477: **23/23 exit 0**.
  * `check_sa1b_keydates.ts`: **30/30 exit 0**.
* Earlier, on 92bc9cf402 / 98b98717fc:
* `check_sa1b_keydates.ts` (scratch database): 30/30, exit 0.
* `check_csdl3_milestones.ts` (neighbour, the step view): 43/43, exit 0.
* `check_csdl3_milestones_browser.ts` (neighbour, Government steps by screens), isolated copy `csdl3b` :4651: 22/22, exit 0.
* `check_qa_gj14_renewal_screens.ts`, isolated copy `qa_gj14` :4476, PLATFORM_IDENTITY=local, AI_LIVE=off, fresh copy each run: run 1 26/26 exit 0, run 2 26/26 exit 0; the k2 API line: 201 on the decision recorded by the dialog a moment before.
* `check_gj14fix_status_expiry_browser.ts`, same kind of copy: 20/20, exit 0 (axe clean on the open dialog and on the case page after; no sideways scroll at 400 px; no page error).
* `npm run typecheck`: no new type errors (15 known, 0 fixed). eslint on the changed files: clean.
* `module-cards.py pr`: fails only on `api/src/MODULE.cases.md` at 41 lines, which is 41 lines on origin/main too (not touched here).

Card unchanged: row fragments added instead (P-712).

## Reviews
* **Reviewer round 1** (fresh, on 502acdd27d): Approve, 0 Important, 1 Nit; journey score 9.5/10. Its own runs: browser check 20/20 twice, qa check 26/26, sa1b 30/30, csdl3 43/43. Nit 1 (decisions read not refreshed after a 409): fixed in f772b3c091. Full: `prototype/studio/screens/GJ14-FIX/review.md`.
* **Breaker round 1** (on 502acdd27d): 1 Major, 1 Minor; QA-1210's server fix held under every attack (corrections, same-microsecond tie, 6 parallel posts → one 201, idempotent replays, other firm 404, READ_ONLY 403 and no offer, closed case, 10-year limit, hostile text, family case, sign-in lost, keyboard, 200% zoom). M1 (stale offer after DECISION_SUPERSEDED / DECISION_REFUSED until a reload): fixed in f772b3c091, proven by e4 in 833fdcb6d7 (mutation 21/23). m2 (date picker limits): fixed in 833fdcb6d7. Out of scope, noted: a family case's status expiry line does not name whose it is (SA1B-KEYDATES), 15 px sideways scroll at 320 px from the case index links, READ_ONLY 403 on GET …/decisions, control characters in a reference refused with length words. Full: `prototype/studio/screens/GJ14-FIX/break-report.md`.
* **Reviewer round 2** (fresh, diff `502acdd..833fdcb6d7`): Approve 833fdcb6d7c3560929b94ae5a45a77388667c553, 0 Important, 1 Nit; journey score 9.5/10. Its runs on copy `rv2_gj14` :4480: browser check 23/23 on two fresh copies, qa check 26/26 (k2 API 201). Nit (on 29 Feb the picker's max is 2038-02-29, an invalid date the browser ignores for that one day): left as is: the picker is a hint only (the form is `noValidate`), and the API refuses a date past the 10-year limit in words at the field, writing nothing.
* **Reviewer round 2, whole head** (fresh, on ff00f14cdd, after the session was restored; the earlier round-2 reviewer had in fact finished): Approve ff00f14cddcbbfcd6275fb1424ff37206d408a28, 0 Important, 0 Nit; journey 9.5/10. Its runs on copy `rv3_gj14` :4481: browser check 23/23 twice, qa check 26/26, `check_csdl3_milestones_browser.ts` 22/22 (Record and Cancel share the changed `useSend`), eslint clean.
* **Code head:** 833fdcb6d7c3560929b94ae5a45a77388667c553. Every commit after it changes only this body and `screens/GJ14-FIX/review.md` (`git diff --stat 833fdcb6d7..HEAD`).

## pr-suites part 13 (Lead 3, 15 Dec)
* The usage line of `check_gj14fix_status_expiry_browser.ts` is now the form run-suites reads: `zsh studio/tools/isolated.sh gj14fix 4477 start PLATFORM_IDENTITY=local AI_LIVE=off && tsx studio/tests/check_gj14fix_status_expiry_browser.ts 4477 xr_studio_gj14fix` (no `--ttl`, `trap` or `--tsconfig`, which its pattern refuses).
* Run through run-suites (`run-suites.sh --only check_gj14fix_status_expiry_browser.ts`), the walk first failed at e1 (9/10): at 03:23 UTC on 15 Dec the check's "yesterday" (UTC) was still today in the firm's zone (Toronto, 22:23 on 14 Dec), so the API rightly accepted it. A test bug, not a product one: e1 now types two days back. Then **23/23, PASS** through run-suites.
* Seen, not changed (qa's check): `check_qa_gj14_renewal_screens.ts` k3 also uses `inDays(-1)` for DATE_PAST and can fail the same way between 00:00 and ~05:00 UTC.

## Question for the tech lead (answered)
Both round-2 reviewers approved (833fdcb6d7 diff-only; ff00f14cdd whole head), but committing their review text moved the head. Asked whether the Approve line may name the final head or needs a round 3.
Lead 1's answer (via the desk, 14 Dec): no new review; the Approve stays on the whole-head round 2, ff00f14cddcbbfcd6275fb1424ff37206d408a28. The diff after it is `screens/GJ14-FIX/review.md` and this body only, so the records tail carries it. The Lead posts the line on the PR.

Staged (for the Lead to post):
Reviewer: Approve ff00f14cddcbbfcd6275fb1424ff37206d408a28
