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

# Review round 2: head `3fba184e830b43e210f4f56544004b8a91033166`

Diff only: `git diff ab99288d5b..3fba184e83` (REVIEW.md §6, P-277, P-293). Cause: CI `parts (2)` red on `check_pf28_inputs` (`POST /api/platform/emails/:id/unfile missing → 404`): Un-file's all-optional body let PF-28's empty-body probe (PF-28: every input refused with 400, 404, 413 or 422 before any lookup) reach the random-id lookup. Fix: Un-file's `from` moves to the query (`?fromKind=&fromId=`, both or neither) and the route takes no body. This is a **root-cause fix** (the route no longer has an input whose empty form is valid and reaches the lookup), not an exception added to the PF-28 list.

**0 Important, 1 Nit, 0 Pre-existing**

## Code read
* `api/.../mailbox/sync/unmatched.ts:51-52` `UnfileQuery`: strict object, `fromKind` is `MailRecordKind`, `fromId` is `MailRecord.shape.id` (the same `Uuid`), and the refine refuses one without the other. Repeated keys (arrays), empty values (`?fromKind=` fails the kind regex), a bad id and a stray key are all 422. Neither key keeps "from wherever it is now", as round 1.
* `:195-197`: the id check still comes first (PF-28's one 404), then the query parse, then the same `from` object into the unchanged `filedAt` guard and conditional update. Authorisation order unchanged.
* `inbox-routes.ts:34`: `@Query()` and no `@Body()`; doc line 7 updated. No other caller of `unfile` (grep).
* `web/.../mailbox/refile.tsx:165`: both values `encodeURIComponent`'d; no body sent. 409 still goes to `stale()`.
* Checks follow: pf19mi F3b adds `fromKind` alone and a bad `fromId` as 422 cases; H1 asserts the query reaches the service; the browser U3 now reads `fromKind`/`fromId` from the real request URL.

## Proof run by me (runtime copies, ports +14000, never :4400)
`check_pf19mi_inbound.ts` 147 passed, 0 failed · `check_pf28_inputs.ts` 52/52 · `check_r152f3_refile_browser.ts` 21/21.
Mutation: I turned off the both-or-neither refine (`unmatched.ts:52`) and reran pf19mi: "F3b fail … → 422 INVALID" went red with `["INVALID","none","INVALID","INVALID"]` (a `fromKind` without `fromId` un-filed the email unguarded). File restored with `git checkout`; working tree clean.

## Earlier findings
Round 1 had no Important. Round 1 Nit 1 (MODULE.rows/PF-19mi-3.md) is outside this diff; not raised again.

## Findings
2. **Nit** (stale test label), `prototype/studio/tests/check_pf19mi_inbound.ts:920` and `:924`: the H1 labels still say Un-file is reached "with … the body" and the 404 comes "before the body is read"; for Un-file it is now the query. Fix: say "the body (Move) or the query (Un-file)".

## Journey test (reviewer role)
The screen path is unchanged apart from the request shape; the Playwright replay (J2 Un-file, J4 stale Un-file U3) passes against the real API and database, and U3 proves the stale screen is stopped by the server's 409 with the right words. Round 1's score stands: **9/10, pass** (same ½ on accessibility walk and visual check, not done by hand).

**Verdict: Approve** (no open Important)

Reviewer: Approve 3fba184e830b43e210f4f56544004b8a91033166
