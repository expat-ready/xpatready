Title: runtime: STAGING-SEED part 1 — one Sample case on staging's smoke firm (deploy-smoke check 6b; R1.1, R1.4)

**STAGING-SEED part 1 (Lead 4, 12 Dec, at the founder's "fix staging for the load test and the walls check"): staging's smoke firm gets one Sample case from the staging deploy itself, so load-sec3's setup and checks 7 and 8 have a case to read.** First line: no migration, no route, no shared contract change. `tools/deploy-smoke.sh` gains check 6b (report only), so the Lead reads it first (`lead-read-paths.txt`: `/prototype/studio/tools/`). No `.github/` file, no access change, no new tool. Live AI off, US$0.

## What and why
load-sec3 (runs [48917824945](https://github.com/expat-ready/xpatready/actions/runs/48917824945), [48917925791](https://github.com/expat-ready/xpatready/actions/runs/48917925791)) stops with k6 exit 108: "the smoke user's case list answered 200 with 0 cases (the Sample firm needs at least one case)". Check 7 and check 8's case wall show "not shown live" for the same reason (#6466 Question 2). The row named demo.ts or the Sample seed. Neither works on AWS (Sample seed refused by `service-checks.ts`, `/api/demo/*` 404 off local). The tech lead chose option A1 on #6466 ([answer](https://github.com/expat-ready/xpatready/pull/6466#issuecomment-7642517576)): the app's own case door, from the smoke test.

* `tools/deploy-smoke.sh` check 6b (`case_seed`), staging only, **report only** (WARN, never FAIL, like checks 7 and 8; it never rolls staging back). It runs while check 6's session is live, before check 7:
  * `GET /api/runtime/cases` holds a case → `PASS seed: the smoke firm holds a case …, so none was opened` (nothing else is read or written);
  * an empty list → `GET /api/runtime/openable` (the Open a case dialog's list) → on the first combination ready for cases, `POST /api/runtime/cases` with what the dialog sends: client login Client A (simulated, `user-P`), principal "Sample Seedcase", idempotency key `staging-seed-1-<combination id>` (the app's own replay: the same key answers the earlier case, never a second one) → the list is read again: `PASS seed: one Sample case opened …, and the case list now holds N`;
  * no released combination → `WARN  seed: staging holds no released combination …` (Lead 4's A2 then becomes a follow-up row: the smallest Sample configuration, through the app's own release path); releases but none ready, an unreadable list, or the door's refusal → a WARN with the status, the refusal's code and its words;
  * production and no sign-in → `SKIP seed: needs check 6's signed-in session`; no id, token or value of the secret is printed.
* `tests/check_pf8cs_smoke_signin.ts`: 15 new checks against the fake of our doors (the fake now serves `openable` and the case open with the key's replay). Check 7's existing checks skip the seed's own list read.
* `deploy/RUNBOOK-deploy.md` §2: one paragraph on check 6b.

Explainer: the staging deploy's smoke test now opens one Sample case for its own smoke firm when that firm has none, through the same call a person's Open a case makes, and never twice.

## Done when; stop after 3 tries per part
* Local: `tsx --tsconfig api/tsconfig.json tests/check_pf8cs_smoke_signin.ts` 50/50 exit 0 (an empty list opens one case, PASS; a second run against the same fake opens nothing, idempotent; the key's replay makes no second case; no release, none ready, refused (with the app's words, from a problem's `detail` or a plain refusal's `message`), unreadable: WARN, no failure counted; a firm with a case: PASS, nothing read further; production and no sign-in: SKIP; no id printed). Also `check_sec1_walls_smoke.ts` 31/31 and `check_r15_passkey_smoke.ts` 35/35, exit 0.
* Live (after the merge, on the staging deploy it starts): the smoke step prints `PASS  seed: …` and `PASS case-read: one case …` (check 7 shows the case live), then load-sec3 passes its setup ("N case(s) on the Sample firm"). Run links go here. **Not met until then.** If it prints `WARN seed: staging holds no released combination`, the row goes on as A2 (follow-up row, Lead 4).

Mutation: the idempotency key dropped from the open's body -> tests/check_pf8cs_smoke_signin.ts fails (47/49, exit 1: "sends what Open a case sends" and "replay" red)
Mutation: "no released combination" printed as PASS -> tests/check_pf8cs_smoke_signin.ts fails (48/49, exit 1: "no release" red)
Mutation: checks 6b, 7 and 8 run without the signed6 gate (Copilot on #6516) -> tests/check_pf8cs_smoke_signin.ts fails (49/50, exit 1: "when GET /api/platform/me fails after the sign-in" red)

## Checks and results (this copy, live AI off, US$0)
* The three smoke suites above, exit 0; `bash -n tools/deploy-smoke.sh` ok.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413.
* `run-suites.sh --changed` picks about 46 suites because they mention `tools/deploy-smoke.sh` by name, not because code reaches them (as on #6466). Per `/next` §4 only the touched files' suites ran here; the PR's own check runs the rest.
* No walk at 1440 px: nothing a person sees changes (staging's deploy log only).

Docs read: none (no new library API; the step reuses check 6's curl and jq calls and the app's own routes).

On the demo: nothing (staging's deploy log only).

Cost: US$0 (a few HTTPS calls per staging smoke run; one Sample case on staging's Sample smoke firm, once).

Duplicate check: searched open PRs (REST: "SMOKE_STAFF_TOTP", "first-owner", "seed", "staging"; #6509 and #6117 are other rows), `git log origin/main` for "SMOKE_STAFF_TOTP|first-owner|seed" in deploy/ and .github/workflows/; RUNBOOK-deploy.md §2 (the hand path); none.

## Review round 1 (at deceeebabba14023b5eb65f356e804a223e57eb3; `screens/STAGING-SEED/review.md`)
Reviewer: Approve, 0 Important, 3 Nit. Each nit was fixed in the next commit:
1. A plain `fail()` refusal sends `message`, not `detail`, so the WARN showed no words. It now falls back to `message`, with a test: "no licensed representative".
2. The leak check now covers the replayed case's id too.
3. The fake's field refusal now has the app's shape (`fieldError`: `detail` and `errors[]`, no `code`).
No breaker: no money, schema, permission or screen change.

## Review round 2 (at 6f88285a69c8137083e81247a83c9cb7a7c55bf2, diff only)
Reviewer: Approve, 0 Important, 1 Nit. The round-1 nits are fixed and the evidence file is untouched in the net diff. Nit 4 (the test's "no licensed representative" example has a plain `fail()` shape; in the app it is a `fieldError`, so `detail`) is a follow-up, not a code change here. The script reads `detail` first and falls back to `message`, so it prints both shapes. Question 1 below is worded to match. This head adds records only (the round-2 notes, this body).

## Copilot's review (at cea835ae; 1 Medium), fixed
* **Medium, run checks 6b, 7 and 8 only on a session Home accepted:** verified. When the sign-in gave a token but `GET /api/platform/me` failed, check 6b could still open a staging case, and its flag hid the promised SKIP. Checks 7 and 8 (already on main) ran the same way. All three now run only when check 6 passed (`signed6=yes`); otherwise each prints its existing SKIP naming check 6. Test: `/me` answering 500 after the sign-in gives check 6 FAIL, three SKIPs, no case opened, none read. A mutation without the gate fails it (49/50).
* `gates` failed on cea835ae: eslint's no-useless-assignment on the fake's case-open body (`let b = {}`, then always assigned or returned). Fixed in the next commit (no initial value; test 50/50, eslint clean).
* This code change comes after the round-2 Approve and the Lead's read of cea835ae, so these changes need a diff-only round 3 from the reviewer and the Lead a fresh read; asked on this PR.

## Review round 3 (same reviewer, diff only, `Lead allows round 3:` on this PR, Lead 8; at 56d35975fc7b688e33ca5e72b97beadaf595a9ec)
Reviewer: Approve, 0 Important, 0 Nit. It read the Lead's range `cea835ae..d896eee4` (the signed6 gate and its test). Kept apart, it also read 56d35975, which is outside that range: the eslint fix changes no behaviour. Tests: `check_pf8cs_smoke_signin.ts` 50/50, `check_sec1_walls_smoke.ts` 31/31, `check_r15_passkey_smoke.ts` 35/35. Commits after 56d35975 add records only.

## Questions for the tech lead
1. **A staging risk the reviewer named (not a finding):** suppose staging's smoke firm has only the Owner that `first-owner.ts` made, with no licence record. Then even with a released combination the app refuses with 400 "Your firm has no licensed representative, so a case cannot open yet." (`engine/runtime/team.ts:43`, raised by `fieldError`, so it arrives as `detail`), and check 6b prints exactly that as a WARN. My recommendation: if it shows, the A2 follow-up row also names the Sample licence for the smoke Owner, given through the app's own staff settings path.
2. Part 2 (the wall user job) follows as its own PR, a pipeline file: the founder merges it, plus one `cdk deploy` of `deploy-access.ts` (both named in its body), as your answer on #6466.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiShaMoyCiC9uFNtPWk
