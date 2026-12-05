# R1.60 part a2: review round 2 (diff only, P-277), PR #4480

Head reviewed: `41e6de231b96b7c19cd43b81fa246afd90b5f28d`. Round 1: `6dbe6b74fedbbffdc2e63685566a95ec0e674b50` (`review-a2.md`, Approve, 0 Important, 2 Nit, 1 Pre-existing; breaker `break-report-a2.md`).
What I read: only `git diff 6dbe6b74..41e6de231 -- . ':!*/product/screens/*'` (6 files, +59 −23). To answer the questions about the diff I also looked up the code it depends on: the two signing paths that pass `retainerVersionId`, the `fo_retainer_write` trigger (migration 20261114210000), `trustOn` and `on-signed.ts`'s purpose. Nothing outside the diff is raised.
It is a money PR (REVIEW.md §5, risky pull requests). Round 1 had no Important finding, so nothing had to be resolved first.

**0 Important, 0 Nit, 0 Pre-existing**

## What I ran (this copy, never :4400)
| Command | Result |
|---|---|
| `npx tsx --tsconfig api/tsconfig.json tests/check_r160_deposit_send.ts` | **50 passed, 0 failed** (`scratchpad/r160a2r2-send.log`) |
| `npx tsx --tsconfig api/tsconfig.json tests/check_r160_deposit_prepare.ts` | **52 passed, 0 failed** (`scratchpad/r160a2r2-prepare.log`) |

## Each round-1 item against the diff
**Nit 1 (over-broad check), `signed-read.ts:16`: fixed at the root cause.** The join now adds `r.current_version = v.n`, so only the version the retainer currently points at can answer true. Can this wrongly refuse Send for a request part a1 keyed? No, for both paths:
* **Signed on paper** (`retainers/service.ts:771-786`): `fo_retainer` is moved to `SIGNED_OFFLINE` only `where currentVersion: filed`. This holds in the copy case too, because the copy first sets `currentVersion: filed`. The listener is then given `signedVersion` = the version with `n = filed`. So the version id passed is the current version.
* **E-signature** (`signing/service.ts:294-296, 299, 359`): a `signed` event is refused unless `ret.current_version === q.document_version`, and `moveRetainer` moves the status only `where currentVersion: q.document_version`. The id passed is `q.document_version_id`, which was created together with `document_version: version.n` (`:89`). These columns cannot change: fo6d's trigger fixes them. So it is the current version too.
* **Can `current_version` move after signing?** No. `fo_retainer_write` raises "a % retainer does not change" for any update once the status is `SIGNED`, `SIGNED_OFFLINE` or `WITHDRAWN`. It also allows a new version only as a `DRAFT` ("never once the client signed"). Amendments are part b and do not touch `fo_retainer.current_version`.
* The proof would fail without the fix: the new contract case runs on the fake and on the adapter (4 of 4 each). An adapter that checks only the status (`statusOnly`, the old query) fails the earlier-version case (`check_r160_deposit_send.ts:280-285`). The test's Gus really has 2 versions, and the request names version 2 (`:265-266`).
* **Trigger-disabling stand-in: confined to its transaction.** `alter table fo_retainer disable trigger user` runs on the `tx` of `inTransaction`. That transaction always ends in a thrown `rollback`; any other error is rethrown, which also rolls it back. In PostgreSQL, `ALTER TABLE … DISABLE TRIGGER` is transactional, so the rollback undoes it. `user` leaves the system foreign-key triggers on. The last G5 check (`:286`, PASS) reads Gus's retainer back as `SIGNED_OFFLINE` afterwards. The ACCESS EXCLUSIVE lock it takes lasts only for that short, serial transaction.

**Nit 2 / breaker m3 (inconsistent state guard), `trust/service.ts:198`: fixed.** `editAmount` now calls `trustOn` after `heldPrepared`, in the same order as Send (`:171-172`). A request that is not found stays 404, and trust answered No while money is held gives 409 `TRUST_OFF`. The new case (`:255-260`) answers trust No, then checks that Send and Edit amount both get 409 `TRUST_OFF` and that Hal's request is unchanged. It then answers Yes again and checks that the edit works.

**Breaker m4 (email wording), `trust/service.ts:187` and `samples/fo7t-trust-wording.txt:47`: fixed.** `on-signed.ts:92` writes the purpose as `Deposit on signing: <label>`, or `Deposit on signing` when there is no label. The send step strips only the leading `Deposit on signing: ` prefix with an anchored regex, so the fallback stays as it is. The email now reads "as the deposit under your signed retainer (Deposit on signing)." It names the row once, and the case 8 check proves it (`check_r160_deposit_send.ts:152-153`, which includes the negative `Deposit on signing: Deposit on signing`). Only this a2 send step uses the `client_money.deposit_request` part (`documents.ts:11`), so "signed retainer" is never wrong for it. The wording file is read at runtime, so no stored copy is left with the old text. The wording is Sample firm text, not an immigration value (AGENTS.md rule 4).

**j_60 W8 inbox wait (db3de4108, test only): it does what it claims.** The loop reads the inbox at most 15 times, 1 s apart, and stops once a message holds the DR- number. If it times out, `m` stays unset, and W8's `!!m` fails with `mails` and the body in the evidence. With no number it never reads the inbox and fails the same way. The labels now name #4480. The new wording still contains everything W8 checks: `1,356.00`, `transit 00011` and no "card".

## Journey test (reviewer role)
This is round 2 and diff only. The diff changes no screen and no step of the walk, only the email sentence and the W8 wait. So the round-1 journey score stands: **9/10** (`review-a2.md` §Journey test, j_60 19/23 on isolated copy :4437; the 4 red steps belong to other parts and each one names its part). The send check above proves that the new email body still meets W8's text conditions.

## Questions (left-out work, P-582)
None new. Round 1's questions stand.

## Verdict
All the round-1 items this push claims to fix are fixed, and both checks pass. The fixes add no new problem.

Reviewer: Approve 41e6de231b96b7c19cd43b81fa246afd90b5f28d
