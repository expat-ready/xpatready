# Round 3 (diff-only, ca15ab7cd0..3c7f12e74f): review of PR #5692, "runtime: PF-19mi part 3 (R1.52)"

The round-2 review (merged code head ca15ab7cd0) is in git: `git show 3c7f12e74f:ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-gracious-hamilton-atjh1d.review.md`.

Head reviewed: `3c7f12e74f4a9c9664c3f99ac4cc05ef70f9ce14` (branch claude/gracious-hamilton-atjh1d).
Scope (REVIEW.md §6.2 and §6.3, diff only): `git diff ca15ab7cd0c933a91d6455b227abe66df2106baa 3c7f12e74f`. That is the
test block "N1 pass (review r2 I1)" in `studio/tests/check_pf19mi_inbound.ts:616-632`, one blank line removed in
`studio/api/src/front-office/mail-match/matcher.ts:72`, and the PR record files under `product/qa/reviews/`. Nothing
outside that diff is raised. Past round 2, so the verdict is Approve or Block only.
API and service change with no screen: no screen walk and no journey test. Journey score: n/a (no screen).

**0 Important, 1 Nit, 0 Pre-existing**

## What I ran
* `tsx --tsconfig api/tsconfig.json tests/check_pf19mi_inbound.ts` on the head: **126 passed, 0 failed**, exit 0, as the PR says.
* Mutations of `studio/api/src/features/platform-mailbox.ts:92` (the wiring line), each applied with sed, the suite run, and
  the file restored from a copy (byte-compared afterwards):

| # | Mutation | Result |
|---|---|---|
| 1 | `notifications` dropped from `new MailboxSync({...})` (the round-2 I1 mutation) | exit 1, 125/126; red: N1 pass (review r2 I1), `{"inject":5,"sent":[]}` |
| 2 | wrong token: `NOTIFICATION_PORT` replaced by `Symbol.for("wrong.notify")` in `inject` | exit 1, 124/126; N1 pass (review r2 I1) red (plus a later N1 fail line, a knock-on of the unfiled email) |
| 3 | `MailMatchRegistry` and `NOTIFICATION_PORT` swapped in `inject` (wrong order) | exit 1, 124/126; N1 pass (review r2 I1) red, same knock-on |

## Round-2 findings: each checked
* **I1 (untested wiring line, `features/platform-mailbox.ts:92`): fixed.**
  (a) The test takes the real provider from `mailboxFeatureFor("test").providers` (the app's module, not a copy), checks
  that its `inject` holds `NOTIFICATION_PORT`, calls its own `useFactory` with the injected values resolved by token, then
  runs the built sync on the firm mailbox and checks the email files to the prospect and AGENT2 gets `lead-replied` with
  item `prospect`. That proves the line end to end at the factory.
  (b) It catches the line's removal (mutation 1), a wrong token (mutation 2) and a wrong position (mutation 3). Removing
  both the property and the token is caught by the `inject.includes` check. What it does not prove, Nest resolving
  `NOTIFICATION_PORT` at start, round 2 already showed with an isolated copy that started cleanly (check_pf28_inputs 51/51).
* **N1 (two blank lines, `matcher.ts`): fixed.** One blank line now.

## The code delta otherwise (c)
Nothing else changes: the only source change is the removed blank line; the rest is the new test block, which adds one
email to the INFO mailbox and one `ok` line, and every other line of the suite still passes (126/126).

## PR body (d)
The new round-2 text is accurate: the breaker's Approve and its minors m1 to m4 match `….break.md`; the fresh reviewer's
Block with one Important and one Nit matches the round-2 review; the fix and its numbers (125/126, `{"inject":5,"sent":[]}`)
match mutation 1 above; "126/126" in Done when and Checks is right. The body no longer names `opens` as code (only as the
branch's earlier name, folded into `visible`).

## Findings
1. **Nit** (record text): `product/qa/reviews/claude-gracious-hamilton-atjh1d.pr-body.md:54`, the Mutation line now lists
   five mutations but still ends "Both restored.", and the second sentence starts lower-case ("the matcher …"). Fix: "All
   restored." and a capital T. Not a code issue.

Reviewer: Approve 3c7f12e74f4a9c9664c3f99ac4cc05ef70f9ce14
