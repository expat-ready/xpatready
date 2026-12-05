# PF-117 part 1: diff-only review of the red-suite fixes and the second migration re-stamp (PR #4951)

Reviewer: a Claude reviewer (did not build this). Head reviewed: `f4ce3a5fe2a87b93dba5dce06940e3964941cd77`
(it contains the fix commit `e873ffdffa03f4807b945774b353802792d8bb7d`).
Earlier rounds reviewed up to `9f3a51c6622e1fa7b8be4f515f815139b37ebe5b`. In scope: `git diff dd3b7bb4ad e873ffdffa`
(the suite fixes) and `git diff e873ffdffa f4ce3a5fe2` (the re-stamp). `dd3b7bb4ad` is a plain merge of origin/main and
is not reviewed. Scope is the diff only (P-277, P-293, REVIEW.md); I raise nothing outside it. No Important was open
from earlier rounds.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

## Checks

1. **`routes.ts` GET /api/system/staff (PF-28, every input parsed, part (a)).** Behaviour is unchanged.
   `problem()` (`api/src/platform/identity/keys.ts:62`) is typed `never` and throws, so the same 503
   `INVITES_NOT_SET_UP` problem is still raised when `StaffInvites` is absent (it is `@Optional()`, `routes.ts:31`).
   TypeScript narrows `this.links` after the guard, and the list call and its argument are the same as before.
   When I ran `check_pf28_inputs.ts` locally, the (a) part passed: "every PF/FO body and query reaches a zod parse … — []".
   The (b) part needs a running copy on :4487, so it did not run here. I started no server.
2. **`platform-staff-invites.prisma` line 1 (the one-line rule, check F).** The rule line and Owner are now on line 1.
   The SA- codes moved to line 2, so no facts were lost. `check_prisma_schema.ts`: 8 passed, 0 failed.
3. **The PF-19r SENDERS table (every email send is listed).** Both route texts match the code:
   - `invites.ts`. There is 1 MailPort `.send(` (`invites.ts:142`, the fallback used when the mail has no `sendIn`) and
     no other `.send(`, so `{mailSend:1, anySend:1}` is right. `STAFF_INVITE_MAIL = Symbol.for("platform.MessagesMail")`
     (`invites.ts:38`) is the same key as `MESSAGES_MAIL` (`features/platform-messages.ts:26`). The email is written in
     the transaction through `sendIn` (`invites.ts:139-142`). SA-7-5 and SA-7-23 are the right SA codes.
   - `staff.ts`. It holds the mail but has no `.send(`. The change runs on the bypass use
     `platform.system.staff-invite-mail` (`staff-invite-mail.bypass.ts:5`, used at `staff.ts:62`) and calls
     `done.after()` after commit (`staff.ts:74`). The text is accurate.
   - `check_pf19r_every_sender.ts`: 23 passed, 0 failed. It must be run as CI runs it, with
     `tsx --tsconfig api/tsconfig.json`; plain `tsx` fails on decorators, which is not a fault in this PR.
4. **The S2 lines.** The pass line is meaningful. It imports the real `STAFF_INVITE_MAIL` and compares it with
   `MESSAGES_MAIL`, so it fails if the invite token ever stops being the shared key. It also checks that a provider
   supplies `MESSAGES_MAIL`. The fail line is weak. See N1.
5. **The re-stamp `e873ffdffa..f4ce3a5fe2`.** `migration.sql` is renamed at 100% similarity, so the SQL is byte-for-byte
   unchanged. In `rollback.sql`, only the folder name in the `psql` comment changes, and the `_prisma_migrations` DELETE
   row now names `'20261205115600_shared__pf117_staff_invites'`, which matches the new folder. The schema comment
   (`platform-staff-invites.prisma:4`) and `check_pf117_invites.ts:22` `NEW` were also renamed. Four files changed, and
   the four references the coordinator listed are all covered.
   `git grep 060500 f4ce3a5fe2 -- …/prototype` finds nothing. The new slot `20261205115600` sorts after main's newest,
   `20261205060700_shared__pf118_demo_firm`.
6. **Nothing else changed.** `git diff --stat` shows 3 files in the fix commit and 4 in the re-stamp, and every hunk is
   described above.

## Findings

**N1. Nit: the S2 "fail" line is a tautology and proves nothing about the code.** Bug class: a negative test that
does not exercise the predicate. `tests/check_pf19r_every_sender.ts:233` asserts
`Symbol("platform.MessagesMail") !== MESSAGES_MAIL`. A fresh `Symbol()` is always distinct, so this line can never
fail, whatever `invites.ts` or `platform-messages.ts` contains. It does not run the pass line's check on a wrong input.
Fix: name the check once, for example
`const sharesAppMail = (t: symbol) => t === MESSAGES_MAIL && providers.some((x) => x.p.provide === MESSAGES_MAIL);`,
then use `sharesAppMail(STAFF_INVITE_MAIL)` for the pass line and `!sharesAppMail(Symbol("platform.StaffInviteMail"))`
for the fail line. The fail line then proves that the same predicate rejects a token of its own. The pass line already
guards against drift, so this does not block.

## Verdict

**Verdict: Approve** for head `f4ce3a5fe2a87b93dba5dce06940e3964941cd77`, which includes `e873ffdffa03f4807b945774b353802792d8bb7d`.
There is no open Important. This is a risky PR (schema and migration, LR-133), and no Important was raised, so none
needs resolving. N1 is optional.

No journey score in this round: it is diff-only, and nothing in the diff changes what the user sees. The journey score
for PF-117 is the one already in `journey-test-reviewer-2026-12-04.md`.

Reviewer: Approve f4ce3a5fe2a87b93dba5dce06940e3964941cd77
