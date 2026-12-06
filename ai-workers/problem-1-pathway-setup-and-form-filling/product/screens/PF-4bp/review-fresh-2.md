# PF-4bp fresh review 2 (REVIEW.md §6): whole head d5a531b936 against origin/main

Fresh reviewer, with no earlier round on #5293. The two earlier reviewers have used their rounds (`review-part1.md`,
`review-fresh.md`). Scope: `git diff origin/main...d5a531b936` (8 files, merge base 7312709e44):
* one new test, `deploy/cdk/test/passkey-rp.test.ts` (PF-4bp part 1, passkeys on Cognito);
* records: concept r2.1, board r2, the challenge, review-part1, review-fresh, and the PR body and comment-line files.

This PR is risky because it touches sign-in (REVIEW.md §5).

**Summary: 0 Important, 2 Nit, 0 Pre-existing.**

## What I ran (head d5a531b936)
| Check | Result |
|---|---|
| `deploy/cdk`: `npm test` | exit 0: 239 pass, 0 fail. `node --test test/passkey-rp.test.ts` alone: 3 of 3 |
| `deploy/cdk`: `npm run synth` | exit 0 |
| `git diff --stat origin/main...d5a531b936` | only the test under deploy/cdk. `lib/`, `bin/` and `README.md` are untouched, so every template is unchanged. main has not changed deploy/cdk between 7312709e44 and c94cd8adcb |
| `git merge-tree --write-tree origin/main d5a531b936` | exit 0: merges cleanly onto today's main c94cd8adcb |
| `pr-body-check.py --body <body minus "Title:" line and blank> --title "<title>"` | exit 0, PASS: the Completes line, no personal name, no new package. The R1-title check is "not run here" because it needs GitHub's env |
| Mutations to `lib/service.ts` in a scratch copy at `$SCRATCH/studio/deploy/cdk`, restored after each one and diffed against the repository: (1) relying party `` `other.${domain}` ``; (2) staff passkeys off (`false && …`); (3) staging prefix `stg.` instead of `staging.`; (4) own-staff pool only, relying party `evil.example`; (5) relying party the parent `base` (`lab.expatready.com`) | caught by 2, 2, 2, 2 and 1 failing tests (exit 1). (1) and (2) match the PR body's two mutation lines exactly. (3) shows that a renamed staging host fails the test. (4) shows that each pool is checked separately. (5) shows that a parent relying party, valid under WebAuthn, still fails because the pin is exact |

## The test: correct, and it catches a relying party moved off the app's host
* **Context.** `STAGING_CONTEXT` (`passkey-rp.test.ts:16`) is the context of the 5 Dec deploy:
  `xr:domain=lab.expatready.com -c xr:serviceTasks=1` (`qa/evidence/2026-12-05-R1.66-guardduty-live-proof.md:6,11`).
  `service.ts:141` turns that domain into `staging.lab.expatready.com` for the staging stack. The test therefore checks
  the same template that was deployed.
* **Pass tests (`:32-46`).** Both staff pools are named and checked one by one. Each must have:
  * first factors exactly `PASSWORD, WEB_AUTHN`;
  * relying party exactly `staging.lab.expatready.com`;
  * user verification `required`;
  * `MULTI_FACTOR_WITH_USER_VERIFICATION`.

  The test also runs `poolFindings(staging, "staging", RP)` and expects no findings. That call adds the tier, the
  clients' pool and the app client rules. `:44-46` is in practice implied by `:37` once `RP` is a constant. It still
  documents the covering rule against the app's host. Mutations 1 to 4 show that either test fails on its own.
* **Fail test (`:48-56`).**
  * The first loop checks only the test's own `coversHost` helper. `review-fresh.md` round 2 already notes this, so I
    do not raise it again.
  * The second half edits a cloned template and asserts that the product's `poolFindings` refuses the moved relying
    party. Its message text matches `service-checks.ts:304`, ``passkey relying party ${json(rp)}, not ${domain}``.
* **Safety.** The test is synth-only: no AWS account, key or network, and it adds no package.

## Evidence: it says what the test and the records claim
* `reports/aws-evidence/2026-12-04/16-p23.out:37,39` shows both live staff pools as `ON … PASSWORD WEB_AUTHN … True
  staging.lab.expatready.com required`. `:38` shows the clients' pool with no passkey. `:41-43` shows
  app.staging.lab.expatready.com answering over HTTPS with a verified certificate (`ssl=0`). The script `16-p23.sh:11`
  reads exactly those fields.
* The 5 Dec deploy came after that read. Its diff had "No … Cognito lines" (guardduty proof `:10`), so the 4 Dec pool read
  still holds.
* The PR body's part 1 bullets, concept F3 (`concept.md:18-19`) and comment line 3 state only what these two files show.

## Records: accurate against the code and against each other
* **PR body.**
  * The check numbers are right: 239 pass, 3 of 3, synth exit 0.
  * The two mutation lines are right (mutations 1 and 2 above).
  * "`lib/`, `bin/` and `README.md` equal origin/main" is right.
  * The "Done when" lines match the three tests: 2 pass tests, 1 fail test with the four listed host kinds.
  * The challenge counts are right. `challenge.md` has 0 Blocker, M1-M4 and m1-m7, and concept r2 tags each one.
  * Concept r2.1 and board r2 match the files' own headers.
* **Comment lines.**
  * Step 0 (refresh #5293's title and body) is right: the old title named the reverted `xr:passkeyRp`.
  * The answer to Lead 33 is right. It matches `review-fresh.md` round 2 and `git log` (085cddb8d1, then a0170f702e and
    d5a531b936). `git diff --stat 085cddb8d1..d5a531b936` shows records only.
  * Questions 1-4 match concept §9 and the body. The founder question gives its recommendation first, with the cost of
    choosing A.
  * Line 5 is Nit N1.
* **History records.**
  * `review-part1.md` (Approve b6861fe4ad) and `challenge.md:88` ("Part 1's `xr:passkeyRp` guards … are sound") describe
    the reverted draft as it was then. The records keep their facts (AGENTS rule 8), and the body and the comment lines
    both mark b6861fe4ad as not to post.
* **Names and immigration values.** No personal names: the body check passed, and I read the records. No immigration
  values: the PR covers sign-in only. The limits in concept §7 (the 26th try from one address gives 429) are the
  existing PF-4bs limits that challenge m1 quotes, not new values.

## Findings

### Important
None.

### Nit
**N1.** `qa/reviews/claude-exciting-cerf-v74sp0.pr-comments.md:16,34` (bug class: stale gate line).
* Problem: line 5 stages `Fresh reviewer: Approve 085cddb8d1…` "on the branch head" and calls the later records-only
  commits covered by "REVIEW.md §6". But §6 keeps an approval only across a pure merge of main. Any other push after
  Approve needs a review of that push.
* Fix: this review covers the current head, so stage this file's last line in place of line 5, and drop the §6 reason.

**N2.** `deploy/cdk/test/passkey-rp.test.ts:4-5` (bug class: claim wider than its evidence).
* Problem: the header says the 4 Dec read "shows the same on the live pools". `16-p23.sh` reads first factors, relying
  party and user verification only. It does not read `WebAuthnFactorConfiguration` or the tier, which the test also pins.
* Fix: say "shows the same first factors, relying party and user verification on the live pools". The PR body already
  words it that way.

### Pre-existing
None.

## Screen review and journey test
* No screen and no app code, so the screen-review checks (concept fit at 1440 and 1024 px, the BIC-01 to BIC-20
  scorecard) do not apply.
* There is no journey to walk, so the journey test gets no score out of 10 and there is no journey-test report. Concept
  parts 2 and 3 build the page and the Profile row; the journey (§1) is walked on those PRs.

## Questions (left-out work, P-582)
* The row's own "Done when" is not in this PR, as the body says, and is named for parts 2 and 3 (concept §7):
  * a browser test with a virtual authenticator;
  * another relying party's passkey refused in our words;
  * QA-643 (the pools' passkey half) re-tested.
* `qa/CAPABILITIES.md:141` (R1.1) still records the smoke's firm address as "SKIP, no domain". The live reads show domain
  mode, so the Lead may want qa to look at that line again. It is outside this diff, so this is not a finding.

## Verdict
**Approve.** No open Important on a risky (sign-in) PR. The test pins the deployed context's relying party, and my own
mutations confirm it fails when that relying party moves off the app's host.

Fresh reviewer: Approve d5a531b936b61a68e2ad9f5fab404b33ecaf84e5

## Round 2 (diff only: `git diff d5a531b936..cbf118dd22`, head cbf118dd22)

**Summary: 0 Important, 0 Nit, 0 Pre-existing.** Nothing new is raised. N1 and N2 were Nits and stay non-blocking.

| Check | Result |
|---|---|
| `git diff --stat d5a531b936 470f6714b2` | records only, 3 files: this review file (word for word as written in round 1), `pr-comments.md` (+2 −1) and the new `claude-exciting-cerf-v74sp0.handover.md`. No `.ts` and nothing under deploy/cdk |
| Merge cbf118dd22 | parents 470f6714b2 and ad77fe8202, which equals origin/main (#5389, QA-887) |
| Merge touches the PR's files? | No. The merge changes 365 files against its first parent, and none of them is one of the PR's 10 files or sits under deploy/cdk. `git diff 470f6714b2 cbf118dd22 -- <PR files>` is empty |
| Conflicts resolved by hand? | No. `git merge-tree --write-tree 470f6714b2 ad77fe8202` exits 0, and its tree is identical to cbf118dd22's tree, so this is a clean auto-merge |
| `git diff --stat origin/main...cbf118dd22` | exactly the 10 PR files: the test, the 6 under screens/PF-4bp and the 3 `qa/reviews/claude-exciting-cerf-v74sp0.*` files |
| `deploy/cdk` on cbf118dd22: `npm test` | exit 0: 239 pass, 0 fail, the 3 PF-4bp part 1 tests among them |
| `deploy/cdk` on cbf118dd22: `npm run synth` | exit 0 |

* **N1 (stale gate line): fixed in the records.** `pr-comments.md` line 5 now stages `Fresh reviewer: Approve d5a531b936…`
  and drops the misquoted §6 reason. This round's line below supersedes it, because the head is now the merge.
* **N2 (claim wider than its evidence): deferred.** `pr-comments.md` line 6 sends it to part 2's PR. That is acceptable
  for a Nit.
* The hand-over file has no personal names and no immigration values. Its claims match `git log`.
* REVIEW.md §6: this merge of main touches none of the PR's files, so on its own it would keep the approval. The
  records-only commit before it is reviewed here as this round.

**Round 2 verdict:** Approve. No open Important on a risky (sign-in) PR.

Fresh reviewer: Approve cbf118dd22a350612c9923d80c53e50b6ce8cb14

## Round 3 (diff only: `git diff cbf118dd22..8d179eb580`, head 8d179eb580; Lead 38's take-over lane, 6 Dec 14:5x IST)

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

| Check | Result |
|---|---|
| `git diff --stat cbf118dd22 8d179eb580` | records only, 3 files: this review file (+26, round 2), `pr-comments.md` (+1 −1, line 5) and `handover.md` (+2 −2). No `.ts`, nothing under deploy/cdk |
| Round 2's claims | match `git log` and `git diff --stat origin/main...HEAD` (the same 10 PR files) |
| Conflict with origin/main 4021e1d77c (6 Dec 08:59Z) | none: `git merge-tree --write-tree HEAD origin/main` exits 0. Main changed nothing under deploy/ since the merge base, so no second merge (P-270) |
| Checks on 8d179eb580 (draft) | guard, pr-rules, lint, CodeQL (3 languages) and noted: success; the rest skipped as a draft (ci.yml P-371 (1)); none red. The red pr-rules, guard and lint on cbf118dd22 were "cancelled" (superseded by the push of 8d179eb580), not failures |
| `deploy/cdk` on 8d179eb580: `npm ci && npm test` | 239 pass, 0 fail |
| `deploy/cdk` on 8d179eb580: `npm run synth` | exit 0 |
| AWS deploy needed? | No. Part 1 is a pin test; `lib/` equals origin/main, so nothing changes on AWS |

**Round 3 verdict:** Approve.

Reviewer: Approve 8d179eb580dbe7ab5f4ebe11a1abffc72496963f
