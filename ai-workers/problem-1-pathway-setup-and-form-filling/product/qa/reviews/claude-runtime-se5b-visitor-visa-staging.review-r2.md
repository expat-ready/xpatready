# Review, round 2 (diff only): PR #7865, SE-5b (the staging reset's step e loads the Visitor visa program), head a8249f5dff27218acb713e3dd1f1bd3fe787c4df

1 Important, 1 Nit, 0 Pre-existing

Reviewer: a Claude reviewer, round 2 under root `REVIEW.md` §6 and P-277. I read only `git diff b6e8d4d6982656d5e6a9d43fe7d576889f9e47c8..a8249f5dff27218acb713e3dd1f1bd3fe787c4df` and the code it calls. Inputs: round 1's review and break report, the PR body ("Review round 1") and the brief (`night/briefs/2026-12-19-1.md` on `origin/lead/2026-12-18-l21b`). This is a **risky PR** (REVIEW.md §5: it writes staging's program content and uses our staff's sign-in sessions).

## What I ran (committed head via `git archive` into my scratch folder; US$0, live AI off, never :4400, no staging run)
- `tests/check_se5b_staging_visitor_visa.ts`: **24 passed, 0 failed, exit 0**. Step e took 14 s.
- The same check with `SE5B_FROM_NOTHING=1`: **23 passed, 0 failed, exit 0**.
- `tests/check_staging_reset_refusals.ts`: **35 passed, 0 failed, exit 0**.
- I kept both databases (`SE5B_KEEP=1`), then dropped them afterwards:
  - The Visitor visa's releases 1 and 2 have the **same sha256** whether step e carries on from the six's draft or starts from nothing (`7fb0a9f6…` and `5f3b9e0c…`). Their snapshot shapes are identical (7 forms, 164 placements, 9 document requirements).
  - Inside step e's time window, every proposal decided was the Visitor visa's (field_map, masters_edition, checklist_draft, rule_fact, requirement_type).
  - All 224 library changes decided were proposed during the run; none came from before it.
  - Step e wrote no audit line keyed to a provincial stream's combination.
  - No section question existed before step e, so step 107 accepted no wording on a lineage that was there before.
- A probe in scratch only: a copy of the check that marks **one** of the Visitor visa's waiting field-map items as decided by a person before step e. Result in Important 1.

## Round 1 findings: fixed or answered?
- **I1 (step e decides someone else's undecided work): fixed for what the workspace held before the run.**
  - `undecidedWork` (`api/src/demo.ts:112`) runs at `demo.ts:619`, before any write in both paths, and refuses with a 409 in words.
  - `ctx.only` (`demo.ts:628`, `features/checkpoint/040-field-map-review.ts:89`) limits 040 to the drafts on the Visitor visa's own files. 566 other drafts stay waiting (check line 6). My database read above agrees.
  - Steps 070, 130 and 107 now decide only work made by this load, apart from the run-time race in Nit 2.
  - The demo's own checkpoint does not set `only`, so the spread is `{}` and 040's query is unchanged. `only` is set nowhere else (grep).
  - The `seedReleaseContent` answer (Sample wording, single-person accept is that library's rule, P-473 (2)) holds on staging's state as it stands: no lineage there before step e was revised.
  - The new continuation (`sixDraftOf`) brings a new instance of this bug class: Important 1.
- **I2 (step e never tested on staging's state): fixed.** The check:
  - runs staging's step b, then the six, then the five streams through step d's own `loadStream` with the content staff's sessions;
  - refuses on a waiting library change (line 7);
  - finds the streams' release rows and form counts unchanged, with nothing made twice.
  The fixture also exposed the real staging path, the six's untouched draft, which the step now handles. The release fingerprint covers release rows, not the streams' draft rows. My audit read above covers that gap for this run.
- **I3 (Done when 2 not proved on that copy; walk not committed): fixed, with a reason I accept.**
  - Line 8 runs on the `PLATFORM_ENVIRONMENT=test` copy with the Owner's Cognito session: engage, conflict check, convert, open the case from the offer, add a spouse and a child. It then lists IMM 5257, IMM 5257 SCH1 and IMM 5476, and the agent questionnaire names both family members.
  - `tests/walk_se5b_visitor_visa_case.cjs` is committed.
  - The on-screen part runs on a local copy, because a browser sign-in there needs the Cognito pages. The PR says so; the Lead reads it.
- **N4 (no REFUSED audit line): fixed.** `tools/staging-reset.ts:246-250` writes the audit line. Check line 4 finds it.
- **N5 (`realSteps().program` never runs): the reason is accepted.** `UploadDoors` refuses a second registration ("one registration per door", `platform/files/uploads/doors.ts:69`). `program()` is three lines around the `loadProgram` and `appContext` the check does run. The header comment now names the in-process workers and pollers.
- **Breaker m3 (`STUDIO_APP_CONTEXT`): the reason is accepted.** Outside `main.ts` and the task, nothing sets it (grep). A service that is down fails its health check at once.
- **Breaker m4 (the preview family): the reason is accepted.** It is configuration-side Sample preview data that the six always make, not a client, case or firm person. In the draft path it is not made again.
- **Pre-existing 6 (survey's "Sample firms here" reads without a firm scope):** still open, for a later row as agreed. Not repeated here.

## Findings (in the diff only)

**1. Important. `api/src/demo.ts:585-586` (`sixDraftOf`) takes any Visitor visa draft with no release, no submission and not retired as "the six's untouched draft". Step e then writes over it and fails part-way, and the "refused before any write" promise is broken.** Bug class: precondition weaker than its claim; partial write.
- The PR body, the code comment (`demo.ts:581-584`) and the task header (`tools/staging-reset.ts:33-36`) say "untouched" and "as Load sample six leaves it". The code checks only three counts.
- Probe on the committed head: I marked one of the Visitor visa's waiting field-map items as decided by a person, with no submission. The dry run still said "here as a draft with no release and no submission (a real run carries on from it to releases 1 and 2)". Step e then ran its steps:
  - The Sample author decided the other waiting items.
  - The Sample approver approved the library changes.
  - 040's apply was refused ("row 4 partial: Refused by a rule: imm5257e…"), and the step ended with "Visitor visa has 0 releases, none released now, not 2 … IMM 5257: No form fields mapped yet".
  - Staging would be left half-made, and a second run sees the same "draft" and carries on again.
- This is the I1 class again: work a person had started on the Visitor visa is finished by the Sample loader. On staging the content staff use the Studio, so a draft they touched is plausible.
- Fix:
  - `sixDraftOf` returns null (so the step refuses before any write, with words) unless the draft is as the six left it. The test is: no proposal item of the combination or of its drafting jobs is decided (`status <> 'waiting'`), and no drafting job of it has been applied. The six leave 0 decided before step e (checked above), so the real path still passes.
  - The dry run's line (`tools/staging-reset.ts:322`) uses the same test and says which it is.
  - Add a check line with a failing test first: one Visitor visa item decided by someone else means step e refuses and the counts are unchanged.

**2. Nit. `api/src/demo.ts:619`: the undecided-work refusal reads once, but 070 (`features/checkpoint/070-library-approvals.ts:8`) and 130 (`130-release-two.ts:57`, `:60`) re-read every WAITING library change about 14 s later.** Bug class: stale read (A622, a value read then acted on after another request may have changed it). A library change a staff member proposes on staging during the run is approved by the Sample approver. `loading` guards only this process. The window is short and the run is by hand. Fix: when `ctx.only` is set, 070 and 130 approve only changes with `proposedAt >= ctx.t0` that were proposed by this run's author or reviewer.

## Questions (left-out work, REVIEW.md §1)
- None new. Round 1's question stands: a register row for the in-process workers and pollers during steps d and e.

## Journey test (reviewer role; the one journey score for this check)
The round-2 diff changes no screen or web code. I did not walk a browser again. The main journey was replayed on the `PLATFORM_ENVIRONMENT=test` copy through the screens' own calls (check line 8, PASS above), with the data read underneath. The on-screen evidence is round 1's walk at 1440 px on the builder's local copy.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Line 8: the case opened from the offer on `vv.single`, and a spouse and a child were added. |
| Next step obvious | 1 | Round 1: the "Open a case?" card has one button. |
| Plain words | 1 | Round 1. The refusals now use the check's own words (`refusalWords`, refusal test). |
| Feedback and state | 1 | Round 1: the toast and the readiness card. |
| Correct data | 1 | One combination, releases 1 SUPERSEDED and 2 RELEASED by `ourstaff:` ids. The sha256 is the same on both paths. |
| Error recovery | ½ | Refusals are proved (lines 4 and 7). A touched draft is not refused (Important 1). |
| Accessibility and screen sizes | ½ | 1440 px only. No axe run, no 400 or 1024 px, no keyboard pass. |
| Speed | 1 | Step e took 14 s. Round 1: the case opened in about 2 s. |
| Visual quality | 1 | Round 1's Forms tab. |
| Trust and sources | 1 | IRCC form numbers. "(Sample service)". |

**Score: 9 out of 10, no 0: pass.** Not tested: a browser on the test copy (Cognito pages), a screen reader, and an intended user's unaided walk (these stay with the founder).

## Verdict
Block (REVIEW.md §6: after round 2 an open Important is a Block, and the tech lead decides). Fix Important 1: refuse a Visitor visa draft that a person has touched, before any write; say it in the dry run; prove it with a failing check line. Every round-1 Important is otherwise fixed or soundly answered. Nit 2 is optional.

Verdict: Block a8249f5dff27218acb713e3dd1f1bd3fe787c4df
