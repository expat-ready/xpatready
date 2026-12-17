# Review: PR #7491 claude/runtime-signin-gate (R1.80 STRAY-SIGNIN-GATE; QA-1340, QA-1341), round 1

**2 Important, 2 Nit, 0 Pre-existing.** Commit ea0ce8c3bf18cfb2566933ecc9068c9930a4016d. This PR touches sign-in, so the risky-PR rule applies (REVIEW.md §5): each Important must be fixed, or resolved with a one-line reason, before Approve.

Scope read: `git diff origin/main...ea0ce8c3bf` (9 files), BACKLOG row STRAY-SIGNIN-GATE, QA-1340 and QA-1341 in `qa/BUGS.md`, the stray-address report §4 areas 1 and 3, `api/src/platform/maintenance/guard.ts`, and `api/src/platform/identity/service.ts` (one session per person).
App run: my own isolated copy `review_gate` on :4436 (the runtime range), PLATFORM_IDENTITY=local, AI_LIVE=off, US$0. I started it, then stopped it. I used headless Chromium through `acceptance/lib/launch-options.cjs`, and the probe script is in the scratchpad. The browser saw "staging" because I routed `/api/demo/status` to answer 404, as the PR's test does.
I also read the builder's run of the new test on this commit (port 4583): **41/45 passed**, G4 FAILED (see I2).

## Design choices: my view
* **Sign-in shown in place, not a redirect to `/sign-in`:** accepted. `/sign-in` is the picker of simulated people, so the row's "lands on the sign-in page" can only mean the firm's sign-in. `/clients` already shows the firm's card at the same address. The address stays put, so "returns there after sign-in" holds by construction (checked: G2, G3, and my P2 at `/cases`).
* **Content body for a firm member ("Content is not one of your firm's pages" / "Go to your home"):** accepted. It matches QA-1341's expected result ("the firm's not-allowed state"). axe found 0 violations at 1024 and 390 px, with no sideways scroll. Back from `/home` returns to the same body.
* **Gate keyed on `GET /api/demo/status`:** the right signal, but the way it reads the answer fails open. See I1.

## Findings

**I1. Important: the gate opens on any server error (bug class: fail-open check). Root cause, on the gate itself.**
* Where: `web/src/lib/api.ts:120` decides "local" as `r.status !== 404`. `useLocalCopy` (`api.ts:127-129`) reuses that answer, and `web/src/components/sign-in-gate.tsx:26` does `if (local) return children`.
* What goes wrong: off a local copy, any answer other than 404 counts as a local copy, including 500, 502 and 503. That covers:
  * the maintenance guard's 503 on every `/api` path, including its UNKNOWN warm-up "until this process has read it once" right after a deploy (`guard.ts:1-5`);
  * a proxy's 502 or 504.
* Effect: the gate opens and draws the old demo frame as a simulated person. The answer is cached for the whole page load (`demoOnAnswer`), so the frame stays even after the server recovers.
* Evidence: my probe, signed out, with the status routed to 503, 502 and 500. `/cases` and `/content` each showed the person picker, "Acting as Configuration author … Simulated", and on Content "Prototype · demo workspace" and the Demo menu, with no sign-in card. That is exactly QA-1340 and QA-1341 again. A refused request (network failure) correctly showed the card.
* It contradicts the PR body line 11 ("a failed request counts as off local, the safe side") and the app's own rule at `App.tsx:112` ("only a demo status that answers OK is a local copy (a failing API is not)").
* Fix:
  * `useLocalCopy` keeps its own answer: local only on `r.ok`. Store the status beside `demoOnAnswer`, or a second variable. Leave `useDemoOn` as it is.
  * Add a G1 case to the test with the status routed to 503 that expects the card.

**I2. Important: G4 cannot pass on this commit, so "the Owner opens Content in the firm frame" is not proved for the Content addresses (bug class: test fixture revoked by an earlier step).**
* Where: `tests/check_stray_signin_gate_browser.ts`, the G4 block (`addInitScript` with `signIn.token` from line 88).
* Why it fails: that token is ended by G2's and G3's password sign-ins for the same Owner. The server keeps one session per person: `api/src/platform/identity/service.ts:226` writes revocation reason `another-device`. So every G4 load shows "Signed in elsewhere".
* Evidence:
  * the builder's run on ea0ce8c3bf: `FAIL G4 … /content`, `/content/` and `/review` with `staffName:""`, `gateContent:0`, then the run stopped at 41/45;
  * my probe P0 with a stale token at `/content`: "Signed in elsewhere. You signed in on another device."
* Only G3 proves one address (`/content`).
* Fix: run G4 in G3's signed-in tab, or take a fresh `/api/platform/session/local` token after G3. Commit, rerun, and fill RESULT_GATE from that run.
* Note: the shared working tree already holds an uncommitted G4 change of the first kind. It is not part of the reviewed commit.

**N1. Nit: wrong place line on the gate (bug class: wrong crumb).**
* Where: `sign-in-gate.tsx:29` passes `crumbs={[{ label: goal }]}` with no `area`, so `Place` (`modules/platform/frame.tsx:137`) prefixes `placeCrumb("/content")`.
* What shows: "My account › Content", with "My account" as a link, both signed out and for the Owner (my screenshot at 390 px). QA-1164 already ruled "never My account" for a trail like this.
* Fix: a trail of "Content" alone, as the not-found trail does, or a named area. `/cases` correctly reads "Clients and cases › Cases".

**N2. Nit: the test lists 14 of QA-1341's 15 routes (bug class: incomplete case list).**
* Where: `tests/check_stray_signin_gate_browser.ts:55` leaves out `/review/proposals` and `/review/proposals/`. QA-1341 counts 30 addresses; the PR body (lines 24 and 27) says 28.
* The code gates them: `CONTENT_ADDRESS` matches `/review/`, and my probe saw `/review/proposals` gated at 1024 and 390 px.
* Fix: add the route so "each address in QA-1341" is literal.

## Done when, line by line (this commit)
* QA-1340 and QA-1341 addresses, signed out, land on sign-in with their line: proved by G1 (all PASS in the builder's run), except the two addresses in N2.
* Returns after sign-in: G2 (case address) and G3 (`/content`) PASS. My P2 also signed in keyboard-only at `/cases`: Tab reaches Email, Enter submits, and the list opened in 2.3 s; it stayed after a reload.
* The Owner opens Content in the firm frame: G3 PASS (one address); G4 FAIL (I2).
* Local copy unchanged: G5. My P5 matches: the picker at `/cases` and the Content area at `/content`, with no card.
* `run-suites.sh --only` exits 0, the mutation run, and the stop-after-3-tries count: not yet evidenced. The PR body still holds RESULT_SUITES, MUTATION, CHECKS and TRIES placeholders.

## Journey score (reviewer role; the one score for this check): 9/10, pass
Journeys walked:
1. Signed-out visitor at `/cases`, signs in with password and authenticator, lands on the case list.
2. The same at a Content address (P4 at 390 px).
3. Signed-in Owner types `/review/proposals`, takes "Go to your home", then Back.
4. Local copy, signed out.
5. Break-it: the status routed to 503, 502 and 500, a refused request, and a stale session.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | P2: `/cases` card, sign-in, case list at the same address |
| Next step obvious | 1 | the card's line "Sign in to open Cases"; "Go to your home" |
| Plain words | ½ | "My account › Content" place line (N1) |
| Feedback and state | 1 | "Checking who is signed in…"; "Signed in elsewhere" names the cause |
| Correct data | 1 | nothing stored as `xr-actor` signed out; the session is the firm's (name shown) |
| Error recovery | ½ | a 5xx on the status opens the simulated frame (I1) |
| Accessibility and sizes | 1 | axe WCAG 2.2 A/AA: 0 on the card (1440) and the body (1024, 390); no sideways scroll; keyboard sign-in |
| Speed | 1 | 2.3 s from Finish set-up to the list, while another suite ran on the same machine |
| Visual quality | 1 | screenshots at 1440 and 390: the firm frame, a centred card, the line under the heading |
| Trust and sources | 1 | the Sample data ribbon on every state; no AI on these pages |

Not tested: a real screen reader, a visible-browser walk, and a real staging server. "Staging" here was the routed 404; the server-side refusal off local is `check_ij3_no_actor_header.ts`'s. D17 and D20 stay with the founder.

## Questions for the tech lead (left-out work, P-582)
1. Our own content staff off a local copy now get the firm's sign-in at `/content`. The PR names this: the web half of IJ-4 is not built, and Content did not work for them before either. Does it need an X-row?
2. The decision row "P-484 (3) narrowed to the local copy" is the tech lead's to record.
3. STRAY-PICKER-SESSION (QA-1342) follows in the same files, as the brief says.

Note for the builder: the shared working tree has an uncommitted mutant, `if (local || true)` at `sign-in-gate.tsx:26`. Revert it before you commit.

Reviewer: Changes ea0ce8c3bf18cfb2566933ecc9068c9930a4016d

---

# Round 2 (diff only, P-277): `git diff ea0ce8c3bf..be8f115d80`

**0 Important, 1 Nit, 0 Pre-existing.** Head be8f115d80a070f18b5e610308a28ff276ae7d95. Commits read: 8f4ee6a5f8, d7e1bf0fe9 (`web/src/lib/api.ts`, `web/src/components/sign-in-gate.tsx` comment, `tests/check_stray_signin_gate_browser.ts`), be8f115d80 (the PR body and the round-1 record only). Nothing outside this diff is raised. I did not start an app copy in this round; I read the code and the builder's run log (`run-suites.sh --only`, 7 suites, **exit 0** at d7e1bf0fe9; `check_stray_signin_gate_browser.ts` 81/81).

## Round-1 findings
* **I1 (fail-open check): fixed, on the root cause for the server's own answers.** `api.ts:121` now keeps a second reading of the same answer, `demoStatusLocal = status !== 404 && status < 500`, and a failed request counts as off local. `useLocalCopy` (`api.ts:130-132`) reads it. `useDemoOn` (the Demo menus) is unchanged.
  * **The builder's rule (not "OK only"): accepted.** The builder's reason holds. On a local copy, `/api/demo/status` passes the person guards, so a stored case officer gets a 4xx there. "OK only" would close the gate on a real local copy, and the run on 8f4ee6a5f8 showed exactly that (G5 and `check_ir1_recording_browser.ts` failed).
  * **Off a local copy, the API's only possible answer is 404.** `demoOff` (`api/src/demo-off.ts:21-26`) is mounted at `main.ts:249`, before every parser, guard and controller. Only `securityHeaders` runs before it, and it sets headers but never answers. The maintenance guard's 503 and a proxy's 5xx now close the gate, and the warm-up window from round 1 is covered.
  * Proved by G1's new 503, 502 and 500 lines at `/cases` and `/content` (the card, its line, no picker, nothing stored), which fail on ea0ce8c3bf (my round-1 probe). G5 holds the local side.
  * One edge case is left; see N3.
* **I2 (test fixture revoked by an earlier step): fixed.** G4 now runs in G3's signed-in tab (`check_stray_signin_gate_browser.ts`, end of the G3 block), so no session ended by G2's or G3's sign-in is reused. It reports 30/30 inside the 81/81. `textOf` stops `innerText` from waiting out its timeout on an element that is absent. It is only a speed change; every assertion is unchanged.
* **N1 (wrong crumb): not taken; the reason is accepted.** It is a Nit, so it does not block. The QA-1164 follow-up stays with the screens lane, as the PR body says.
* **N2 (incomplete case list): fixed.** `/review/proposals` is in `CONTENT_ROUTES`, which now has 15 routes and 30 addresses, and the PR body matches.

## New in this diff
**N3. Nit: an edge 4xx counts as a local copy (bug class: fail-open check, residual).**
* Where: `web/src/lib/api.ts:121`. Any status under 500 other than 404 counts as local, whoever sent it.
* Off a local copy, a 4xx on that path can come only from in front of the API. The one real source is the CloudFront WAF in `block` mode: AWS's managed IP-reputation, core and known-bad-inputs groups cover every path except `/api/hooks/*` (`deploy/cdk/lib/waf.ts:20, 110-116`), and a WAF block is CloudFront's default 403.
* Effect: a viewer whose address the WAF blocks would see the old demo frame (the picker) instead of the sign-in card.
* Why this is a Nit and not Important:
  * For that viewer every `/api` call is already 403, including sign-in, so no work and no data are reachable either way.
  * The server still refuses `x-actor` off a local copy (`check_ij3_no_actor_header.ts`).
  * The case existed unchanged on ea0ce8c3bf, so this diff does not add it.
* Fix, if wanted: count a 4xx as local only when it is the API's own refusal, for example `content-type` `application/problem+json`, which the guards send and a WAF page does not. Add a G1 line with the status routed to 403 and an HTML body.

## Done when (this head)
* G1, G2, G3, G4 and G5 PASS: 81/81, exit 0 at d7e1bf0fe9, in `run-suites.sh --only` with 7 suites, all PASS.
* Mutation: `if (local || true)` turns G1 red, as the PR body records. The I1 lines are their own failing test on ea0ce8c3bf.
* Stop after 3 tries: 2 failed runs, each named and fixed.
* be8f115d80 adds only records to d7e1bf0fe9, so that run stands for this head.

## Journey score (reviewer role): 9/10, unchanged from round 1
* Error recovery rises to 1: a 5xx on the status now shows the card.
* Plain words stays at ½: N1 is not taken.
* Every other row in the round-1 table is unchanged. I walked no new journey in this round, because the diff changes only the status reading and the test.

## Questions for the tech lead (left-out work, P-582)
The three from round 1 stand. One more: N3, if the tech lead wants the edge-4xx case closed. It would go in an X-row with STRAY-PICKER-SESSION, which changes the same `api.ts` lines.

Reviewer: Approve be8f115d80a070f18b5e610308a28ff276ae7d95
