# Review r2: PR #6464, IJ-2 (identity join, part 2)

Round 2, diff only (REVIEW.md §6, P-277): `git diff c6214592978102dd63f64114a8b6564b1aa4680f 50d312ab09a67e85bf86ce0a6fdabefe38443426`
(code), plus `50d312ab..c870ebb` (only the review and breaker reports under `product/qa/reviews/`, records, skipped per §2).
Head reviewed: `c870ebb611f2497253be81ea8f11bf49c170bde7`.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round; round 1's P1 stands as logged)

## What I ran
Fresh isolated copy `rv2_ij2` on :4638 (AI_LIVE=off, PLATFORM_IDENTITY=local; stopped and removed after; US$0):
`tests/check_ij2_firm_from_platform.ts 4638 xr_studio_rv2_ij2` → **32 passed, 0 failed**, including every new I1, N2, M1
and m4 line.

## Round 1 findings
* **I1 (Important): fixed, root cause.** `engine/runtime/team.ts` `representativeCategoryKey` maps the seed's `rcic` and
  the Licences screen's "College member (CICC)" to the library key `rcic`, and any other type to none. It is used in both
  `representativeFacts` (the team view) and `representativeLicence` (the IMM 5476 prefill, which drops a missing value so
  the question stays asked). The test now saves the screen's own label through the API and reads `rcic` in the case's
  `imm5476.facts` (pass). A "Lawyer (law society)" record gives no category (fail). Unit pass and fail lines cover the
  label, the key, padding and case, and the other three screen types.
* **N1 (Nit): not changed; reason accepted.** The Take it route's key (`agent/case:edit`) is the whole `case` duty, so
  NOT_AN_OFFICER is not reachable through the route.
* **N2 (Nit): fixed.** `api/src/firms.ts:33-37`: inside another firm's scope `firmById` returns null before any query.
  Two test lines use a database that throws on any read: null in another firm's scope, a read attempted in the firm's
  own scope.
* **N3 (Nit): fixed.** The static line is relabelled pass, and the builder says the PR comment names the two other
  readers.
* **P1 (Pre-existing):** unchanged (`check_c611_team.ts:78`); stays for a later row.

## The breaker's items in this diff (checked, no finding)
* **M1** (`engine/runtime/team.ts:48`): left out, the opening officers are the first case officer who is not a
  representative (`.slice(0, 1)`), else the representative. This matches the dialog's default (`web/src/runtime/team.tsx:42`).
  Tested in the engine (40 officers → 1; none → the representative) and through the API (two Case officers → one).
* **m4** (`api/src/team.ts:42-44`): people who left are listed again with `left: true`. They hold no duty and no
  licence, so `may_represent` and `may_be_officer` are false. The only UI consumer (`web/src/runtime/team.tsx:39-40,
  92-93`) offers people by those two flags only, so nobody who left is offered. Tested with user-T deactivated.

## Questions (left-out work, P-582)
* Only the College type maps to a library category key. A lawyer, paralegal or notary representative's category is left
  for the form to ask. That is safe, and mapping the rest needs the library's option keys read from the source: an X-row
  if the Lead wants it.

## Journey test
Not run: no screen changes in this diff. No journey score for this check.

Reviewer: Approve c870ebb611f2497253be81ea8f11bf49c170bde7
