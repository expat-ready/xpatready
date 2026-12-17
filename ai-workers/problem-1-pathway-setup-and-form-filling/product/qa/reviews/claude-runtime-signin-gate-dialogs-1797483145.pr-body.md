Title: runtime: R1.80 STRAY-SIGNIN-GATE follow-up — the Open a case dialog and the clients pages never show "Simulated people work only on a local copy" off a local copy (G8)

Test only: no app code, no migration, no schema, no money change, no API change. Live AI off, US$0.

## For the founder (three lines)
1. On staging, desk 3 saw "Simulated people work only on a local copy" in the Open a case dialog. Staging was still on the build from before the sign-in gate (#7491 merged at 04:41 UTC, 10:11 IST).
2. A new check plays staging's server refusal in the browser. Signed out, `/cases`, the dialog's own address and the clients pages show the firm sign-in. Signed in, the Open a case dialog opens with no such text.
3. With the gate turned off, the same check shows the text on every signed-out address, which is what desk 3 saw. So the check fails without the gate and passes with it.

## Explainer
The tech lead's question on #7491 (Lead 8): signed out on staging, do `/cases` and its Open a case dialog (and any other case-area dialog) go to the firm sign-in, with no "Simulated people work only on a local copy" anywhere?
* Where the text comes from: the API, not the web. Off a local copy, `api/src/core.ts` `refuseActorHeader` answers any case or Studio call that names a simulated person (`x-actor`) without a staff session with 401 `ACTOR_HEADER_REFUSED` and that text. The web shows the text when a page drawn for a simulated person makes such a call. On main before #7491, signed-out `/cases` drew the case area for the simulated Case officer (QA-1340). Its Open a case dialog then read `/runtime/openable` with no session, and staging refused the call with that text.
* Why the gate covers it: signed out, `SignInGate` shows the firm's sign-in card in place of the whole case area. Nothing in the area draws, so no call names a simulated person. Signed in, every call the dialog makes goes to `/runtime/*` (`/runtime/openable`, `/runtime/next-case-number`, `/runtime/firm`). `lib/api.ts` sends the staff session on those calls, so the server serves them as the signed-in person.
* What the row's test did not show: it ran "as staging" only in the browser (`/api/demo/status` answering 404). The copy's API is local, so it never refused a simulated person's call, and the text could not appear there. G8 adds the server's refusal to every staging browser context.

## What and why
* `prototype/studio/tests/check_stray_signin_gate_browser.ts`:
  * `staging()` now also answers every `/api` call the way staging's server would. `refusedOffLocal` mirrors `core.ts`'s rule: it leaves alone the paths with their own guard, `/api/link` and `/api/health`, case paths that carry `x-staff-session`, and Studio paths that carry a session. Any other call with `x-actor` gets 401 with the server's exact text. Each refused call is listed in the output.
  * `look()` reports `refused` (the text on screen). G1 and G4 now assert it is absent.
  * G8 signed out: `/cases?open=<id>` (the dialog's own address), `/cases/clients/user-P` (the case area's client page), `/clients` and `/clients/<id>` show the firm's sign-in card, never the text, no simulated person, nothing stored.
  * G8 signed in (G2's tab): `/cases` › Open a case opens the dialog with its released combinations ("Could not load" absent), with no text, no picker and no "Acting as". `/cases/clients/user-P` › Open a case for … opens its dialog with no text. `/clients` (and a client's New case panel, when the copy holds a client) shows no text. After G8 the tab returns to G2's case address, and a check of its own asserts it is there, so G7 still moves on from inside the case area (review I2).
  * `refusedOffLocal` names its three edges that differ from `core.ts`, none weakening a check (review N1).

Not in this PR:
* The dialog's "Client login that answers" select still offers "Client A (simulated)" and "Client B (simulated)" when signed in off local. This is demo scaffolding of the client link, not the refusal. It is reported to the tech lead to decide (with STRAY-PICKER-SESSION or a row of its own), not changed silently here.
* On this fresh copy `/clients` holds no client, so its optional New case panel step did not run: the output's `G8 detail` line says so (`hasClient: false`). The page was checked for the text, and passed. (The first version of G8 went to `/cases/clients?client=user-P`, which redirects to `/cases`, so its Open a case for … step could not run: review I1. It now goes to `/cases/clients/user-P` and requires the dialog.)

## Done when
* The tech lead's question has an answer: signed out on staging, `/cases` and the dialog's address go to the firm sign-in, and the text appears nowhere (G8, G1). Signed in, the dialog shows no such text (G8).
* Failing first: with the gate turned off (`if (goal) return children;` in `SignInGate`), the run ends `2/58 passed` (56 FAIL), then stops at G2, which has no card to sign in on (`locator.fill: Timeout`). G1 fails with `refused: true` on the Content addresses (e.g. `/ai`, `/activity`), and G8 fails at `/cases?open=<id>`, `/clients` and `/clients/<id>`. Restored. (That run was before `/cases/clients/user-P` joined G8's signed-out addresses.)
* `check_stray_signin_gate_browser.ts` **99/99, exit 0** after review round 1 (97/97 twice before it); the `G8 detail` line shows `/cases/clients/user-P` offered Open a case for … and its dialog opened (`offered: true, dialog2: true`).

## Checks
* The row's test, as above. No app file changed, so the suites of #7491 are unaffected. The PR's check runs the rest.

Touches: `prototype/studio/tests/check_stray_signin_gate_browser.ts` only (no open PR touches it).

Duplicate check: this answers Lead 8's comment on #7491; no other PR or branch names G8 or this dialog. Branched from origin/main 3b09ce895f (#7491's merge).

Docs read: none (Playwright `route`, `fallback` and `fulfill` are already used in this app's tests).

Card unchanged: no entry point, invariant or test list changes (the test is already listed in `web/src/MODULE.rows/STRAY-SIGNIN-GATE.md`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJprFbh92t7mFtGBQDZ
