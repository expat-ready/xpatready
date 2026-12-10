# Review round 1: PR #6248, R1.52-F3b (Move / un-file guard against a race), branch claude/runtime-move-from

Reviewed head `ab99288d5bcf1bbc76a6cb34837ae1d894c68ddf` against origin/main `61c19eec52` (full diff, round 1, REVIEW.md §6).
Not a risky PR (REVIEW.md §5): no money, sign-in, schema, migration or CI files.

**0 Important, 1 Nit, 0 Pre-existing**

## What the row claims, and what proves it
| Done when (BACKLOG R1.52-F3b) | Proof | Fails without the change? |
|---|---|---|
| A move with a stale `from` → 409 CHANGED, nothing moved, no mail.refiled line | `tests/check_pf19mi_inbound.ts` "F3b fail" (move to another record, same id of another kind, un-file) checks the codes, the audit count and `filed_id` | Yes. I removed the guard (`unmatched.ts` both `if (from && !this.filedAt(e, from)) changed();` lines) and reran: pf19mi 121 passed, 3 failed (F3b fail, F3b 422, then the check stopped); refile browser 19/21 (M2 and U3 red: `"r":"2|move,move"`, `"2|move,unfile"`). File restored with `git checkout`. |
| With the right `from` or none, today's behaviour holds | "F3b pass": right `from` in upper case moves, no `from` moves back; one line each with the right fromId/toId | Yes (asserted on the rows and lines) |
| The screen sends `from` | `tests/check_r152f3_refile_browser.ts` "F3b M5" (Move request body) and "F3b U3" (Un-file request body) | Yes (the body is read from the real request) |

Suites rerun by me on this head (runtime copies, ports +14000, never :4400): `check_pf19mi_inbound.ts` 147 passed, 0 failed; `check_r152f3_refile_browser.ts` 21/21.

## Code read (correctness, concurrency, authorisation)
* `api/src/platform/messages/mailbox/sync/unmatched.ts:173` and `:196`: the `from` check runs after `filedEmail` (key, mailbox and the record the person may open still come first, so no new way to learn where an email is filed: a caller who may not see the email gets the same 404 before `from` is compared). The write stays a conditional `updateMany` on the filing read (`:180`, `:199`), so a change between the check and the write is still CHANGED: the guard closes the stale-screen case, the conditional update the narrow race. Sound.
* `:47-49` `MoveBody.from` and `UnfileBody` are strict objects of `MailRecord`: a bad `from` or a stray field is 422 (tested). Un-file now checks the id before the body (`:192`), keeping PF-28's one 404 (tested in H1 with a bogus body).
* `inbox-routes.ts:34` passes the body to Un-file; H1 asserts it arrives.
* `web/.../mailbox/refile.tsx:96`, `:165`: sends `from: record` (the `{kind, id}` the thread panel holds, `thread-panel.tsx:164`). Removing `stillOn` is right: it could not tell on a long list (`r.shown < r.total` answered "still on" blindly), and it cost one extra request per action. A 409 CHANGED falls into `stale()` (409, not SAME_RECORD) → the "moved or un-filed after this page was opened" words and the refresh, as before. The M5 check now expects one list read instead of two, which matches the removed read; not a weakened check.
* Edge noted, not a finding: when the email was un-filed meanwhile, the answer is NOT_FILED (409) before `from` is compared; the screen treats it as stale too, so the person sees the same words.

## Findings
1. **Nit** (stale route doc), `prototype/studio/api/src/platform/MODULE.rows/PF-19mi-3.md:1`: the module's entry-point line still says `/move {record}`, `.move(ctx, emailId, { record })` and `.unfile(ctx, emailId)`. Fix: add `from?` to both, as `inbox-routes.ts:6-7` now says.

## Judgement rules (REVIEW.md §9)
Rule 12: every file in the diff belongs to the row (touch list: unmatched.ts, refile.tsx, the checks; inbox-routes.ts is needed to pass the body; the PR body is the lane's record). Rule 80: nothing bought or signed up for (US$0). Rule 92: the PR names its root cause (#6107 breaker N1) and replaces the client read with a server guard: this is a **root-cause fix**, not a symptom fix. No breach found.

## Journey test (reviewer role, journey-test skill)
Journeys (persona: case officer on a lead's page): J1 Move an email to a prospect (main path) · J2 Un-file it to Unmatched · J3 a colleague moved it meanwhile, then Move from the stale page (M2) · J4 the same for Un-file (U3) · J5 a 409 from the server (M5) · J6 the chosen record is gone (M6) · J7 Read-only person (R1).
Walked through the Playwright replay in `check_r152f3_refile_browser.ts` (real browser, real API and database, axe on the dialogs); data checked underneath by its `sql()` reads and by the mutation run above. Break-it: two writers on one email (J3, J4) and malformed `from` by API (pf19mi F3b 422).
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | M1/M3 move, U2 un-file pass |
| Next step obvious | 1 | screen unchanged by this PR; Move/Un-file as before |
| Plain words | 1 | stale case: "This email was moved or un-filed after this page was opened. Nothing was changed; the list is up to date." |
| Feedback and state | 1 | M5: words then the list refreshes |
| Correct data | 1 | M2/U3: `filed_id` stays on the colleague's record, one audit line |
| Error recovery | 1 | M5/M6 keep the panel usable; Escape closes |
| Accessibility and screen sizes | ½ | axe clean on the dialogs (U1); I did not walk keyboard-only, 400 px or 200 % zoom myself |
| Speed | 1 | one request fewer per Move and Un-file |
| Visual quality | ½ | no visual change; not looked at by eye this round |
| Trust and sources | 1 | no AI or sourced values on this path |
**Score: 9/10, pass (8+ and no 0).** Not tested: a visible-browser walk by a person, a real screen reader, an intended user's unaided walk (D17/D20 stay with the founder).

## Questions (left-out work, P-582)
None: the row's three Done-when lines are all built. An API caller that sends no `from` keeps today's "from wherever it is now" behaviour by design (the row says so).

**Verdict: Approve**

Reviewer: Approve ab99288d5bcf1bbc76a6cb34837ae1d894c68ddf
