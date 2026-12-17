Title: runtime: R1.80 J77-DW3-AFTER-GATE — j_77's DW3 screen step expects the area's Page not found for another firm's case (QA-896 since QA-1343)

Test only: no app code, no migration, no schema, no money change, no API change. Live AI off, US$0.

## For the founder (three lines)
1. A journey check (j_77) has been failing on main at one step. That step opens another firm's case while signed in at the Sample firm.
2. The app is right: the person is told the page does not exist and sees nothing of the other firm's case. Since #7410 (16 Dec) it says so with the app's one "Page not found" page. The check still waited for the old wording, "No such case.".
3. The check now expects "Page not found" at that address with "Back to cases". It also checks that the case's number, client name, decision panel and actions are absent.

## Explainer
**Cause (I disagree with the likely cause named in the brief):** it is not the STRAY-SIGNIN-GATE gate (#7491). It is STRAY-CASE-NOTFOUND (#7410, QA-1343, IR-12 BR-6, merged 16 Dec 18:57 UTC), working as designed.
* `web/src/runtime/case-address.tsx` `KnownCase` reads `GET /api/runtime/cases/:id` once and turns a 404 into the area's `NotFoundBody` ("Page not found", the address, "Back to cases"). Before #7410, the case page drew its own notice with the server's words, "No such case.". That text exists in no web file on main now.
* j_77's DW3 screen step (unchanged since c44a8b1bc6, 12 Dec) waited for `getByText("No such case.")`. CI runs j_77 only when a PR changes a file it imports (#7007 did, 17 Dec), so the step first failed after #7410 when #7007 ran it.
* The gate is not in the way. j_77 runs on a local copy, where `SignInGate` passes the case area straight through: `/api/demo/status` answers our API's 403 JSON for the stored `user-S`, which reads as local.
  * Probe at origin/main `3b09ce895f`, isolated `j77 :4477`: firm A's session plus `xr-actor = user-S`, then `/cases/<firm B case>`.
  * The firm frame and the case area drew. Every case read went out as firm A's Owner with the staff session (`x-actor user-R`, `x-staff-session`) and answered 404.
  * The body was `Page not found · /cases/<id> · It may have moved, or the link may be old. · Back to cases`.

**QA-896's intent** ("a person of another firm is told there is no such case, never shown it") is kept. Page not found tells them there is nothing at that address, and nothing of firm B's case is drawn. So the step changes, not the gate.

## What and why
* `prototype/studio/tests/journeys/j_77.ts`, DW3 (screen):
  * The step waits for `[data-not-found]` and asserts the heading "Page not found", the address shown (`/cases/<firm B case id>`) and the way back (`/cases`).
  * It also asserts there is no decision panel (`[data-case-decision]`), no act (`[data-act]`), and neither firm B's case number nor its client's name ("Sample Client J77 B") on the page.
  * The DW3 header line says so.

## Done when
* On main `3b09ce895f` j_77 fails 62/63 at this step, reproduced: `isolated.sh j77 4477 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on AI_LIVE=off`, then `tsx --tsconfig api/tsconfig.json tests/journeys/j_77.ts j77 4477` gives `62/63 passed` and `locator.waitFor: Timeout 30000ms … getByText('No such case.')`.
* With this change, on a fresh copy from origin/main plus this diff: **`76/76 passed`, exit 0**. The walk now also runs the steps after DW3, which the failure had stopped.
* Failing side of the new step: with `KnownCase`'s 404 turned off (`if (!shaped) return <NoSuchCase />;`, so the case page draws its own notice, as before #7410), **75/76, exit 1**. Only this step fails, with `{"nf":false,"heading":"","address":"","back":null,…}`. Restored.

## Checks
* The journey itself, as above. No app file changed.

Touches: `prototype/studio/tests/journeys/j_77.ts` only (the brief allowed the gate or j_77). No open PR touches it, checked through REST.

Duplicate check: the brief's row; #7007's 05:15 UTC comment reported the failure and its lane left it to this row. No other PR or branch names J77-DW3-AFTER-GATE. Branched from origin/main 3b09ce895f.

Docs read: none.

Card unchanged: no entry point, invariant or test list changes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJprFbh92t7mFtGBQDZ
