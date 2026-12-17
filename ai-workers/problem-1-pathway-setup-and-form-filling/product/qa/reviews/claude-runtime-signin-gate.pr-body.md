Title: runtime: R1.80 STRAY-SIGNIN-GATE — off a local copy, Cases and Content ask for the firm sign-in first (QA-1340, QA-1341)

App code changed (the web shell only); no migration, no schema, no money change, no API change. Live AI off, US$0.

## For the founder (three lines)
1. Off a local copy (staging, production), a signed-out visitor who types `/cases` or any Content address now sees the firm's sign-in, with the line "Sign in to open Cases" (or "Content"). Once signed in, the same address opens. Before, the page opened as a simulated person, with the firm's data and no sign-in.
2. A signed-in firm member (the Owner) at a Content address stays in the firm's own frame. The page says Content is not one of their firm's pages and offers "Go to your home". Before, they got our own staff's tool as the simulated Configuration author.
3. The local copy is unchanged: simulated people, the picker and the demo frame work there as before.

## Explainer
What changed: a gate (`web/src/components/sign-in-gate.tsx`, `SignInGate`) stands in front of the case area (`/cases/*`) and every Content address (`CONTENT_ADDRESS`) in `App.tsx`. It reads the one off-local signal the web has, `GET /api/demo/status` (404 off a local copy, before any guard), through the new `useLocalCopy()` in `lib/api.ts` (the same request `useDemoOn` makes, read for a gate, with its wait told apart, so nothing is drawn until it is known). A 404, any 5xx (a server warming up or in maintenance, a proxy's 502), an answer that is not our API's JSON (a firewall's 403 page, a rate limiter's 429, an HTML page, a 204) and a failed request are off local; our API's own JSON answer is a local copy (200, or a local copy's own guard refusing a stored case person with a 4xx: review I1, N3, break m1, G5).
* On a local copy: the area exactly as before.
* Off local, at `/cases/*` once signed in to the firm: the case area, which draws the firm's frame for a session (`useFirmFrame`, QA-1302). The gate follows the area's own rule (break M1, M2, m2): from the first firm sign-in seen until an explicit Sign out, so a session that ends by itself keeps the open case page (its sections say so and sign in again in place), Sign out turns the gate and the area's firm frame off in the same render (the simulated area is never drawn and no simulated person stored), and a session the person picker made is not a firm sign-in.
* Off local, otherwise: the firm's frame (`PlatformFrame`). Signed out, it shows its sign-in card, with the new line "Sign in to open Cases" / "Sign in to open Content" (`SignInCard`'s new `goal`, passed by `PlatformFrame`'s new `signInGoal`). The address is not changed, so once signed in the page opens where the visitor was going (a session restored from the refresh cookie shows "Checking who is signed in…" first, as every firm page). For Content, the signed-in body is "Content is not one of your firm's pages" with "Go to your home".
Why: QA-1340 and QA-1341 (Major, film path). `KnownPerson` let a browser with no stored person through as the simulated default (P-484 (3): "the sign-in page is a page, not a gate"), and the case area and Content drew the old demo frame for it. The row's recommendation stands (the founder gave no other answer at his next typed turn): outside a local copy, these areas need a firm sign-in; P-484 (3) holds on a local copy only. The decision row is the tech lead's to record.
What could break: off-local tests that opened Content signed out. Two did (they checked the Demo menu is gone off local): `check_demo_menu_browser.ts` and `check_ir1_recording_browser.ts` now accept the sign-in card as "the page has drawn"; what they assert (no Demo menu, no pill, no picker) is unchanged. On a local copy every page waits for the demo-status answer before the case area or Content draws (one small request, already made by every page for the Demo menu).

## What and why
* `prototype/studio/web/src/components/sign-in-gate.tsx` (new): `SignInGate` and the Content body for a firm member. `PlatformFrame` loads on first use (ADOPT-04: never in a public page's first load).
* `prototype/studio/web/src/App.tsx`: `/cases/*` and the Content route wrapped in `SignInGate`; `KnownPerson`'s comment says it is the local copy's now.
* `prototype/studio/web/src/lib/api.ts`: `useLocalCopy()` (true, false, or undefined while asked).
* `prototype/studio/web/src/modules/platform/frame.tsx`: `SignInCard` `goal` (the "Sign in to open …" line, `data-sign-in-goal`) and `PlatformFrame` `signInGoal`.
* `prototype/studio/tests/check_stray_signin_gate_browser.ts` (new; the row's test), one isolated copy at 1440 px; "run as staging" is the browser seeing `/api/demo/status` answer 404:
  * G1: staging, signed out: each of QA-1340's 8 case addresses and QA-1341's 30 Content addresses (15 routes, each with a trailing slash) shows the firm's sign-in card at the same address with its line; no picker, no "Acting as", no "Simulated", nothing stored as `xr-actor`. The same at `/cases` and `/content` when the status answers 503, 502 or 500 (review I1), a 403 HTML page, a 429, a 200 HTML page or a 204 (break m1, review N3);
  * G2: staging: the Owner signs in on that card at `/cases/<id>/eligibility` (email, password, authenticator set-up): the same address opens in the firm's frame;
  * G3: staging: the Owner signs in on the card at `/content` (the code step): `/content` stays, in the firm's frame, with the Content body;
  * G4: staging, the Owner signed in (G3's tab; each load restores the session through the refresh cookie): all 30 Content addresses open in the firm's frame;
  * G6 (break M1): staging, Sign out on a case page with the server's sign-out slowed to 2 s: never the simulated case area or "(simulated)", nothing stored; the card follows at the same address;
  * G7 (break M2): staging, G3's sign-in as the same Owner ends G2's session; moving on inside G2's case area keeps the case area, never the card in its place;
  * G5: local: `/cases` signed out is the simulated case area (the picker) and then, with the case officer it stored, `/content` is the Content area as before, no card.
* `prototype/studio/tests/check_demo_menu_browser.ts`, `check_ir1_recording_browser.ts`: the off-local Content walk waits for "Content home" or the sign-in card.

Not in this PR: STRAY-PICKER-SESSION (QA-1342), the next row in the same files. Our own content staff off local (a system session at `/content`) see the firm's sign-in too: the web does not yet send their session on Studio calls (IJ-4's web half), so Content did not work for them off local before this change either.

## Done when
* On a copy run as staging, each address in QA-1340 and QA-1341 signed out lands on the sign-in with its line and returns there after sign-in: G1, G2, G3 PASS.
* The Owner opens Content in the firm frame: G3, G4 PASS.
* The Local copy is unchanged: G5 PASS.
* A Playwright test proves each: `check_stray_signin_gate_browser.ts` **91/91, exit 0** at d3b4e60ae4 (in run-suites, below).
* `run-suites.sh --only` for the touched areas exits 0: `run-suites.sh --only "check_stray_signin_gate_browser.ts check_demo_menu_browser.ts check_ir1_recording_browser.ts check_ir12_front_door_browser.ts check_adopt04_chunks.ts check_pf1_module_routes.ts check_bk4a.ts check_qa1302_firm_frame_browser.ts"` **exit 0, 8 PASS** at d3b4e60ae4 (91/91, 9/9, 34/34, 55/55, 12, 28/28, 22/22, 32/0).
* Stop after 3 tries: 2 failed runs of the row's test, each fixed: G4 used a session that G2's and G3's password sign-ins had ended (review I2: G4 now in G3's tab); G5 failed after the first I1 fix ("OK only") because a local copy's guard answers 4xx to a stored case officer. One more run was cut by this session's own shell timeout (30/30 passing), not counted. G6 and G7 were added for the breaker's M1 and M2 and passed at their first run.

## Mutation
* `SignInGate` made to pass everything through (`if (local || true) return children;`, main's behaviour) on the round-1 tree: **G1 FAIL** at once (8 FAIL before it was stopped; e.g. `/cases/<id>/eligibility` with `picker 0, card 0, stored "user-O"`: QA-1340's stored case officer). Restored.
* The gate's sign-in rule put back to round 2's (`return !!token;`): **G6 FAIL** (`sawSimulated: true, stored: "user-O"`: break M1) and **G7 FAIL** (`goal: "Sign in to open Cases"` in place of the case area: break M2), 81/83, exit 1. Restored: 83/83.
* Review I1's 5xx and break m1's non-JSON answers are their own fail tests: on ea0ce8c3bf a 503 opened the picker (the reviewer's probe), on be8f115d80 a 403 HTML page or a 429 did (the breaker's probe); G1's lines for them pass now.

## Checks
* `run-suites.sh --only` (above): exit 0, 8 PASS at d3b4e60ae4 (also 7 PASS at d7e1bf0fe9). On 8f4ee6a5f8 (the first I1 fix) it was exit 1: G5 and `check_ir1_recording_browser.ts` (its local walk as the stored case officer met the card); both fixed in d7e1bf0fe9.
* `typecheck.mjs`: PASS, no new type errors (15 known). `graph.mjs --check` exit 0. `count-any.mjs --against origin/main` 413, the same as the base. eslint on the changed files: 0 problems.
* `run-suites.sh --changed` was not used: App.tsx and lib/api.ts are shared, so it selects ALL; the touched areas' suites ran by `--only`, the PR's check runs the rest.
* Walk at 1440 px (the test's screenshots, `product/screens/STRAY-SIGNIN-GATE/screenshots/`, git-ignored): signed-out `/cases` shows "Sign in to your firm · Sign in to open Cases" in the firm's header; after the Owner signs in at `/content`, the firm's frame with the person's name, menu, "Content is not one of your firm's pages" and "Go to your home".

Touches (touch-overlap.py could not run here: it reads open PRs through GraphQL, which this cloud session cannot use; the same check was done through REST over all 47 open PRs): `web/src/App.tsx`, `web/src/lib/api.ts`, `web/src/modules/platform/frame.tsx`, `web/src/components/sign-in-gate.tsx`, three tests. One overlap: the draft #7355 (screens, QA-1303) changes two other lines of `App.tsx` (the menu label and the not-found Back link); no line in common, so no conflict expected.

Duplicate check: searched BACKLOG.md (only STRAY-SIGNIN-GATE names QA-1340 and QA-1341), the open PRs and origin's claude/ branches (none names STRAY-SIGNIN-GATE, QA-1340 or QA-1341), main's code (no "Sign in to open") and qa/BUGS.md (both Open, no fix PR); none. Read origin/main 7f7b7946ff at 06:05 IST 17 Dec; branched from 9787a65dd2.

Docs read: none (no new library API; `useSyncExternalStore`, `Navigate`, Playwright `locator.or` are already used in this app and its tests).

Card unchanged: web-shell and web-components cards' entry points, invariants and tests are unchanged (the gate is inside `App.tsx`'s routes; its test is listed in `MODULE.rows/STRAY-SIGNIN-GATE.md`).

Cost: US$0.

## Review findings, each answered once
* Reviewer round 1 on ea0ce8c3bf18cfb2566933ecc9068c9930a4016d: **Changes**, 2 Important, 2 Nit (`qa/reviews/claude-runtime-signin-gate.review.md`).
  * I1 (the gate took any non-404 status as a local copy, so a 503/502/500 opened the demo frame off local): fixed in 8f4ee6a5f8 and d7e1bf0fe9. The reviewer's suggestion (OK only) broke the local copy (a stored case officer gets a 4xx from the status route): the rule is now 404, 5xx or no answer = off local. Fail tests: G1's 503/502/500 lines; G5 holds the local side.
  * I2 (G4 used a session G2's and G3's sign-ins had ended): fixed in 8f4ee6a5f8: G4 runs in G3's signed-in tab, all 30 addresses pass.
  * N1 (the place line reads "My account › Content"): not taken. The frame names "My account" first for any address outside its menu (`placeCrumb`); changing that is `Place` for every firm page, outside this row. Left for the screens lane with QA-1164.
  * N2 (`/review/proposals` missing from the test): fixed in 8f4ee6a5f8.
* Round 2 on be8f115d80a070f18b5e610308a28ff276ae7d95: **Changes** (the worse of the two). The reviewer, on the diff since ea0ce8c3bf: Approve, 0 Important, N3 (a non-404 4xx such as a firewall's 403 reads as a local copy). The breaker (`screens/STRAY-SIGNIN-GATE/break-report.md`): 2 Major, 3 Minor.
  * M1 (Sign out on a case page off local drew the simulated case area while the sign-out was in flight and stored the Case officer): fixed in d3b4e60ae4: the gate follows the case area's rule and hears the Sign out in the same render. Fail test G6.
  * M2 (a session ended by itself swapped the kept case page, and what was typed, for the card): fixed in d3b4e60ae4 (the same rule: from the first firm sign-in until an explicit Sign out). Fail test G7.
  * m1 and N3 (a 401/403/429/204, or a 200 HTML page, read as a local copy): fixed in d3b4e60ae4: only our API's JSON answer that is neither 404 nor 5xx is a local copy. Fail tests in G1.
  * m2 (a session the person picker made passed the gate): fixed in d3b4e60ae4 (`pickerMade`, as the case area). Not reachable on a real server (the stand-in is refused off local).
  * m3 (off local, `/sign-in` still offers the simulated people and stores the choice): not in this PR: it is STRAY-PICKER-SESSION's (QA-1342), the next row in the same files. This PR's claim is about the gated addresses.
* Round 3, a fresh reviewer on the whole head (REVIEW.md §6), 0cd001a5bf98522c35608c73bcc1837c68cee7dd: **Approve**, 0 Important, 2 Nit. It reran the row's test on its own copy (91/91) and walked it by keyboard (axe 0 violations at 390, 1024, 1440 px); M1, M2, m1, m2, I1, I2, N2 and N3 hold.
  * N4 (G7 does not assert the case page's own "signed in elsewhere" words): not taken in this PR (a push would need another round); noted for STRAY-PICKER-SESSION, which works in the same test.
  * N5 (the gate's sign-in rule repeats `useFirmFrame`'s first part): not taken, same reason; one shared hook in `session-restored.tsx` is a small follow-up for STRAY-PICKER-SESSION (same files).
* Questions for the tech lead (no change made): (1) our own content staff off a local copy meet the firm's sign-in at Content (the web half of IJ-4; Content did not work for them there before either); (2) the decision row narrowing P-484 (3) to the local copy is yours to record; (3) if the demo status never answers, Cases and Content stay on "Loading the page" (fails safe; a timeout would be a later row); (4) N1, the place line "My account › Content", is the frame's shared rule (QA-1164's area).
* Lead 7 on this PR (17 Dec 07:5x IST): the test's waits that ended in `.catch(() => undefined)` now fail loudly (WAY-OF-WORKING › Every PR): `look()` returns `drawn` and G1, G4, G5 assert it; G2, G3, G6 and G5's Content home assert their own wait; G7's click throws. Fixed in 882132d255: `run-suites.sh --only "check_stray_signin_gate_browser.ts"` exit 0, 91/91. The unattended runtime run's note (it pushed nothing) is answered by the same change.
* Diff-only re-review of 882132d255 and the records after it, as Lead 7 asked: ROUND4
