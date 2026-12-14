# Review: PR #7158, IJ-5: the Studio's second-person rules on our staff ids (round 1)

Reviewed commit: `99521221746697b030caad7e5e04d654283d18a9` (branch `claude/runtime-ij5-second-person`), against origin/main `7e13964ec1`.
The PR is risky under REVIEW.md §5 (it changes a permissions path). Reviewer: Claude (reviewer role). No earlier round.

**1 Important, 3 Nit, 1 Pre-existing**

## What I ran
- `zsh studio/tools/isolated.sh rv_ij5 4597 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`, then
  `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ij5_second_person_staff.ts 4597 xr_studio_rv_ij5`: **29 passed, 0 failed**. The copy is stopped.
- I probed what a firm's staff member reads on the same copy, signed in as `x-staff-session` for sample-firm, user-R and user-O.
  - `/api/activity`: 27 of our staff's lines. Each has `who` = "ExpatReady staff member", words rebuilt without the name, and `detail: null`. No staff display name appears anywhere in the body.
  - `/api/combinations/:id`, `/combinations/:id/review`, `/ai/batches` and `/review-queue` all answer **403**, so the Studio readers that now show names are not open to a firm.
  - Sessions for user-A, user-B, user-C and user-E are refused (401). A firm session therefore cannot carry the `review` duty that switches `/api/activity` to its unfiltered, named branch.
- `actorKey`/`sameActor`: no two people share one key. `ourstaff:X` and `staff:X` stay apart, empty never matches, and a display name is never compared. `draftAuthors` normalisation is correct: every actor column it reads is non-null in the schema, `filter(Boolean)` drops nothing real, and the keys it returns are the ones `publishRow` stores and `ourStaffNames` looks up, both in lower case.

## Findings

1. **Important: the tests do not prove the claim that "this PR makes the second-person rules compare those ids"** (bug class: test proves nothing new). `content-staff.ts:18` (IJ-4, already on main) builds every staff actor id as `ourstaff:${staffId.toLowerCase()}`. Every stored `submittedBy`/`proposedBy`/`appliedBy`/`createdBy`/audit `actor` is written from that same string. So the old `===` checks already refused the same staff member on main.
   - The API parts (a), (b) and the release in (c) of `tests/check_ij5_second_person_staff.ts:85-121` would pass without this PR's comparison changes. What only this PR adds is case and empty normalisation (`sameActor`), and that is proved only by the server-free unit lines (`:33-35`), never at a call site.
   - No test touches any of the other converted rules: merge approve and decide (`forms.ts:434`, `:516`), library change and rename decide (`library-changes.ts:139`, `:141`), the held-file source check (`intake.ts:172`), or the review-queue and review-proposals "mine" reads.
   - The mutation in the PR body (`user_id: "nobody"`) removes the check. It does not revert it to `===`, so it does not show that the change matters.
   - Fix (either one): (a) add one API step that stores a submission's `submitted_by` in another case (`update review_submission set submitted_by = upper(submitted_by) …`) and shows `/approve` and `/signoff` still refusing. That step fails on main. Add a similar step for one more converted rule (for example a merge or library change proposed by A, with A's proposer word re-cased, decided by A: 403). Or (b) say in the PR body and the Done-when that the API parts guard behaviour IJ-4 already gave, and that the call-site changes are hardening proved at unit level only. Because the PR is risky, it needs either the fix or that one-line resolution before Approve.

2. **Nit: `review-queue.ts:234`, `:269` and `:276` still compare with `===`** (bug class: inconsistent identity compare). These are the held-file "mine", the library-change batch "mine" and the single library-change "mine". The PR body says "`review-queue.ts` and `review-proposals.ts` read 'mine' the same way", but only `:192` and `:208` were converted. The behaviour is the same today because ids are canonical. Fix: use `sameActor` on those three lines.

3. **Nit: `studio.ts:1016` (`sameRevision`) calls `actorNameOf(newest.updatedBy)` without a names map** (bug class: inconsistent reader). A Studio editor's 409 reads "Changed by ExpatReady staff member", while the same conflict in `document-sets.ts:116` names the staff member. It is no longer the raw id, so it is better than main. Fix: read `ourStaffNames(this.db, [newest.updatedBy])` as `document-sets.ts` does. That means making `sameRevision` async.

4. **Nit: the "role" view shows a staff member's roles as they are now, not the role they acted in** (`content-staff.ts:48-49`; bug class: present state shown as history). An approver whose approver grant later ends reads as "Content author" on `/api/releases` for a release they approved. Someone who holds two roles reads "Content approver · Content author" on each line. Fix: when `show === "role"`, show the release column's own role word (author, submitter or approver), or read the grants that were open at `releasedAt`.

5. **Pre-existing: the single-combination `approve` checks submitter ≠ approver only inside the per-author loop** (`studio.ts:1125-1128`; bug class: check skipped on empty list). If `draftAuthors` returns `[]`, `canRelease` never runs and the submitter is not refused on this route. `releaseRows` (`:1190`) does check the submitter on its own. This is not caused by the diff (the loop is unchanged), and I did not find a path that reaches it. Fix in a later row: run the submitter check once outside the loop.

## Questions (left-out work, for the tech lead; REVIEW.md §1)
1. `/api/releases` read by a firm's staff member still returns the raw `author`, `submitter` and `approver` fields as `ourstaff:<uuid>`. I saw this on the copy. Only `names` is role-only. The ruling is about names, so this is not a finding. The test label at `:118` says "never their names or ids", which holds for `names` only. Should our staff's ids be removed from firm reads too (the same applies to `actor` on `/api/activity` lines)?
2. The PR's own two questions (role on the firm's activity feed; staff names kept in the audit words): I agree with both recommendations.
3. Other "A person"/"Another person" name helpers (`library-changes.ts:215`, `:296`, `lifecycle.ts:284`, `document-supplies.ts:87`, `impact.ts:80`, `intake.ts:148`, `:203`) still look names up in `ACTORS` only. The PR body lists these as left out. They need an X-row if IJ-6 does not take them.

## Journey test (reviewer role)
Not scored: this row changes no screen (API only; the web moves to the session in IJ-6), so a browser walk of the Studio would only exercise the simulated `x-actor` pages this PR does not touch. In its place I walked the API as each person (the three Sample content staff, and a firm's staff member) through the suite and the probes above. Every walk behaved as the PR says. The journey score belongs to IJ-6.

## Judgement rules (REVIEW.md §9)
Rule 12: every file in the diff belongs to the row (code, the test, two MODULE rows, the PR body). No other rule is touched.

Reviewer: Changes 99521221746697b030caad7e5e04d654283d18a9

## Round 2

Reviewed commit: `7ceffb3e4aa85157d162f215eb5650042c9f2e97`. Diff only, `git diff 99521221746697b030caad7e5e04d654283d18a9..7ceffb3e4a` (P-277): `core.ts`, `content-staff.ts`, `review-queue.ts`, `studio.ts`, the test, the IJ-5 MODULE row, the PR body, and the round 1 review and break report. Nothing outside that diff is raised.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round)

### What I ran
- `zsh studio/tools/isolated.sh rv2_ij5 4597 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`, then `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ij5_second_person_staff.ts 4597 xr_studio_rv2_ij5`: **37 passed, 0 failed, exit 0**. That matches the PR body. The copy is stopped (`isolated.sh rv2_ij5 4597 stop`: database and files removed).
- Probe on the same copy, after the suite: the Sample content approver, a different person, approved the pending part (f) submission with **201** (version 3). So the `[""]` fallback does not refuse a different approver. One caveat: by then part (d)'s `user-A` line had made the draft have an author, so this run did not reach the empty list itself. The empty case is clear from the code: `contracts/rules.ts:35-36` compares `""` with a non-empty approver key, which is never equal, so only the submitter check can refuse.

### Round 1 findings
1. **Important (the tests would pass on main): fixed.** Part (b) changes the stored `submitted_by` to `OURSTAFF:<ID>` and shows that `/signoff` (403) and `/approve` (409, "you submitted it") still refuse (`check_ij5_second_person_staff.ts:120-128`). Part (e) inserts a library change whose `proposed_by` is in upper case. Its proposer is refused (403) and a second content staff member returns it (`:269-275`). Both use main's raw `===` would let through, and the PR body's mutation (9 FAIL) shows this. The merge and intake call sites are still proved only through the shared `sameActor` helper. The PR body says so (fix (b) of round 1 for those sites), so I count this as resolved under LR-133 (risky PR: each Important fixed or resolved with a reason).
2. **Nit (`review-queue.ts` `===`): fixed** at `review-queue.ts:234`, `:269` and `:276` (`sameActor`).
3. **Nit (`sameRevision` did not name our staff): fixed** (`studio.ts:1013-1016`). It is now async and reads `ourStaffNames`. All three callers await it (`:919`, `:941`, `:983`). The one inside the document-requirement transaction reads staff names through `this.db`, outside the transaction. That is harmless because it only reads names.
4. **Nit (role view showed present roles): fixed** (`studio.ts:1265-1271`, `core.ts:275`). Each column uses its own fixed role word, and `ourStaffNames` no longer reads grants. The word "Content author" for the submitter is correct: `submit` requires the author duty (`studio.ts:1063`, `need(actor, "author")`).
5. **Pre-existing (submitter check skipped when there are no authors), which is also the breaker's Blocker: fixed** (`studio.ts:1125-1129`, `authors.length ? authors : [""]`). Part (f) proves it with a role-only draft whose submitter approves: 409, nothing released. As a side effect, the hash check in `canRelease` now also runs for that case, which makes the rule stricter, not looser.

### Questions
Round 1's Question 1 (our staff's raw ids in firm reads) and Question 3 (the other "A person" name helpers) are now the PR's Questions 3 and 4, with recommendations given to IJ-6. They are for the tech lead, not findings.

### Journey test (reviewer role)
Not scored, for the same reason as round 1: this row changes no screen (API only), and the journey score belongs to IJ-6. In its place I walked the API as the three Sample content staff and a firm reader, through the suite and the probe above.

**Verdict: Approve** (no open Important).

Reviewer: Approve 7ceffb3e4aa85157d162f215eb5650042c9f2e97
