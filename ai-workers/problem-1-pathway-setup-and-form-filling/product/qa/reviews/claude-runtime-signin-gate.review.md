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

---

# Fresh reviewer (round 3): whole head, REVIEW.md §6

**0 Important, 2 Nit, 0 Pre-existing.** Head 0cd001a5bf98522c35608c73bcc1837c68cee7dd. This is a risky PR because it touches sign-in (REVIEW.md §5). I had no earlier round on this PR.

**What I read:**
* the whole change, `git diff origin/main...0cd001a5bf` (11 files);
* the row STRAY-SIGNIN-GATE in BACKLOG.md (R1.80), and QA-1340 and QA-1341 in `qa/BUGS.md`;
* the PR body, rounds 1 and 2 above, and `screens/STRAY-SIGNIN-GATE/break-report.md`;
* to compare against: `runtime/session-restored.tsx` (`useFirmFrame`), `modules/platform/session.ts` (`useStaffToken`) and `lib/sync/drafts.tsx` (`onForget`, `signOutHere`).

0cd001a5bf adds only records to d3b4e60ae4: the PR body and the break report. Since 0cd001a5bf, main has not touched `App.tsx`, `lib/api.ts`, `platform/frame.tsx`, `platform/session.ts`, `runtime/` or `drafts.tsx`, and `git merge-tree` with origin/main is clean.

**What I ran:**
* The row's test on my own isolated copy, `fresh_gate` on :4437 (runtime range, PLATFORM_IDENTITY=local, AI_LIVE=off): **91/91, exit 0**.
* My own probe on a second copy, `fresh_probe` on :4438, "staging" routed as in the PR's test. Results under the journey section below.
* I stopped both copies (no answer on either port afterwards), never used :4400, and spent US$0.
* I also read the builder's `run-suites.sh --only` log at d3b4e60ae4: 8 suites, all PASS, exit 0.

## Earlier answers, checked on this head
* **Break M1 and M2, and m2: hold.**
  * `useFirmFrame`'s rule is in `sign-in-gate.tsx:39-47`, the same as `session-restored.tsx:28-36` line for line: `seen` from the first fresh token, `left` set by `onForget`, and `pickerMade` excluded.
  * The gate's hook and the area's hook both subscribe to `onForget`, which `signOutHere()` fires synchronously before the server sign-out. So both turn off in one batched render, and the gate draws `PlatformFrame` (`PageLoading`, then the card) where it used to draw `SimulatedCaseArea`.
  * A session that ends by itself (token gone, no forget) keeps `seen`. That keeps the area, and its keepsPage contract (QA-1302) holds.
  * The gate omits `useFirmFrame`'s `simulatedAt` part on purpose. Off local the area is only reached with `seen`, and on a local copy the gate passes everything through.
  * G6 and G7 pass on my run. The PR body's mutation (`return !!token`) recorded both failing.
* **Review I1, N3 and break m1: hold.**
  * `api.ts:121`: a copy counts as local only when the answer is not 404, under 500, not 204, and has a JSON content-type. A failed request counts as `[false, false]`.
  * `demoStatusLocal` is written only there, together with `demoOnAnswer`, so `useLocalCopy` can never be stuck `undefined` while `useDemoOn` has answered.
  * G1's 503, 502, 500, 403 HTML, 429, 200 HTML and 204 lines pass. G5, the local copy's guard 4xx with problem+json, still counts as local.
* **Review I2 and N2: hold.** G4 runs in G3's tab, and all 15 routes are listed (30 addresses).
* **Review N1** (the "My account › Content" place line): still open, and it is a Nit; see round 1. I do not raise it again.
* **Break m3** (the picker off local): it belongs to STRAY-PICKER-SESSION (QA-1342). The PR's claim covers only the gated addresses, so I accept the reason.

## Done when (this head)
* **Signed out on staging, each QA-1340 and QA-1341 address lands on the sign-in card with its line:** G1 PASS (8 case addresses and 30 Content addresses).
* **The address opens after sign-in:** G2 and G3 PASS. My keyboard sign-in at `/cases` also landed on `/cases`.
* **The Owner opens Content in the firm frame:** G3 and G4 PASS (30/30).
* **The Local copy is unchanged:** G5 PASS. My probe also showed the picker and no card at `/cases` on a local copy.
* **A Playwright test proves each:** `check_stray_signin_gate_browser.ts` 91/91, my run included. Each G line fails on main or on the earlier rule (mutation recorded in the PR body).
* **`run-suites.sh --only` exits 0:** exit 0 at d3b4e60ae4. The head adds records only.
* **Stop after 3 tries:** 2 failed runs, each named and fixed.

## Findings
**N4. Nit: G7 checks less than its name says (bug class: weak assertion).**
* Where: `tests/check_stray_signin_gate_browser.ts:192-194`.
* What is wrong:
  * The test passes if no `[data-sign-in-goal]` shows and nothing simulated is drawn.
  * It also computes `ended` (the case area's own "signed in elsewhere / sign in again" words) but never asserts it.
  * So a gate that swapped the case area for `PlatformFrame`'s "Signed in elsewhere" body would still pass. That body has no goal line, and it is break M2's second trigger.
* It does not block: the recorded mutation turns G7 red today.
* Fix: also assert `r.ended`, plus one marker of the kept case area, for example `[data-staff-name]` inside the case area's frame.

**N5. Nit: the firm sign-in rule now lives in two copies (bug class: duplicated rule).**
* Where: `components/sign-in-gate.tsx:39-47` repeats `runtime/session-restored.tsx:24-36`.
* What is wrong: the gate's whole point (break M1 and M2) is that the gate and the area never disagree. A later change to one copy, such as a new kind of session that is not a firm sign-in, would bring M1 or M2 back without warning.
* Fix: move the shared part, `seen`, `left`, `onForget` and `pickerMade`, into one exported hook in `session-restored.tsx`. `useFirmFrame` wraps it with `simulatedAt`, and the gate calls it directly.

## Journey score (reviewer role; the one score for this check): 9/10, pass
**Journeys walked:**
1. Signed out at `/cases`, keyboard only, sign in with password and authenticator set-up, back at `/cases`.
2. The same Owner opens `/cases` in a new tab, so the session is restored from the refresh cookie.
3. The Owner types `/review/proposals`, takes "Go to your home", then Back.
4. The Owner goes `/cases`, then types `/content`, then Back.
5. A local copy, signed out, at `/cases`.

**Break-it** came from the test's G1 status variants, G6 (Sign out with a slow server) and G7 (signed in elsewhere).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journey 1: Email is the 3rd Tab stop, Enter submits; the case list opens at `/cases` with no card |
| Next step obvious | 1 | "Sign in to open Cases" under the heading; "Go to your home" on the Content body |
| Plain words | ½ | "My account › Content" place line (round 1 N1, still open) |
| Feedback and state | 1 | journey 2: the new tab restores with no card or picker in between (sampled every 100 ms for 4 s) |
| Correct data | 1 | `xr-actor` stays empty in every staging journey; the firm's session shows the Owner's name |
| Error recovery | 1 | G1's 5xx, non-JSON and 204 answers give the card; G6 and G7 pass |
| Accessibility and sizes | 1 | axe WCAG 2.2 A/AA: 0 violations on the card at 390, 1024 and 1440 px and on the Content body at 390 and 1024 px; no sideways scroll |
| Speed | 1 | 0.8 s from the authenticator code to the case list |
| Visual quality | 1 | the firm frame and a centred card at every width (my screenshots, in the session scratchpad, not durable) |
| Trust and sources | 1 | no AI on these states; no simulated words off local |

**Not tested:** a real screen reader, a visible-browser walk by an intended user (D17 and D20 stay with the founder), and a real staging server. "Staging" is the routed 404; the server-side refusal is `check_ij3_no_actor_header.ts`'s job.

## Questions for the tech lead (left-out work, P-582)
1. Earlier questions 1-3 stand: Content for our own staff off local (IJ-4's web half), the decision row "P-484 (3) narrowed to the local copy", and STRAY-PICKER-SESSION next (break m3).
2. A `GET /api/demo/status` that never answers leaves `/cases` and Content showing "Loading the page" with no limit. `useLocalCopy` has no timeout. This fails closed, so it is safe, but it is a dead end for the viewer. Should a later row add a timeout that falls back to the card?

Fresh reviewer: Approve 0cd001a5bf98522c35608c73bcc1837c68cee7dd
Verdict: Approve 0cd001a5bf98522c35608c73bcc1837c68cee7dd (no Important finding)

---

# Re-review after Lead 7 (diff only, P-277): 422fe532bfd6c78c83fc455fe9f97e7f61d6f5a4

**0 Important, 0 Nit, 0 Pre-existing.** I read only `git diff 0cd001a5bf..422fe532bf`. 882132d255 changes `tests/check_stray_signin_gate_browser.ts` and commits the fresh reviewer's round 3 section above, which is records only. 422fe532bf changes only the PR body.

**Lead 7's ask: the four `.catch(() => undefined)` after waits now fail loudly.**
* Old line 65, `look()` (now 70): the wait returns `drawn`. G1 (both loops), G4 and G5 `/cases` assert `r.drawn`. G2 and G3 call `look()` without using `drawn`, but `typePassword` runs next and its `getByLabel("Email").fill` throws when the card is missing. The outer `catch` counts that as a FAIL ("the check stopped"), so a missing card still fails loudly.
* Old line 132, G2's staff name (now 142): `drawn`, asserted in G2.
* Old line 148, G3's `[data-gate-content]` (now 158): `drawn`, asserted in G3.
* Old line 169, G7's `Cases` click (now 190): `click({ timeout: 15_000 })` throws, and the outer `catch` turns that into a FAIL.
* The diff also fixes two waits Lead 7 did not list: G6's `[data-sign-in-goal]` (`cardBack`, asserted) and G5's "Content home" (`homeDrawn`, asserted).
* No `.catch(() => undefined)` follows any wait now. The one left (line 175) is on `route.continue()` in G6's slow sign-out stand-in, which is not a wait. The `.then(() => true, () => false)` waits at lines 136, 156 and 174 (`setUp`, `code`, `shown`) were already asserted before this diff.

**No assertion got weaker.** Every changed `ok(...)` only gains a conjunct (`r.drawn`, `after.cardBack` or `homeDrawn`). G7's condition is unchanged, and its click can no longer fail without being counted. Round 3's N4 (G7 does not assert `ended`) stays a Nit for STRAY-PICKER-SESSION, as the PR body says. I do not raise it again.

**PR body (422fe532bf): accurate.** The round 3 line matches the fresh reviewer's verdict, its counts and its Nits N4 and N5. The Lead 7 line matches the diff (`drawn` in G1, G4 and G5; G2, G3, G6 and G5's Content home assert their own wait; G7's click throws). `ROUND4` is the placeholder for this verdict.

**Evidence:** the builder's `run-suites.sh --only "check_stray_signin_gate_browser.ts"` at 882132d255 shows PASS, 91/91 passed, 123 s (`/tmp/claude-0/s/908279432349/scratchpad/suites4.log`). I started no copy, never used :4400, and spent US$0.

**Journey score:** unchanged at 9/10 (round 3). This diff changes only the test and records, not the app.

Verdict: Approve 422fe532bfd6c78c83fc455fe9f97e7f61d6f5a4 (no Important finding)
