Title: runtime: R1.80 STRAY-SIGNIN-GATE — off a local copy, Cases and Content ask for the firm sign-in first (QA-1340, QA-1341)

App code changed (the web shell only); no migration, no schema, no money change, no API change. Live AI off, US$0.

## For the founder (three lines)
1. Off a local copy (staging, production), a signed-out visitor who types `/cases` or any Content address now sees the firm's sign-in, with the line "Sign in to open Cases" (or "Content"). Once signed in, the same address opens. Before, the page opened as a simulated person, with the firm's data and no sign-in.
2. A signed-in firm member (the Owner) at a Content address stays in the firm's own frame. The page says Content is not one of their firm's pages and offers "Go to your home". Before, they got our own staff's tool as the simulated Configuration author.
3. The local copy is unchanged: simulated people, the picker and the demo frame work there as before.

## Explainer
What changed: a gate (`web/src/components/sign-in-gate.tsx`, `SignInGate`) stands in front of the case area (`/cases/*`) and every Content address (`CONTENT_ADDRESS`) in `App.tsx`. It reads the one off-local signal the web has, `GET /api/demo/status` (404 off a local copy; a failed request counts as off local, the safe side), through the new `useLocalCopy()` in `lib/api.ts` (the same request `useDemoOn` makes, with its wait told apart, so nothing is drawn until it is known).
* On a local copy: the area exactly as before.
* Off local, at `/cases/*` with a firm session: the case area, which draws the firm's frame for a session (`useFirmFrame`, QA-1302).
* Off local, otherwise: the firm's frame (`PlatformFrame`). Signed out, it shows its sign-in card, with the new line "Sign in to open Cases" / "Sign in to open Content" (`SignInCard`'s new `goal`, passed by `PlatformFrame`'s new `signInGoal`). The address is not changed, so once signed in the page opens where the visitor was going (a session restored from the refresh cookie shows "Checking who is signed in…" first, as every firm page). For Content, the signed-in body is "Content is not one of your firm's pages" with "Go to your home".
Why: QA-1340 and QA-1341 (Major, film path). `KnownPerson` let a browser with no stored person through as the simulated default (P-484 (3): "the sign-in page is a page, not a gate"), and the case area and Content drew the old demo frame for it. The row's recommendation stands (the founder gave no other answer at his next typed turn): outside a local copy, these areas need a firm sign-in; P-484 (3) holds on a local copy only. The decision row is the tech lead's to record.
What could break: off-local tests that opened Content signed out. Two did (they checked the Demo menu is gone off local): `check_demo_menu_browser.ts` and `check_ir1_recording_browser.ts` now accept the sign-in card as "the page has drawn"; what they assert (no Demo menu, no pill, no picker) is unchanged. On a local copy every page waits for the demo-status answer before the case area or Content draws (one small request, already made by every page for the Demo menu).

## What and why
* `prototype/studio/web/src/components/sign-in-gate.tsx` (new): `SignInGate` and the Content body for a firm member. `PlatformFrame` loads on first use (ADOPT-04: never in a public page's first load).
* `prototype/studio/web/src/App.tsx`: `/cases/*` and the Content route wrapped in `SignInGate`; `KnownPerson`'s comment says it is the local copy's now.
* `prototype/studio/web/src/lib/api.ts`: `useLocalCopy()` (true, false, or undefined while asked).
* `prototype/studio/web/src/modules/platform/frame.tsx`: `SignInCard` `goal` (the "Sign in to open …" line, `data-sign-in-goal`) and `PlatformFrame` `signInGoal`.
* `prototype/studio/tests/check_stray_signin_gate_browser.ts` (new; the row's test), one isolated copy at 1440 px; "run as staging" is the browser seeing `/api/demo/status` answer 404:
  * G1: staging, signed out: each of QA-1340's 8 case addresses and QA-1341's 28 Content addresses (14 routes, each with a trailing slash) shows the firm's sign-in card at the same address with its line; no picker, no "Acting as", no "Simulated", nothing stored as `xr-actor`;
  * G2: staging: the Owner signs in on that card at `/cases/<id>/eligibility` (email, password, authenticator set-up): the same address opens in the firm's frame;
  * G3: staging: the Owner signs in on the card at `/content` (the code step): `/content` stays, in the firm's frame, with the Content body;
  * G4: staging, the Owner already signed in: all 28 Content addresses open in the firm's frame;
  * G5: local: `/cases` signed out is the simulated case area (the picker) and `/content` the Content area, no card.
* `prototype/studio/tests/check_demo_menu_browser.ts`, `check_ir1_recording_browser.ts`: the off-local Content walk waits for "Content home" or the sign-in card.

Not in this PR: STRAY-PICKER-SESSION (QA-1342), the next row in the same files. Our own content staff off local (a system session at `/content`) see the firm's sign-in too: the web does not yet send their session on Studio calls (IJ-4's web half), so Content did not work for them off local before this change either.

## Done when
* On a copy run as staging, each address in QA-1340 and QA-1341 signed out lands on the sign-in with its line and returns there after sign-in: G1, G2, G3 PASS.
* The Owner opens Content in the firm frame: G3, G4 PASS.
* The Local copy is unchanged: G5 PASS.
* A Playwright test proves each: `check_stray_signin_gate_browser.ts` RESULT_GATE.
* `run-suites.sh --only` for the touched areas exits 0: RESULT_SUITES.
* Stop after 3 tries: TRIES.

## Mutation
MUTATION

## Checks
CHECKS

Touches (touch-overlap.py could not run here: it reads open PRs through GraphQL, which this cloud session cannot use; the same check was done through REST over all 47 open PRs): `web/src/App.tsx`, `web/src/lib/api.ts`, `web/src/modules/platform/frame.tsx`, `web/src/components/sign-in-gate.tsx`, three tests. One overlap: the draft #7355 (screens, QA-1303) changes two other lines of `App.tsx` (the menu label and the not-found Back link); no line in common, so no conflict expected.

Duplicate check: searched BACKLOG.md (only STRAY-SIGNIN-GATE names QA-1340 and QA-1341), the open PRs and origin's claude/ branches (none names STRAY-SIGNIN-GATE, QA-1340 or QA-1341), main's code (no "Sign in to open") and qa/BUGS.md (both Open, no fix PR); none. Read origin/main 7f7b7946ff at 06:05 IST 17 Dec; branched from 9787a65dd2.

Docs read: none (no new library API; `useSyncExternalStore`, `Navigate`, Playwright `locator.or` are already used in this app and its tests).

Card unchanged: web-shell and web-components cards' entry points, invariants and tests are unchanged (the gate is inside `App.tsx`'s routes; its test is listed in `MODULE.rows/STRAY-SIGNIN-GATE.md`).

Cost: US$0.

## Review findings, each answered once
REVIEW
