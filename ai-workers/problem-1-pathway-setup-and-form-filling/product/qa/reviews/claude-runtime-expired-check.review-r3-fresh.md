# Fresh review: PR #7008, QA612-EXPIRED-CHECK (R1.80 item, P-1025 founder decision, bug QA-612)

Reviewer: a fresh Claude reviewer with no earlier round on this PR (REVIEW.md §6). It reviewed the whole current head,
`c673409fa5224dd702980180bdb04baef939ed77` on branch `claude/runtime-expired-check`, against
`git diff $(git merge-base origin/main HEAD)..HEAD`, which covers 11 files. Risky PR (REVIEW.md §5)? No: it touches no money,
permissions, schema, migration or CI.

## Summary
0 Important, 2 Nit, 0 Pre-existing

The change fixes the root cause. Before it, the Send counted every row (`foIdentityCheck.count`). Now there is one rule,
`inDate` in `api/src/front-office/compliance/identity/service.ts:71`. Three places use it: the Send's count
(`countingChecks`, `:74`), the list's `expired` (`:230`) and FO-13i part 2's past-expiry refusal (`:182`). "Today" is
read in the firm's time zone through `firmToday` (`:67`). The expiry day still counts, and so does a check with no expiry.
The panel shows only the server's `expired` flag (`identity-panel.tsx:75`, `:212`). It never repeats the date rule.
Each "Done when" line is proved by a named test, and each of my two mutations made that test fail.

## Runs (isolated, port 4431, never :4400; the working tree is restored, and `git status` shows only this file)
| Command | Exit | Result |
|---|---|---|
| `tsx --tsconfig api/tsconfig.json tests/check_qa612_expired_check.ts` | 0 | 9 passed, 0 failed |
| `tsx --tsconfig api/tsconfig.json tests/check_fo13i_identity.ts` | 0 | 27 passed, 0 failed |
| `isolated.sh rt_qa612 4431 start PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500` + `check_fo13s_identity_browser.ts 4431 xr_studio_rt_qa612` | 0 | 39/39 passed (both QA-612 cases included) |
| Mutation 1: `inDate` `>=` changed to `>` (service.ts:71) | 1 | 4 passed, 5 failed (the expiry-day record, `expired:false` and Send cases) |
| Mutation 2: the Send goes back to the old `foIdentityCheck.count` (retainers/service.ts:627) | 1 | 8 passed, 1 failed ("Send for a signer whose only check's passport expired yesterday … still warned") |

Both mutations were restored with `git checkout --`. Note: with plain `tsx` and no `--tsconfig api/tsconfig.json`, both
API suites stop at the decorator error. Their header lines (`tsx studio/tests/…`) leave the flag out. The same is true on
main, so this is not raised against this PR. I did not rerun the 21 related suites that the PR body lists; the PR's
GitHub checks run them.

## Findings
1. **Nit**, "two reads for one answer". `api/src/front-office/retainers/service.ts:627-628`: `countingChecks` reads the
   signer's checks, and a second query (`foIdentityCheck.count`) then decides between "no" and "no in-date". If a check
   is recorded between the two reads, only the wording can change; the warning code and the Send stay correct. Fix:
   have `countingChecks` return `{ total, counting }` from its one `findMany`, and derive `onlyExpired` from that.
2. **Nit**, "stale record". In `product/qa/reviews/claude-runtime-expired-check.pr-body.md`, the "Docs read" line says
   "Prisma `count` with an OR on a DATE column". The code no longer does that: since 6f1e66257c it uses `findMany` and
   then filters with `inDate`. Fix: say "none (no new library API)".

## Checked, nothing found
* Every API caller was grepped for identity checks (`foIdentityCheck`, `NO_IDENTITY_CHECK`). The person export, firm
  export and demo seed only list checks, and decide nothing. The web `IdentityCheck` schema is parsed only inside
  `compliance/identity/`, so the new required `expired` field breaks no other screen.
* The `@db.Date` column (`prisma/schema/front-office-compliance.prisma:121`) reads back as UTC midnight, so
  `toISOString().slice(0, 10)` is the stored date. The firm's today comes from the firm's zone setting, not the server's.
* The audit line keeps the code `NO_IDENTITY_CHECK`, and its summary says "no in-date". The panel's
  `expiredOnlyLine` (`contract.ts:34`) matches the Send's wording word for word, as BR-9 (the panel repeats the Send's
  warning) requires.
* The legal point is marked "Unconfirmed: no counsel" in the code, the tests and the PR body (AGENTS.md rule 4). There
  are no personal names. The §9 judgement rules were checked, and none is breached.

## Journey test (reviewer role, short pass; score 9/10)
The pass ran in a headless Playwright browser on an isolated copy (:4431). The data was seeded in the table, because the
API refuses a past expiry. The script is outside the repository and is not committed.

| # | Persona and goal | Result |
|---|---|---|
| J1 main | A Case Officer opens a lead whose only passport expired last year | Held: the row shows "Expired" beside "Nov 9, 2025". The panel shows "No in-date identity check is recorded for Client Expired One Sample." and what to do next. It loaded in 634 ms |
| J2 alternate | A lead with one expired check and one in-date check | Held: 1 "Expired" mark and no warning |
| J3 edge | A lead with a check with no expiry plus one expired check | Held: the expired row is marked, there is no warning, and the no-expiry check counts |
| J4 recovery | From J1, record a passport check that is in date through the panel | Held: the drawer closes and the warning goes without a reload. The database holds 2 rows, as expected |
| J5 wrong role | Read-only staff open a lead where every check has expired | Held: 2 marks and the in-date warning with the existing "needs a role" line. There is no Record button |
| J6 narrow | J5 at 400 px | Held: no sideways scroll (0 px overflow) |

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 to J5 |
| Next step obvious | 1 | The warning says to record a check of a current document, and Record a check sits beside it |
| Plain words | 1 | "Expired" and "No in-date identity check …". These are short and match the Send's warning |
| Feedback and state | 1 | J4: the warning clears after Save |
| Correct data | 1 | J4 database count. The QA-612 suite checks the answer and the audit line |
| Error recovery | 1 | J4 |
| Accessibility and screen sizes | 1 | The suite's axe check on "the lead page with an expired check" passed. J6 at 400 px held |
| Speed | 1 | 634 ms from opening the lead to the panel's content |
| Visual quality | 1 | The danger mark sits beside the date and the warning sits above the list (screenshot from J1) |
| Trust and sources | ½ | The rule is the firm's own (P-735), and the code marks it "Unconfirmed: no counsel". The screen shows no source for it. A panel left open past the firm's midnight updates only when the list loads again (Question 1) |

Pass (9, no 0). Not tested: a real screen reader, an unaided walk by an intended user (D17/D20 stay with the founder),
a headed browser, and the retainer page's own display of the Send warning (the API suite covers its words). Five
console 403 "Failed to load resource" lines came up across the run. I did not trace them to a page, and the identity
panel's own reads all loaded, so they are not raised against this diff.

## Questions (left out of this row, P-582 named left-out work; already in the PR body)
1. A panel left open past the firm's midnight shows "Expired" only after the list loads again. The Send always decides on
   the server.
2. A retainer already sent is not warned again when its signer's document expires later. The tech lead decides whether
   a follow-up row is wanted.

Fresh reviewer: Approve c673409fa5224dd702980180bdb04baef939ed77

Verdict: Approve
