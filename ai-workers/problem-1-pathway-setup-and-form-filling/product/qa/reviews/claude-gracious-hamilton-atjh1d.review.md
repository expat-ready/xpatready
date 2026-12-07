# Round 4 (diff-only, 3c7f12e74f..c8aa627aea: merge of main and Lead 55's ruling)

Review of PR #5692, "runtime: PF-19mi part 3 (R1.52)". The earlier reviews (rounds 1 to 3) are in git history (`git log -- ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-gracious-hamilton-atjh1d.review.md`).

Head reviewed: `c8aa627aea32ad57ef4cc4408b418e7f8accae4d` (branch claude/gracious-hamilton-atjh1d).
Scope (REVIEW.md §6.2 and §6.3, diff only): the PR's change against main now (`git diff c8aa627aea^2 c8aa627aea`) compared
with the one approved in round 3 (`git diff ca15ab7cd0^2 3c7f12e74f`). Past round 2, so the verdict is Approve or Block only.
API and service change with no screen: no screen walk and no journey test. Journey score: n/a (no screen).

**0 Important, 2 Nit, 0 Pre-existing**

## What I ran
* Diff of the two diffs, restricted to `studio/`: the only changes are the key check in
  `api/src/platform/messages/mailbox/sync/unmatched.ts` (`filedEmail`) and its comments, the `MODULE.rows/PF-19mi-3.md`
  entry-points line, and in `tests/check_pf19mi_inbound.ts` the header (main's S5 line kept, the Q8 line added), M1, P1,
  P2, Q8 and A1. In `sync.ts` the PR's hunks are identical, only shifted by main's lines (+7).
* `tsx --tsconfig api/tsconfig.json tests/check_pf19mi_inbound.ts` on the head: **131 passed, 0 failed**, exit 0.
* Mutation 1: `unmatched.ts:142` (the key check) commented out → exit 1. Red: **Q8 fail** (`{"q8":["none","none"],"q8Lines":14,"refiledBefore":12}`:
  the key-less owner moved and un-filed), plus M1, P1 and P2 fail (each now `NOT_FOUND` where `NOT_ALLOWED` is expected), then
  the suite stopped. Restored with `git checkout`; `git status` clean.
* Mutation 2: `unmatched.ts:148` (record access, `mayOpen`) disabled → exit 1. Red: both A1 fail lines, including the
  personal-owner line (`["none","NOT_FILED"]`). Restored; clean.
* `tsc -p api/tsconfig.json --noEmit` ran out of memory in this sandbox (no result); types are left to CI.

## Judged
* **(a) The check matches the ruling and is in the right place.** `filedEmail` (`unmatched.ts:138-150`), shared by Move and
  Un-file, now refuses any person without `agent/communication:resolve-unmatched` with Link's `forbidden(...)` (403
  NOT_ALLOWED, the same words as `unmatched.ts:109`), for every email. After that the unchanged `seen()` lookup still
  limits a key holder to firm mailboxes and their own personal one, and `mayOpen` still checks record access. Order:
  Move is id (`:160`) → body (`:161`) → key (`:142`) → lookup (`:143`), the same as Link (`:106-111`). Un-file has no body,
  so it is id → key → lookup. A 403 before the lookup leaks nothing: it depends only on the person's keys, never on the
  email, so a key-less person gets the same 403 for any well-formed id, whether it exists, is another firm's or is a
  colleague's. A malformed id is still the one 404, as with Link (PF-28, one 404 for a malformed id).
* **(b) The tests prove it.** Mutation 1 turns Q8 fail red, as the PR says. Q8 also checks that no `mail.refiled` line was
  written, and Q8 pass moves the email with a keyed context for the same owner.
* **(c) No earlier test was weakened.** P1 and M1's key-less cases now expect the 403. P2 still tests the ownership rule
  through the Admin who holds the key (NOT_FOUND for both actions). The agent without the key now gets NOT_ALLOWED, which
  is correct under the ruling. A1's personal-owner line (`BARE`) now holds the Unmatched key but not the read key, so it gets
  past the key and the mailbox lookup and is stopped by record access alone: mutation 2 shows it still tests record access
  (it would not have done so without the key). The A1 pass un-files with `LIM` (key and read key), and still covers "their
  own personal email too". The old "P2 pass: owner, no key" is correctly replaced by Q8 pass.
* **(d) The merge dropped nothing.** `git diff c8aa627aea^2 c8aa627aea` lists only the PR's 18 files, so main's side is
  intact. In `sync.ts`, `ownerToTell` (`:244-251`) and the notify inside `$transaction` (`:222`) are byte-for-byte the
  round-3 code, with main's #5690 change (L-52m, the Microsoft 365 mailbox adapter, `:53`) kept. All N1 lines pass,
  including the in-transaction and wiring lines.
* **(e) PR body.** Question 8 (`pr-body.md:94`), the "Who may" line (`:22`), Q8 (`:45`), P1/P2 (`:49-50`) and the mutation
  line (`:55`, `["none","none"]`, which matches mutation 1) are accurate. There are two small slips (Nit 2).

## Findings
1. **Nit** (stale permission text; bug class "doc contradicts code"): `studio/api/src/platform/messages/mailbox/inbox-routes.ts:8-9`
   (header) and the `@AnyStaff` reasons at `:30` and `:33` still give Lead 48's rule: "a firm mailbox's email with
   agent/communication:resolve-unmatched, a personal one its owner's". Since Lead 55 the key is needed for every email.
   These lines are outside the 3c7f12e74f..c8aa627aea delta, but the delta is what made them wrong. Nothing reads the
   `why` string at run time, so behaviour is right. Fix: "agent/communication:resolve-unmatched for every email (Lead 55),
   then a firm mailbox's or one's own personal one, and both records (or the filed-to record) the person may open,
   checked by the service", as in `MODULE.rows/PF-19mi-3.md`.
2. **Nit** (record text): `product/qa/reviews/claude-gracious-hamilton-atjh1d.pr-body.md:45` says A1 "now expect[s]
   NOT_ALLOWED where the person has no key". A1 has no key-less case left: its owner line was given the key and still
   expects NOT_FOUND. `:78` still lists "a key-less personal owner refused" among the A1 lines, and `:82` says breaker m2
   "waits on your ruling" (Lead 55 has ruled). Fix: "P1, P2 and M1 expect NOT_ALLOWED where the person has no key; A1's
   personal owner now holds the key, so it tests record access alone"; mark m2 as answered by Lead 55.

Reviewer: Approve c8aa627aea32ad57ef4cc4408b418e7f8accae4d
