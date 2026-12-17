0 Important, 2 Nit, 0 Pre-existing

# Review r2: PR #7370, QA-1241-FIX (C9.5 adopt a published update: only filings not yet submitted move)

Round 2, diff only (root `REVIEW.md` §6, P-277 (round 2 reads only the diff)). Reviewed commit: f8811c52c0ef5487c35abbed3a6f8f15fba71795. Round 1 was on 395241faa75491fddb6c5176611c7a525b39e18a (`runtime-qa1241-fix-review-r1.md`: 4 Important, 1 Nit).
Read: `git diff 395241faa7..f8811c52c0` (the PR-body file, `api/src/case-prepare.ts`, `api/src/release-update.ts`, `engine/runtime/release-update.ts`, `tests/check_c95_release_update.ts`, `fam.png` deleted, and the r1 review file). I read the helpers the new lines call (`sOf`, `viewOf`, `onOf`, `addedOn`, `withAdditions`) only to judge those lines.
Ran: `npx tsx --tsconfig api/tsconfig.json tests/check_c95_release_update.ts` → **46/46 passed**. I started no server or isolated copy. Ports 4482 and 4484 are the builder's and I left them alone.
Risky PR (REVIEW.md §5)? No. This diff adds no schema, migration, permission, money or CI change.

## Round-1 findings

1. **Fixed.** `engine/runtime/release-update.ts:251-253`: `additionsTakenOver` keeps only additions that are not removed, that the target release holds, and whose `filingId` is in `open`. `api/src/release-update.ts:216-217` builds `over` from it. `open` comes from `refusal(...)` read under the case's row lock (:203). It equals `before.open_ids`, or the move answers `stale` (:206). The `updateMany` `where` also carries `filingId: { in: open }`. `takenOver`, and so the toast, is built from the same `over`, so the toast no longer names a submitted person's form. The pure fail check (`check_c95_release_update.ts:107-108`) fails if the `open.includes` filter is dropped. Prepare reads only `removedAt: null` additions (`runtime.ts:106`), so a submitted filing's added form now stays visible. On the missing database-level check, the builder's reason is not quite right (Nit 7). Even so, I accept the fix: the ids written come only from the tested rule, and the write repeats the same filter.
2. **Fixed.** `api/src/case-prepare.ts:453` now passes `sOf(i.subjectId)` and `viewOf(i.subjectId)` to `sheetOf`. `:458` passes `addedOn(sOf(i.subjectId), …)`. `:496` names `onOf(i.subjectId).label`. These are the three changes asked for. Each helper falls back to the case's `s` / `view` / `curLabel` for a person who is not held (`:351-352`, `:383`), so open filings read as before. `pr-body.md:12` is narrowed: it now lists lines, channel, signing and "not needed" as still read from the case's release, and Questions asks the tech lead to row them. One leftover read is Nit 6.
3. **Fixed.** `prototype/studio/fam.png` is deleted in the diff, and the file is gone from the working tree.
4. **Fixed, and the reason for no API-level check is acceptable.** `engine/runtime/release-update.ts:233`: `moveRefusal` returns `assessment_only` first. `api/src/release-update.ts:163-164` routes the AS-2a refusal (no case moves onto an assessment-only release) through it, with the same words as before. `check_c95_release_update.ts:99-102` has a fail check: the refusal is named before `nothing_open` and before `fill_running`, with recorded and open filings present. It also has a pass check (no refusal when the release is not assessment only). The words, the code and the early return happen before any write, so nothing about this path changes. The builder says an API-level check needs an assessment-only release on the case's own combination, which the packs do not build. That is accurate, and the PR's Done when now names the pure check.
5. **Fixed.** `pr-body.md:19` now reads "differ from the open filings read at the start of the move".

## New findings (in this diff only)

6. **Nit: the narrowed claim still says "added forms" are read on the filing's release, but the "Added by the case officer" tag is not** (bug class: claim goes beyond the code). `pr-body.md:12` lists "added forms" among the things read on the submitted filing's own release. `api/src/case-prepare.ts:606` still runs `addedOn(s, i.form, i.subject)` on the case's release. Finding 1's fix now keeps a submitted filing's addition. If the new release holds that form, `withAdditions` (`engine/runtime/added-forms.ts:82-83`) drops the addition from `s`. The submitted filing's item then loses its "Added by the case officer" tag after the move, while `:458` still treats it as added. The golden case has no added form, so nothing fails today. The line itself is unchanged, but the claim about it is new in this diff. *Fix:* `addedOn(sOf(i.subject), i.form, i.subject)` at `:606` (the same pattern as `:458`). Or drop "added forms" from the claim and add it to the Questions list.
7. **Nit: the reason for no database-level check of finding 1 is inaccurate** (bug class: inaccurate claim). `pr-body.md` "Review" item 1 says such a check "would need a frozen added form on a submitted filing, which no route makes after submission". The normal path makes one: the officer adds a form while the filing is open, then the submission is recorded. A fixture could therefore be built through the routes. The fix stands (see 1). Only the wording is off. *Fix:* say the database-level check is left out for cost, not because the state cannot be reached. Or add the check to the browser pack's family section.

## Journey test (reviewer role)

Not run, so no journey score this round. The brief for this round forbids starting servers or isolated copies. The builder is running the browser and acceptance packs on this head now (ports 4482 and 4484). Round 2 is diff only, and this diff changes no screen words or flow: the panel file is untouched, and the Prepare changes are per-person reads that are byte-equal on the golden case per the builder's 65/65.

## Verdict

No open Important. Nits 6 and 7 do not block (REVIEW.md: a Nit is safe to leave). Nit 6 is a one-line fix if the builder pushes again. Otherwise the tech lead can add it to the follow-up row named under Questions.

**Verdict: Approve**

Reviewer: Approve f8811c52c0ef5487c35abbed3a6f8f15fba71795
