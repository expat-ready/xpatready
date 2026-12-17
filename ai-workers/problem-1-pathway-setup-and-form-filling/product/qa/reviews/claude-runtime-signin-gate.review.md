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
