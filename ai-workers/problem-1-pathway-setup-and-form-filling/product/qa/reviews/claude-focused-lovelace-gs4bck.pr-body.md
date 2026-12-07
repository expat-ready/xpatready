Title: deps: D6 — clear the open Dependabot alerts in studio (glob, minimatch)

Shared file changed: the studio's `package.json` and `package-lock.json` (dependency versions and `overrides` only; no migration, no contract, no app code).

## Explainer
What changed: two tooling libraries that the studio's lint, coverage and email-preview tools use, `glob` and `minimatch`, move to their patched versions. `typescript-eslint` moves 8.72.2 → 8.74.0 so its own range already asks for the patched `minimatch`.
Why: lab row D6 (Dependabot security alerts). The brief listed 17 alerts (1 critical, 5 high). When this lane started (7 Dec), GitHub showed **no open critical or high alert**: Dependabot's own security PR (commit 9c850b86, "deps: bump the npm-security group", merged 6 Dec 03:32 UTC) had fixed cross-spawn (critical #42; high #49, #50), engine.io (#41, #53), ws (#46) and react-router (#39, #40, #48). Six alerts were still open, 4 moderate and 2 low, all transitive `glob`/`minimatch`. This PR fixes five of them and answers the sixth with a reason (below).
What could break: (1) `glob` 13 → 14 and `minimatch` 10 → 11 are major versions, forced by `overrides` under two packages whose own ranges still say 13/10: `test-exclude` (inside c8, coverage) and `react-email`'s preview CLI. test-exclude uses `{ glob }` (called and as `glob.sync`) and `{ minimatch }`; react-email's CLI uses only `{ glob }` and `glob.sync`. glob 14 and minimatch 11 keep all of these (read in their `dist`; the reviewer ran test-exclude's `globSync()` and `glob()` on glob 14: 915 files each under `api/src`). Neither runs in the app server or the browser build. (2) The typescript-eslint minor bump could change lint findings. Measured: none changed (below).

## What and why
| Alert | Severity | Package (manifest) | Was | Now | How |
| --- | --- | --- | --- | --- | --- |
| #22 GHSA-g3hv-75wg-m249 | moderate | minimatch (studio) | 10.2.6 | 11.0.10 | override `minimatch: 11.0.10` |
| #45 GHSA-c859-jr93-m5j4 | moderate | minimatch (studio) | 10.2.6, 11.0.8 | 11.0.10 | same |
| #52 GHSA-3924-r96c-gp9w | low | minimatch (studio) | 11.0.8 (eslint, @eslint/config-array) | 11.0.10 | same |
| #37 GHSA-qxr8-q827-836c | moderate | glob (studio) | 13.0.7 | 14.0.8 | override `glob: 14.0.8` |
| #51 GHSA-c6wh-w8c3-cv3g | moderate | glob (studio) | 13.0.7 | 14.0.8 | same |
| #54 GHSA-3924-r96c-gp9w | low | minimatch (deploy/cdk) | 11.0.9, bundled inside aws-cdk-lib 2.278.0 | unchanged | **answered, not dismissed:** see Plan |

What moved in the lockfile (npm 11.19.0 on node 24.21.0, the `.nvmrc` version; no hand edits): `typescript-eslint` and its 9 `@typescript-eslint/*` packages 8.72.2 → 8.74.0, `glob` 13.0.7 → 14.0.8, `minimatch` 10.2.6 → 11.0.10 (the two nested 11.0.8 copies gone), `path-scurry` 2.0.2 → 3.0.3, `lru-cache` 11.5.3 → 11.5.4, `ignore` 7.0.14 → 7.0.17 (under the eslint plugin). Nothing else. `npm audit` in studio: **0 vulnerabilities** (was 6).

**Kept at the gate pin:** a first commit (3aad2f8d) also bumped `react-email` 6.11.6 → 6.11.19. `tests/check_pfle_libraries.ts` (PF-Le, the message editor's libraries; tech gate entries 15 and 16) pins react-email at exactly 6.11.6, and it failed. The second commit (3c515cb7) puts react-email back at 6.11.6 and overrides `glob` under it instead. The pin and the check are unchanged.

## Plan
1. Bump with the package manager, lockfile regenerated (done). 2. Type check, lint against main, email checks, gate B and the browser tests on isolated copies, live AI off (done, below). 3. Reviewer on the exact head. 4. Fix #54 later, when an aws-cdk-lib release bundles minimatch ≥ 11.0.10: 2.278.0 is the newest release (npm, 7 Dec) and still bundles 11.0.9. A bundled dependency cannot be overridden with npm `overrides`. The CDK package is synth-only: it renders templates on a developer machine and nothing is deployed from it. Dependabot's weekly run opens the aws-cdk-lib bump when one ships. Until then the alert stays open, with this line as its answer.

**The overrides are global** (`glob`, `minimatch`): any later package asking for an older major is moved up too. They come out when test-exclude and react-email widen their own ranges (`npm ls glob minimatch` shows `overridden` until then). The tech lead may add a tracking row for this and for #54.

**Stale Dependabot PRs:** none superseded. #5349 (67 minor/patch updates in 3 folders) and #4693 (GitHub Actions) do much more than this PR. They stay open for their own review, and this PR closes neither.

## Checks and results (live AI off: `STUDIO_AI_LIVE`, `STUDIO_PEOPLE_AI_LIVE` unset; US$0)
* `cloud-setup.sh` (database, Prisma client, web build): exit 0.
* Type check `typecheck.mjs`: PASS, no new type errors (15 known, 0 fixed).
* eslint (studio-lint's own command) on this branch and on origin/main 7f07ae66: 252 findings beyond `eslint-suppressions.json` on each; the per-file, per-rule, per-line diff is empty.
* `tests/check_pfle_libraries.ts`: 21 passed, 0 failed (it also builds the web app and finds no preview-CLI code in the bundle).
* `tests/check_pf13_branding.ts`: 30 passed, 0 failed; `tests/check_pf19r_every_sender.ts`: 23 passed, 0 failed.
* Gate B on isolated copies, port 4438, each on its scoring data (`verify-plan.sh`'s nearest 4): C11.8 34/34 on the six; C11.17 24/24 on the six; C3.10 8/8 on the six; C11.1 17/17 fixture only (NOT TESTED on the six: its run line has setup steps). Exit 0, 336 s. The 13 LEFT rows are CI's job "packs".
* Browser tests the plan named: `check_a24_2_case_list_browser.ts` 39/39, `check_a24_3_client_principal_browser.ts` 41/41, each on its own copy (ports 4441, 4442), started and stopped in the same command; no copy left running.
* The verify skill's trial list (`.claude/skills/verify/lanes.txt`) names no lane, so the skill is off; its plan and RUN line were used by hand, as above.

Verify: 3c515cb7 · PASS · CAPS C11.8 C11.1 C11.17 C3.10 (+13 left to CI) · ALSO 2 · about 10 min · run 1/3 · checks: journeys, console/axe, saved-once (speed, screenshots: not yet)

## Done when
The critical and high alerts are gone (they were already, 6 Dec, see Explainer), the five moderate/low studio alerts close when this merges, #54 is answered above, `ci` is green, and a fresh reviewer's `Reviewer: Approve <full sha>` names this head.

Mutation: none. This PR changes dependency versions only, with no business rule. The proof is the existing checks above plus `npm audit` (6 → 0).

Docs read: glob@14.0.8 exports (its package.json `exports` and `dist`; npm registry), minimatch@11.0.10 (npm registry), test-exclude@8.0.0 and react-email@6.11.6 imports (their published `dist`).

On the demo: nothing visible changes. :4400 behaves as before.

Cost: US$0. Context share: about 40% of this lane's window.

## Questions
* Question for the tech lead: #54 (low, deploy/cdk) stays open until aws-cdk-lib ships a release bundling minimatch ≥ 11.0.10. Recommendation: leave it open, without dismissing it, and take the Dependabot bump when it arrives. Dismissing it as "tolerable risk" is the other choice (synth-only, never deployed from here), but the brief asks for no dismissal without a reason in the PR, and keeping it open costs nothing.
