# R1.62 (client login portal), PF-4ps part (b1): review round 2 (diff only)

Branch `claude/loving-cray-reznhf`, head `bb1ae358f27b624b79018e192d335239244c2a60`. Round 1 (this reviewer) approved
`e730b0bbf8d72600013c0b22a609d6baef803d5b`. This round reads only `git diff e730b0bb..bb1ae358` (root `REVIEW.md` §6.2, P-277).
API only, no screen yet, so there is no journey to walk: the journey-test score waits for part (b3) (Home, Case, J-62).

**0 Important, 1 Nit, 0 Pre-existing.**

## Round 1 findings and breaker items: are they closed?
| Earlier finding | Status at bb1ae358 | Proof |
|---|---|---|
| Round 1 Nit 1 / breaker Major 1: `?caseId=` filtered after FO-14's newest-20 cap | Fixed, root cause: the filter now runs in FO-14's own query (`front-office/activity/service.ts:98`), and the portal's filter after the cap is gone (`platform/client-identity/stream.ts:57`) | ST6 pair, `tests/check_pf4ps_portal_stream.ts:204-205`. I checked it the other way too: with `service.ts` and `stream.ts` set back to e730b0bb in a scratch worktree, ST6 pass (breaker Major 1) fails with `{"lastUpdate":"…","updates":[]}` |
| Round 1 Nit 2: an id over 100 characters got 422, not the one 404 | Fixed: `stream.ts:36` has no cap; a non-UUID id gets 404 at `stream.ts:45` | ST6 fail, `check_pf4ps_portal_stream.ts:195-197` (600-character id) |
| Round 1 Nit 3: the cross-firm check passed against an empty firm B | Fixed: firm B's Owner sends Client C a real update, and both directions are checked | ST1 pass/fail, `check_pf4ps_portal_stream.ts:157-164` |
| Breaker Minor 2: no `Cache-Control: no-store` | Fixed: `stream.ts:75` | ST7, `check_pf4ps_portal_stream.ts:220-221`; fails on the e730b0bb code (`null`) |

## What I checked
* **The SQL cannot widen a read.** `service.ts:98` only adds a condition with AND: `(${caseId}::uuid IS NULL OR u.case_id = ${caseId}::uuid)`. The firm filter (`u.firm_id = …`), the ACCEPTED/SENT/DELIVERED filter and the person's merge tree (`u.person_id = ANY(treeOf(...))`) are all unchanged. With a null param the new clause is always true, so FO-14's reads without a case are the same as before. A value that is not a UUID never reaches the cast: `streamFor` returns early at `service.ts:88`, and the portal returns 404 earlier still (`stream.ts:45`). `lastUpdate` with a case comes from a second `delivered(..., 1)` call without the case (`service.ts:90`), so it stays the person's newest. ST6 pass checks this (`bCase.lastUpdate === bAll.lastUpdate`).
* **`check_fo14_activity` is unchanged:** 61/61 passed on this head. The FO-14 callers (`check_fo14_activity.ts:240,251`) call `streamFor(firm, person)` with two arguments, as before.
* **Calling `streamFor` in parallel before the ownership check wastes work but leaks nothing.** `stream.ts:46-51` starts `streamFor(firm, person, caseId)` beside `ownCases`, then returns the one 404 if the case is not the client's own, before `stream` is read. The query is still limited to the signed-in client's own merge tree and firm, so another client's case id can only match none of this client's rows. Nothing from that query reaches the answer, and the 404 body is the same as `/api/portal/cases/:id` (ST6 fail). The only cost on a refused request is one or two discarded selects. That is fine for a client read.
* **Test quality.** Every new check is written to fail first. The Major 1 pair sets up the real failure (21 general updates push the case update out of the unfiltered 20; line 204 asserts that setup) and then asserts the case read and `lastUpdate`. Both new checks fail on the e730b0bb code, as shown above. The suite uses its own database and drops it afterwards (`check_pf4ps_portal_stream.ts:48,237`). The raw-SQL firm-B Owner insert (line 159) is test seed in that throwaway database.
* **Runs on this head** (from `prototype/studio`, Postgres on 54329): `check_pf4ps_portal_stream.ts` 34 passed, 0 failed; `check_fo14_activity.ts` 61 passed, 0 failed.
* **The PR body and the card row** (`front-office/MODULE.rows/PF-4ps-b1.md`) match the code: FO-14's one optional argument, the owner's OK named (Lead 37 on #5372), the touch-list line, and the mutation line.

## Findings
1. **Nit (comment does not match the code), `api/src/front-office/activity/service.ts:85` and `:88`.** The doc comment says "lastUpdate (the person's)" and "a case id that is not a UUID reads no update". The guard at :88 also sets `lastUpdate` to null, not the person's. No caller hits this today: the portal sends only lowercased UUIDs. A later caller could still read "no last update" for a client who has one. Fix: either return the person's `lastUpdate` on that path, or say in the comment that a malformed case id reads nothing at all.

## Questions (left-out work, P-582)
* None new. Parts (b2) and (b3) are already on the backlog. `/me` and `/cases` without `no-store` is named in the PR body as pre-existing, in PF-4p's files.

Reviewer: Approve bb1ae358f27b624b79018e192d335239244c2a60
