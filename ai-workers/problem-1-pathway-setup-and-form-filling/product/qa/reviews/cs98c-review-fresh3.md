# CS-98c part 1: third fresh review of PR #7083 (REVIEW.md §6)

1 Important, 1 Nit, 0 Pre-existing

* Head reviewed: `2181e1fda77eeb4559aafbf3d2dbb642cfa1d75a` (branch `claude/runtime-cs98c-recruitment`). I read `git diff 9211aefcb1..2181e1fda7` (the answer to the second fresh review's I1) and then the whole PR (`git diff origin/main...2181e1fda7`, 16 files, +1089/-17). I read the earlier reports (r1, r2, fresh, fresh2) only so that I would not repeat their findings.
* **Risky PR** (REVIEW.md §5): it adds a schema migration (`20261215040000_shared__cs98c_recruitment`). Every Important must be fixed, or resolved with a one-line reason, before Approve.
* Journey test: does not apply. The PR is API only, has no screen (CS-98s1 is next) and does not change :4400, so there is no journey score.

## What I ran
| Check | Result |
|---|---|
| `tsx --tsconfig api/tsconfig.json tests/check_cs98c_recruitment.ts 4699 xr_studio_rt_cs98c` in a scratch worktree at 2181e1fda7 (isolated copy, never :4400 or the demo database) | **41/41 passed**, exit 0 |
| Scratch probe, pure (`recruitmentWarningsOf`): two channels, c1's ad wage differs, c2's ad location differs | Two open warnings with the same code `AD_DIFFERS` and different fingerprints (`c68dcefe…` for c1, `b70445ed…` for c2) |

## The second fresh review's I1: fixed at the root
* `advertising-clock.ts:154`: `REJECTION_REASON_MISSING`'s detail is now `{ count, candidates: sorted ids }`. The fingerprint names the applicants, so a waiver for A, B and C no longer covers A, B and D. This is the root cause (what the fingerprint holds), not a symptom. `:139` adds `id` to `RecruitmentFacts.candidates`. `summary.ts:62` already passes the full `corp_candidate` rows, so the id is real.
* `:157`: `AD_DIFFERS` now holds the job's value beside the ad's, so a waiver of "ad wage differs" opens again when the job's wage changes.
* Tests `fresh2 I1 fail`, `fresh2 I1 pass` and `fresh2` AD_DIFFERS pass. The PR body records a mutation: the old count-only detail makes the check 40/41.
* **Stored passes on existing files.** `CorpWarningPass` matches on `code` + `fingerprint` (`summary.ts:64`; written at `setup.ts:318`). Nothing else reads a warning's detail. Neither `REJECTION_REASON_MISSING` nor `AD_DIFFERS` exists on origin/main (`git grep` finds none), so no merged file has a stored pass on these codes. Only throwaway passes in branch test databases stop matching. The CS-98b codes' details (`checks.ts`) are unchanged, and the only change to `checks.ts` exports `warn`, so their stored passes still match. This is acceptable.
* A side effect I accept as intended: when one applicant in a waived set gets a reason (A, B, C becomes A, B), the warning opens again and needs a fresh waiver. That matches the house rule ("a changed fact raises it again", `case-corporate.prisma:268`) and how PROOF_MISSING already behaves.
* The fix adds no new Important.

## Findings

1. **Important: a waiver lands on the wrong warning (no way to choose which one; logic error).** `api/src/case-delivery/corporate/setup.ts:315` (`f.warnings.find((x) => x.code === code && !x.passed)`), route `routes.ts:53-57` (`POST …/warnings/:code/{waive,acknowledge}`), body `contracts/case-corporate.ts:84-85` (reason only). This PR first allows one code to have more than one open warning: `AD_DIFFERS` is raised once per channel and field (`advertising-clock.ts:157-158`), and `ADVERTISING_EXPIRED` / `ADVERTISING_TOO_SHORT` / `REQUIRED_CHANNEL_MISSING` once per requirement (`:146-148`). On origin/main, `warningsOf` raises each code at most once. The CS-98b route this PR reuses for passing these warnings ("passed the CS-98b way", PR body) picks a warning by code alone and passes the **first** open one.
   **Example.** Staff read "The location in the ad on Board c2 differs" and waive `AD_DIFFERS` with a reason about c2's location. The pass is stored with c1's wage fingerprint. c1's wage difference then reads waived with a reason that is about something else, and c2's location stays open. The audit line (`setup.ts:319`) records only the code and the reason, so nobody can later tell which ad was waived. This is a CRITICAL (AG-17-29, BR-6: a waiver with its reason, about the warning shown) waived on a basis nobody gave. The probe above shows the two same-code warnings. No test waives one of two same-code warnings.
   **Fix.** Name the warning by its fingerprint. Add an optional `fingerprint` to `CorpWaiveBody` / `CorpWarningPassBody` and match `x.code === code && x.fingerprint === b.fingerprint`. When a code has more than one open warning and no fingerprint is given, refuse with 409 (`WHICH_WARNING`, listing the open fingerprints). Put the fingerprint and detail in the audit line. Test, failing first: two channels with different ad differences; waive the second by its fingerprint; the second reads passed with that reason and the first stays open. Without the fix, the first is passed.

2. **Nit: the test proves less than its name says (pure function only).** `tests/check_cs98c_recruitment.ts:250-259`. The fresh2 tests compare fingerprints from `recruitmentWarningsOf` and never waive through the route, swap an applicant and read the warning open again, as fresh2's fix asked. The code that matches a pass to a fingerprint (`summary.ts:64`) is unchanged and already covered by CS-98b, so the gap is small. Fix: a route-level waive-then-swap test, which fits naturally with finding 1's test.

## Questions (left-out work, for the Lead's X-rows; P-582)
* No new left-out work. The list in the PR body and the earlier rounds still stands: reminders on the two dates (AG-17-73, CS-DL1), the CSV import (X-20), the job offer's check (AG17-OFFER), and storing the report as a case document (AG-17-28, Question 3). The earlier Nits (r2 7 and 8; fresh N1 to N3) remain for part 2 and are not repeated here.

**Verdict: Changes.** The second fresh review's I1 is fixed at its root. One new Important (finding 1) is open on a risky PR (a migration). It needs a fix with a failing test first, or a one-line reason the Lead accepts.

Reviewer: Changes 2181e1fda77eeb4559aafbf3d2dbb642cfa1d75a
