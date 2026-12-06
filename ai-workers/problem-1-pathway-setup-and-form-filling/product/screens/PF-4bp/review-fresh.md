# PF-4bp fresh review (REVIEW.md §6): whole head 41675d2cfb against origin/main

Fresh reviewer, no earlier round on this branch. Scope: `git diff origin/main 41675d2cfb` (11 files): PF-4bp part 1 (passkeys
on Cognito, part 1: `xr:passkeyRp`, the passkey relying party for no-domain staging, in `deploy/cdk`) and the records
(concept r2, board, challenge, review-part1, PR body, comment lines). Risky: sign-in (REVIEW.md §5).

**Summary: 1 Important, 1 Nit, 0 Pre-existing.**

## What I ran (head 41675d2cfb, `deploy/cdk`)
| Check | Result |
|---|---|
| `npm test` | exit 0, 242 pass, 0 fail; `test/passkey-rp.test.ts` alone 6 of 6 |
| `npm run synth` | exit 0 |
| `pr-body-check.py --body <body minus Title line and blank> --title "<title>"` | exit 0, PASS (Completes line, no personal name, no new package; the R1-title check "not run here") |
| Templates, origin/main against head, without `xr:passkeyRp`, four contexts: default; `xr:domain=lab.expatready.com xr:serviceTasks=1` (staging's live context, see I1); `xr:domain=none` + certArn; `xr:domain=none` + CloudFront edge | all stacks byte-identical in all four |
| Head, staging's live context plus `xr:passkeyRp=app.staging.lab.expatready.com` | refused: "xr:passkeyRp is for xr:domain=none only …" |
| Head, staging's live context: staff pools' `WebAuthnRelyingPartyID` | `staging.lab.expatready.com` on both staff pools, none on clients |
| Mutations (scratch copy, not the repository): RP emitted as `staging.lab.expatready.com`; domain/edge refusal removed; `rp = noDomain ? undefined : domain`; production guard removed; `DOMAIN_PATTERN` test removed | each caught: 1, 1, 2, 1, 1 tests fail |

## Code: correct and safe
* **Can the value reach production?** No. `estate.ts:150` passes `undefined` for production. `service.ts:142` refuses
  `passkeyRp` on production before any other passkey guard, and the test covers the default and edge paths.
* **Templates without the value:** unchanged. See the table above, including the context staging is actually deployed with.
* **Wrong relying party:** `poolFindings` catches any RP other than the host it is given (test lines 74-87). Nothing pins
  that host to the one staging really serves. review-part1.md Questions already names this, so I do not raise it again.
* **Test strength:** pass and fail cases for every rule, and the mutations above are all caught.

## Findings

### Important
**I1. Part 1 assumes staging runs with no domain and has passkeys off. The repository's own AWS reads show it runs with a
domain and its staff pools already take passkeys** (bug class: wrong premise in a runbook and claims; sign-in, so risky).
This is the root cause: the brief and records took README's no-domain section as staging's mode. Not a symptom.
* Evidence: on 4 Dec, `reports/aws-evidence/2026-12-04/16-p23.out:37,39` reads both live staff pools as
  `PASSWORD WEB_AUTHN … staging.lab.expatready.com required`. Line `:41` is `https://app.staging.lab.expatready.com … ssl=0`,
  which is a verified certificate, not a self-signed one. On 5 Dec, staging was deployed again with
  `-c xr:domain=lab.expatready.com -c xr:serviceTasks=1`, with "No … Cognito lines" in the diff
  (`qa/evidence/2026-12-05-R1.66-guardduty-live-proof.md` steps 2-3). `design/real-product-path-2026-11-30.md:34` says
  "Live in domain mode". With that context, head synthesizes RP `staging.lab.expatready.com`, which covers
  `app.staging.lab.expatready.com` (a browser takes a parent domain as RP).
* Wrong because of it:
  * `qa/reviews/…pr-body.md:4`: "Staging runs in no-domain mode (`-c xr:domain=none …`) … where the staff pools had
    passkeys off".
  * `pr-body.md:9`: the "Why" says R1.5 needs the RP set "before any page can register a passkey there". It is already set.
  * Title `:1`: "staging's staff pools take passkeys".
  * `deploy/cdk/README.md:92`: "staging: `app.staging.lab.expatready.com`, the host staging is served on", under no-domain mode.
  * `README.md:96,98`: steps 2 and 4 tell the reader to add `xr:passkeyRp` for passkeys on staging.
  * `screens/PF-4bp/concept.md:18-19` (F3): "ours has neither, so staging names `app.staging.lab.expatready.com` (part 1)".
  * `test/passkey-rp.test.ts:1-2`: "no-domain staging, the mode staging runs in".
  * `pr-comments.md:17` (line 3 for the tech lead): asks for a guard on a value staging does not use.
  * The PR's first mutation and test `:76` call `staging.lab.expatready.com` a wrong RP. That is right only in no-domain
    mode, yet it is the RP live staging uses today.
* Harm: an operator who believes these lines runs
  `cdk deploy xr-staging -c xr:domain=none -c xr:certArn=<arn> -c xr:passkeyRp=app.staging.lab.expatready.com` against the
  live stack. That moves staging out of domain mode, so the zone, wildcard certificate and mail identity go. It also
  changes the RP of both live staff pools in place, which voids any passkey made for `staging.lab.expatready.com`.
* Fix:
  * Correct the records. The PR body (title, `:4`, `:9`) says staging runs in domain mode (`xr:domain=lab.expatready.com`)
    with passkeys already on, RP `staging.lab.expatready.com`.
  * Fix the README `:92`: drop "the host staging is served on" and the staging host. Keep `xr:passkeyRp` as a no-domain
    fallback only, or drop part 1. That choice is the tech lead's.
  * Fix the README `:96,98`: remove the staging passkey addition, or mark it "only if staging is ever moved to no-domain".
  * Concept F3 and §8: the staging proof runs on the existing RP `staging.lab.expatready.com`.
  * Remove or reword comment line 3, and the test header `:1-2`.
  * No code change is needed for safety: the code refuses the value on the live context.

### Nit
**N1.** `pr-body.md:1` and `:5` say "the passkey concept r1". The head carries concept r2 (`concept.md:1`), as the body's own
Review section says (bug class: stale record). Fix: say r2.
* The earlier Nit on `lib/service.ts:140` ("the host its certificate is for") is review-part1.md round 2's. Not repeated.

### Pre-existing
None.

## Records checked otherwise
* Verified true:
  * The PR body's check numbers: 242 pass, 6 of 6, synth exit 0.
  * The three mutation lines: each caught as stated.
  * "Byte-identical without the value": confirmed, and for a fourth context too.
  * The review-part1 gate line SHA `b6861fe4ad…`.
  * The `service.ts:140` Nit location.
* No personal names: pr-body-check PASS, and I read the records. No immigration values: this is sign-in only.
* `pr-comments.md:24` holds the placeholder `FRESH_REVIEWER_LINE` for this line.

## Questions (left-out work, P-582)
* Is part 1 needed at all while staging runs in domain mode? If it is kept as a no-domain fallback, it needs no staging
  host in the README. The tech lead decides.
* Concept parts 2 and 3 should build on RP `staging.lab.expatready.com`, and the staging-proof wording should follow.

## Screen review and journey test
* No screen and no app code on this branch, so the screen-review checks (D1-D20, the BIC scorecard, walks at 1440 and
  1024 px) do not apply.
* The journey test is not scored: there is no journey to walk (concept parts 2 and 3 build the page). No journey-test report.

## Verdict
Changes: one open Important (I1) on a risky PR. The fix is records only, unless the tech lead drops part 1.

Fresh reviewer: Changes 41675d2cfbca531994775abd6cd876f4ffd8d403

## Round 2 (diff only: `git diff 41675d2cfb 085cddb8d1`, head 085cddb8d1)

**Summary: 0 Important, 0 Nit, 0 Pre-existing** (nothing new raised; I1 and N1 checked below).

| Check | Result |
|---|---|
| `git diff origin/main 085cddb8d1 -- deploy/cdk/lib deploy/cdk/bin deploy/cdk/README.md` | empty: the `xr:passkeyRp` code and README lines are reverted; only `test/passkey-rp.test.ts` is new |
| `npm test` | exit 0, 239 pass, 0 fail (`passkey-rp.test.ts` 3 of 3) |
| `npm run synth` | exit 0 |
| `pr-body-check.py` on the new body (Title line and blank removed) | exit 0, PASS |
| Mutations on a scratch copy of `lib/service.ts`: RP `other.${domain}`; staff passkeys off; RP the parent `base` | caught: 2, 2 and 1 tests fail. That matches the body's two mutation lines, and the third shows the pin holds the exact RP |

* **I1: fixed (root cause).** No code or README now says staging runs with no domain:
  * The test pins staging's real deploy context (`xr:domain=lab.expatready.com`, `xr:serviceTasks=1`, as the 5 Dec evidence step 3 has it).
  * It asserts RP `staging.lab.expatready.com` on both staff pools, which matches `16-p23.out:37,39`.
  * The PR body, concept F3 and §8 (r2.1) and comment line 3 now state the domain mode and the live passkeys.
  * Comment lines: the old `Reviewer: Approve b6861fe4ad` is marked not to post, which is right, since it approved reverted code.
* **N1: fixed.** The title and body say concept r2 or r2.1.
* **Observation, not a finding:** the fail test's first loop exercises the test's own `coversHost` helper. The protection
  of the product comes from its second half (`poolFindings` refusing a moved RP) and the pass tests, which the mutations confirm.

**Round 2 verdict:** no open Important. The PR is risky (sign-in), and I1 is fixed.

Fresh reviewer: Approve 085cddb8d1c5e114d8db91928c8a38b910a92bf7
