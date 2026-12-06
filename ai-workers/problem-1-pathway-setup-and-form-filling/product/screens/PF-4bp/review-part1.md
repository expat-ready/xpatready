# PF-4bp part 1 review: no-domain staging passkey relying party (`xr:passkeyRp`)

Round 1, full review. Reviewer: a fresh reviewer context with no earlier round on this work. Commit reviewed:
`0fd83bffa48bdd541af467d39cfb60263ee6f12c` on `claude/exciting-cerf-v74sp0`. The branch head `b4a3d94510` adds only
`screens/PF-4bp/concept.md` and `design/board.html`, and `git diff 0fd83bffa4 -- deploy/cdk` is empty, so the CDK tree
reviewed is the same at the head. Scope: `git diff origin/main 0fd83bffa4 -- …/deploy/cdk` (5 files, +117 −4). There is no
screen in this part, so the screen-review and journey-test skills have nothing to walk: **no journey score** (no UI changed;
the journey belongs to part 3, the page).

**Risky PR (REVIEW.md §5):** yes. It touches sign-in (Cognito pool sign-in factors), so every Important must be fixed or
resolved with a one-line reason before Approve.

## Summary

1 Important, 2 Nit, 0 Pre-existing

The code is right. All three guards hold, production cannot get the value, every template built without the value is
byte-identical to `origin/main`, and the tests catch the mutations that matter. The one Important is the README. It
contradicts the new behaviour in one place, gives a false reason for the staging host, and its deploy steps leave the
flag out. Someone following the steps for a routine redeploy would quietly turn passkeys off on the live staff pools.

## What I ran (in `deploy/cdk`)

| Command | Result |
|---|---|
| `npm test` | exit 0; 242 tests, 242 pass, 0 fail |
| `npm run synth` | exit 0 |
| Synth `origin/main` (worktree) and head with three contexts: none (domain default), `xr:domain=none` + certArn, `xr:domain=none` + `xr:edge=cloudfront` + prefix list. Then `cmp` all 4 templates for each context | **all 12 byte-identical** |
| Head, no-domain + certArn, with against without `xr:passkeyRp=app.staging.lab.expatready.com` | only `xr-staging.template.json` differs, and only in the two staff pools: `Policies.SignInPolicy.AllowedFirstAuthFactors [PASSWORD, WEB_AUTHN]`, `WebAuthnFactorConfiguration MULTI_FACTOR_WITH_USER_VERIFICATION`, `WebAuthnRelyingPartyID app.staging.lab.expatready.com`, `WebAuthnUserVerification required`. The clients' pool, app clients and both production templates do not change. No `UserPoolDomain` (concept §2 F3: the RP need not be a custom domain) |
| The F3 CLI path that also synthesizes production in no-domain edge mode, with `xr:passkeyRp` | refused: `xr:passkeyRp is not used with xr:edge=cloudfront …` |

**Mutations** (`node --test test/passkey-rp.test.ts`, restored after each; `git status` clean afterwards):

| Mutation | Result |
|---|---|
| M1: drop the domain/edge guard (`service.ts:142`) | caught (5 pass, 1 fail) |
| M4: `estate.ts:150` passes `xr:passkeyRp` to production too | caught (the whole file fails: the production stack in default domain mode throws) |
| M5: emit `staging.lab.expatready.com` as the RP | caught |
| M6: clients' pool gets passkeys too (`staff &&` removed) | caught (2 fail) |
| M3: drop the production guard (`service.ts:144`) | **survives** (6 pass). The guard can never run: see Nit 2 |

## Guards: correctness

* **Production cannot get the value.** `estate.ts:150` gives `undefined` to production whatever the context says. In the
  construct, production with the value is refused on every path. Domain mode hits `service.ts:142` ("is for
  xr:domain=none only"). No-domain without edge throws earlier at `service.ts:137` ("xr:domain=none is for staging
  only"). Edge mode hits the edge message at `:142`. M4 shows a production leak would fail the tests.
* **Domain mode** is refused, not ignored. If it were only ignored, `rp = noDomain ? passkeyRp : domain` would quietly
  build passkeys for the domain anyway (M1).
* **Shape:** `DOMAIN_PATTERN` refuses upper case, a trailing dot, a scheme, `localhost`, the empty string (what
  `-c xr:passkeyRp=` gives), a leading space, a wildcard and a number. Each of these is tested at
  `passkey-rp.test.ts:93-94`.
* **Checks against a wrong RP:** `passkeyFindings` (`service-checks.ts:297-308`) compares `WebAuthnRelyingPartyID`
  exactly with the host it is given. The fail test (`passkey-rp.test.ts:73-89`) covers another host, the parent
  `staging.lab.expatready.com`, factors removed, verification `preferred` and `SINGLE_FACTOR`, on each staff pool. It also
  holds that checking the same template as plain no-domain flags "passkeys on with no domain". So an RP that differs from
  the host the check is given is caught. One limit: nothing ties that host to the host staging really answers on (see
  Questions).

## Findings

### Important

**I1. The README contradicts the change and its runbook leaves the flag out** (bug class: stale runbook / doc contradicts
code; sign-in, so risky).
* `deploy/cdk/README.md:79` still says "No-domain staging has no relying party to name, so passkeys stay off there." The
  new bullet at `:92` says the opposite.
* `README.md:92` says the host is "the name its certificate is for". The certificate the README's own order makes
  (`bin/self-signed-cert.sh:11`, step 1 at `:95`) is for `NAME="*.${REGION}.elb.amazonaws.com"`, not
  `app.staging.lab.expatready.com`. Whichever certificate really serves `app.staging…` today is not described here, so
  that reason is unsupported.
* The "Order" steps (`README.md:96` and `:98`, "The same deploy with `-c xr:serviceTasks=1`") never pass
  `-c xr:passkeyRp`. The value is context, read again on every deploy, so a redeploy that follows these steps after
  passkeys are on removes `WebAuthn*` and `WEB_AUTHN` from both live staff pools in place. Passkeys people registered stop
  working, and Cognito already refused one passkey change in place on 22 Nov (README `:92`).
* **Fix:** change `:79` to "…passkeys stay off there unless `xr:passkeyRp` names the host (No-domain mode below)". Replace
  "the name its certificate is for" with what is true (the host staging answers on), or name the certificate that serves
  it. Add `-c xr:passkeyRp=app.staging.lab.expatready.com` to steps 2 and 4, with the line "every later deploy of staging
  must repeat it, or the pools drop passkeys".

### Nit

**N1.** `passkey-rp.test.ts:96-98` says "the construct refuses it there too", but both assertions match the edge
message and the "domain only" message, never the production message (bug class: test names a guard it does not hit).
**Fix:** reword the comment to say which guards fire, or drop it with N2.

**N2.** `service.ts:144` (`passkeyRp … stage === "production"` → "is for staging only") can never run. Every production
input is refused earlier, at `:137` or `:142`, and mutation M3 survives (bug class: dead guard). **Fix:** remove it, or
move it first so its words are the ones a production attempt sees and the test can match `/is for staging only/`.

### Pre-existing

None.

## Questions (left-out work, P-582)

* **The RP host is not pinned.** Any well-formed host passes synth and every check: a typo such as
  `app.staging.lab.expatready.co`, a parent such as `lab.expatready.com`, or a public suffix such as `elb.amazonaws.com`.
  The checks are only as good as the host they are given, and nothing in the template records the host staging really
  answers on. The README's "refused … for a near-miss host" means a malformed string, as `DOMAIN_PATTERN`'s comment uses
  the term, not a near miss of the real host. Should the Lead want it, a later row could pin the staging RP as a
  constant (refusing any other) or cross-check it at the staging proof. Not a finding: the concept's §8 staging proof
  ("a passkey from another site refused") covers it at deploy.
* **Cognito accepting a non-custom-domain RP on a pool with no domain** is still "Unconfirmed until the staging proof"
  (concept §2 F3). So is the in-place update. Both are already on the staging proof list.

## Verdict

One open Important (I1) on a risky PR (sign-in). The fix is clear and only touches the README, and the code needs no
change. Re-review is diff-only (round 2) against `0fd83bffa48bdd541af467d39cfb60263ee6f12c`.

Verdict: Changes 0fd83bffa48bdd541af467d39cfb60263ee6f12c

## Round 2 (diff only)

This round reads only `git diff 0fd83bffa4 b6861fe4ad -- …/deploy/cdk`: `README.md` (+4 −4), `lib/service.ts` (+1 −1)
and `test/passkey-rp.test.ts` (+4 −3). The head is `b6861fe4adf737d51f67a1d04dd1a392bf08b948`. The records files in that
commit (this review and the concept challenge) are not reviewed.

**Summary:** 0 Important, 0 Nit, 0 Pre-existing (new in this round). Round 1's I1 and both Nits are fixed.

### What I ran (in `deploy/cdk`)

| Command | Result |
|---|---|
| `npm test` | exit 0; 242 tests, 242 pass, 0 fail |
| `npm run synth` | exit 0 |
| Templates at the head compared with round 1's head (`0fd83bffa4`) for three contexts: default domain, `xr:domain=none` + certArn, and the same + `xr:passkeyRp`. Then `cmp` all 4 templates for each context | **all 12 byte-identical**: the guards only moved, so no template changed |
| M3 again: drop the production guard (`service.ts:142`) | **now caught** (5 pass, 1 fail). It survived in round 1 |

### Round 1 findings

* **I1, fixed.**
  * `README.md:79` now says passkeys stay off on no-domain staging "unless `-c xr:passkeyRp=<host>` names one".
  * `:92` drops the certificate claim and gives the true reason: the host staging is served on, and the browser takes an RP
    only on that host or under it.
  * `:92` also adds the warning: the value is read on every deploy, so leaving it out takes passkeys off both staff pools
    in place.
  * Steps 2 and 4 (`:96`, `:98`) carry `-c xr:passkeyRp=app.staging.lab.expatready.com` (step 4: "the same as step 2").
  * This fixes the root cause: the runbook now gives the flag, and the README no longer contradicts itself.
* **N1 and N2, fixed.** The production refusal is now the first passkey guard (`service.ts:142`), with its own words
  ("is for staging only (production has its domain, or CloudFront's address)"). The test (`passkey-rp.test.ts:97-98`)
  matches those words for production in both default and edge mode, and M3 shows it would fail without the guard. The
  earlier `xr:domain=none is for staging only` throw (`:137`) still comes first for production in no-domain mode without
  edge. That path was refused before too, so nothing is lost.
* **Question (the RP host is not pinned), the builder's answer accepted.** The README names the value and the staging
  proof checks it (concept §8: "a passkey from another site refused"). I do not hold it Important: a wrong host only
  breaks staging passkeys, which that proof would show, and it cannot open sign-in more widely. The check still compares
  against the host it is given. It stays under Questions as left-out work for the Lead.

Not raised (REVIEW.md §6, outside the diff): the code comment at `service.ts:140` still says "the host its certificate is
for". It is unchanged context, not a changed line.

Verdict: Approve b6861fe4adf737d51f67a1d04dd1a392bf08b948
