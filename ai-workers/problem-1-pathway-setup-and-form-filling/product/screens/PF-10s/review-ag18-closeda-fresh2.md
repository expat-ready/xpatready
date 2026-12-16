# PF-10s fresh review, push after Approve: the Programs step (AG18-CLOSEDa, R1.35) — PR #6425

0 Important, 1 Nit, 1 Pre-existing

The earlier fresh reviewer approved `7cc0255cf47fc2cf0b0448824e1a8e2779b89118` (`review-ag18-closeda-fresh.md`). This
is the diff-only review of the push after that Approve (root `REVIEW.md` §6): `git diff 7cc0255c..73881a11`, 4 files.
Two of them are code: `engine.ts` (+2/-1) and `contract.ts` (1 line). The other two are the check (+8) and the PR body.
This is not a risky PR (§5): no schema, migration, money, permission key, or CI or merge rule. Journey score for this
check: **9.5 / 10**, in `journey-test-reviewer-2026-12-11-ag18-closeda-fresh2.md` in this folder.

## What I ran (Node 24.21.0; `prisma generate` not run)
* `tests/check_ag18_closeda_program_map.ts` at the head: **43 passed, 0 failed**.
* **Do the fail cases fail without the fix?** I checked out 7cc0255c in a throwaway worktree in the scratchpad (now
  removed) and ran the new check file against the old code: **41 passed, 2 failed**. The 2 failures are exactly the two
  new cases.
  * Old `engine.ts` returned the firm's programs (`sample.program_a`, `sample.program_b`) and services for People.
  * Old `uiGroups` gave `isNew: false` for the "Brand new" group under a saved map.
* `isolated.sh ag18r5 4781 … IMPORT_CHECK_TARGET=1 PLATFORM_IDENTITY=local`, with a trap stop, then
  `tests/check_ag18_closeda_browser.ts 4781 xr_studio_ag18r5`: **26/26 passed**, no page error.
* My own walk on `ag18r5w`, port 4782, started and stopped in one command. The script is in the session scratchpad
  and is not committed. It covers every state of the Programs step that the flag can take (table below).

## Fix 1: `engine.ts:219-220`, the programs read of a target without a program field (root cause)
* The `!pf` return now comes before `programOptions()`. It answers `programs: []` and `services: []`.
* It still runs after `this.batch(…)`, so the firm scoping and the 404 for another firm's batch are unchanged.
* The shape still parses as `ProgramsView` (`contract.ts:120-128`).
* The only web caller of `GET /programs` is `ProgramsStep` (`import-flow.tsx:249`). It is shown only for a target with
  a program field, so no screen relied on the lists that are now empty. Nothing else changes.

## Fix 2: `contract.ts:144`, `isNew` from the response's `fromSaved` (root cause)
The server flag is `fromSaved: !b.dryRunHash && savedGroups.length > 0` (`engine.ts:232`). A group's own `fromSaved`
is `!!g.saved` (`:230`). The only caller of `uiGroups` is `import-flow.tsx:252`. It runs once per column: the step keeps
its state until the column changes. The split helper (`contract.ts:153`) builds its own group with `isNew: false` and
does not call `uiGroups`. `isNew` is read only at `import-flow.tsx:284` and `:295`.

| State of the Programs step | Server flag | `isNew` now | Walked | Right? |
|---|---|---|---|---|
| No saved map for the source | false | false on every group | `Visitor visa:-`, `Notary:-`, no banner | Yes |
| Saved map, before a preview, some names in it | true | true only on the names not in it | `Visitor visa:-`, `Brand new:NEW`, banner | Yes |
| Saved map, before a preview, **none** of its names in the file (the Copilot case) | true | true on every group (before: false on every group) | `Totally other:NEW`, `Another one:NEW`, banner | Yes: this is the fix |
| After a preview, same column ("Back to programs") | false | not recomputed: the step's state is kept (`:252`) | marks as before the preview; banner gone | Same as before the diff |
| After a preview, column changed | false | false | (by reading: `savedGroups` is now this batch's own map) | Yes; before the diff it could mark names new against the batch's own map while the banner was hidden. Now the two agree |
| Saved map with `groups: []` | false | false | (by reading) | Yes |

Before the diff, the banner (`import-flow.tsx:272`) and `isNew` used two different signals. They now use one flag, so
"New in this file." is never shown on a fresh computation without the banner that explains it. The one exception is
P1 below, and it is older than this diff.

## Findings

**N1 (Nit): the first fail case's name says more than it asserts.** Bug class: test name over-claims.
`tests/check_ag18_closeda_program_map.ts:312-313` is titled "… and reads no configuration". The test only checks that
the answer's `programs` and `services` are empty; it would also pass if `programOptions()` were called and its result
then dropped. The empty lists are the user-visible part, and the code (`engine.ts:220`) plainly returns before the
read, so this does not block. *Fix:* drop "and reads no configuration" from the title. Or, to prove it, give the check
a `programs` port that counts its calls.

**P1 (Pre-existing): after Preview, "Back to programs" drops the banner but keeps the "New in this file." marks.**
Bug class: one flag, two lifetimes. In my walk, a saved map plus "Brand new" gave the banner and the mark. After
Preview and then "Back to programs", the banner is gone (the refetch answers `fromSaved: false` because `dryRunHash` is
set) and the mark stays (the step's state is kept, `import-flow.tsx:252`). This was already so on 7cc0255c: the banner
read the server flag and the marks were computed once. This diff does not change it. *For a later row:* keep the
banner's flag in the step's state alongside the groups, or send "this batch started from a saved map" separately from
"this preview is unsaved". It is low weight: the mark is still true, it just loses the sentence that explains it.

Not raised (outside this diff, or already in the PR body): Copilot (2), grouping cost on very large files (a
follow-up), and N5 from the earlier fresh review (Preview's 404 does not name the group).

## Questions (left-out work, P-582)
None new. Copilot (2) is in the PR body's follow-ups. P1 above is for the Lead to add as a register row if wanted.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder).

**Verdict: Approve**: no open Important. N1 is optional; P1 is logged for a later row.

Fresh reviewer: Approve 73881a110615830cabdce8f5fa07b1a407dd9990
