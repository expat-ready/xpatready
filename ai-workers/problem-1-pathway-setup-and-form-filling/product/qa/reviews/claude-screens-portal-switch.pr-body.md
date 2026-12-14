Title: screens: CP1-PORTAL-SWITCH-UI — the case page's Client portal switch and the firm's default for new cases (QA-1265, R1.62)

**CP1-PORTAL-SWITCH-UI (screens lane; QA-1265, Major; Lead 2's answer on #7144, comment 7711003468).** Client portal (R1.62, GJ10). No API change, no schema, no migration, no shared contract.

## Explainer
What changed: the case page's Details now holds a "Client portal" switch (On/Off in words, whether it is set on the case or follows the firm's default), drawn only for staff holding agent/portal:configure-visibility; Settings › Advanced gains "Client portal for new cases", drawn only for agent/portal:configure-policy (Owner, Admin). Both call CP1-PORTAL-SWITCH's existing routes.
Why: QA-1265: the API from CP1-PORTAL-SWITCH existed and nothing in web/src called it, so no person could turn a client's portal on.
What could break: the case page's Details fold (one more block, last) and Settings › Advanced (one more section under the two firm switches); nothing else reads the new file.

## What and why
* `web/src/modules/platform/client-access/portal-switch.tsx` (new): `CasePortalSwitch` (GET|PUT `/api/platform/cases/:id/portal-switch` through `staffApi`; nothing drawn without the key; a 403/404 shows the server's words with role alert, and the stored value is re-read after any refusal; a double click sends one PUT) and `FirmPortalDefault` (GET|PUT `/api/platform/portal/default`; after a change the open case switches re-read).
* `web/src/runtime/cases.tsx`: the switch, last inside the case's Details (the first viewport's K5 measure is unchanged).
* `web/src/modules/platform/settings/advanced-page.tsx`: the default's section under the firm switches.
* `tests/check_cp1_portal_switch_ui_browser.ts` (new): the row's Done when, below.
* Cards: `web/src/runtime/MODULE.rows/CP1-PORTAL-SWITCH-UI.md`, `web/src/MODULE.rows/CP1-PORTAL-SWITCH-UI.md`; no frozen card line touched. `qa/built/CP1-PORTAL-SWITCH-UI.md`.

## Plan
1. Duplicate check. 2. The two components over the existing routes. 3. The browser check, each step with a pass and a fail. 4. Mutation. 5. Walk at 1440; reviewer, then breaker (permissions).

## Done when; stop after 3 tries on any check
Row's Done when, word for word: "tests/check_cp1_portal_switch_ui_browser.ts passes, each step with a pass and a fail: a key-holder turns it on and the client's portal sees the case; without the key the switch is absent; another firm's case gives 404 on screen; the firm default sets a new case; keyboard-only; axe-core clean; 400/1024/1440 px."
* U1 key-holder: the Owner turns it on by keyboard; the client's portal Home then lists the case's to-dos (pass); before, Home listed none (fail).
* U2 without the key: a Case Officer's case page has no switch (pass); the same PUT with that session is 403 and the case is unchanged (fail).
* U3 another firm: the case page itself is walled for another firm's Owner, so the 404 on screen is the page's "This case could not be opened · No such case." with no switch, and the switch's GET and PUT answer 404 (pass); firm A's Owner sees the switch (fail). The switch's own refusal words: the real 404 (another firm) and 403 (Case Officer) answers replayed onto the Owner's page show the server's words where the person acted.
* U4 firm default: the Owner sets it on by keyboard; a case opened after it is on, following the default, in the API and on the page (pass); a case opened before keeps off; a Case Officer has no default section and its PUT is 403 (fail).
* U3 also: after a refused change the switch re-reads and shows the stored value (someone else turned it off meanwhile); a double click sends one PUT.
* U5 keyboard only (U1, U4); axe WCAG 2.2 A/AA on main of the case page and Advanced at 400, 1024, 1440 px, no sideways scroll.

Mutation: portal-switch.tsx both key gates removed (`may` true for anyone signed in) -> "U2 pass: a Case Officer … no Client portal switch" and "U4 fail: a Case Officer's Settings › Advanced has no Client portal default" fail (25/27, exit 1, fresh copy); restored.
Mutation: portal-switch.tsx `refusal()` always "Not changed. Try again." and the case switch's re-read after a refusal removed -> the U3 404 and 403 server's-words steps and "U3 fail: after the refusal … shows the stored value (off)" fail (24/27, exit 1, fresh copy); restored.
Mutation: portal-switch.tsx the double-click hold and the button's busy guard removed -> "U3 fail (double click): … sends one PUT" fails with 2 PUTs (26/27, exit 1, fresh copy); restored. (The hold alone removed still passed: the busy guard stops the second click in Chromium; both stay.)

## Checks and results
* Head a5a0406776, fresh isolated copy (cp1swf, :4447, AI_LIVE=off, PLATFORM_IDENTITY=local): `check_cp1_portal_switch_ui_browser.ts` 27/27, exit 0; `check_pl22_k5_case_home_browser.ts` 26/26, exit 0; `check_pl22_k5_plain_browser.ts` 20/20, exit 0 (the Details label). Reviewer round 2 on its own copy: 27/27, exit 0. `check_adopt13_settings_hub_browser.ts` 45/45, exit 0; `check_pf121_switches_browser.ts` (Advanced) 35/35, exit 0 (run with `--tsconfig studio/api/tsconfig.json`, it imports API code).
* `tsc --noEmit` (web) clean; `graph.mjs --check` exit 0; `count-any` 413 = 413.
* `run-suites.sh --changed` selects every suite (the case page is shared); per `/next` §4 the `--direct` set ran: 16 suites, exit 0 on ce978af199 (`check_all_screens_sweep_browser` 9/9, `check_bk3_frame_browser` 431/431, `check_cp1_stillneeded_family_browser` 14/14, `check_qa621_persona_door_production` 21/21 …; `check_screen01_api` quarantined, P-205). The PR's GitHub check runs the rest.
* Reviews: round 1 on 68e92ddaa2 **Changes** (1 Important, 3 Nit, 1 Pre-existing; `screens/CP1-PORTAL-SWITCH-UI/review.md`, journey 8.5/10). I1 (no Mutation lines): fixed, the three lines above. N1 (re-read after a refusal and double click untested): two fail-able steps added in ce978af199, each proven by a mutation. N2 (Advanced's "Two switches"): fixed, the header names the two firm switches. N3 (switch hard to find): the Details label now ends "portal"; placement is Question 1. P1 (graph.mjs misses template-string `staffApi` calls): left for a later tool row. Round 2 on a5a0406776 (diff since 68e92ddaa2) **Approve**, 0 Important, 1 Nit (this body's 25/25: fixed). Breaker (permissions) on a5a0406776: 0 Blocker, 0 Major, 4 Minor, API held (Case Officer 403 on all four routes, Case Manager case switch only, another firm 404, malformed ids 404, wrong bodies 422/400, 20 concurrent changes clean); `screens/CP1-PORTAL-SWITCH-UI/break-report.md`. Minors listed as follow-ups (Question 2). Also removed: the default's refresh of open case switches (no step could fail it; the case page re-reads on open).

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (CP1-PORTAL-SWITCH is the backend row, done; CP9-5 is the employer roster's switch, different), open PRs (page 1-3: #6838 CP1-PORTAL-SIGN and #6834 a route sweep, neither touches these files), main's code (no web/src caller of portal-switch or portal/default) and qa/BUGS.md (QA-1265 not on main's copy); none.
Docs read: none (no new library API)

On the demo: a case page as the Representative (Owner): open Details, "Client portal", press the switch; Settings › Advanced: "Client portal for new cases".
Cost: US$0 (live AI off, no paid call). Context share: about 25%.

## Questions for the tech lead
1. Place: the switch sits last in the case's Details fold (closed by default), so the first viewport's K5 measure is unchanged. Recommendation: keep it there; if staff should see it without opening Details, a later row can move it beside the Client questionnaire card.
2. The breaker's four Minors (no data at risk; the server refused every case): m1 an open case page keeps "Follows the firm's default (off)" after the default changes, until a reload (the on/off value is right); m2 after the visibility key is taken away mid-page, the switch stays clickable and each click gets the server's 403 again; m3 after the policy key is lost on Advanced, the refusal shows twice; m4 a 401 mid-change hides the section with no sign-in prompt. Recommendation: one follow-up row, CP1-PORTAL-SWITCH-UI-MINORS (refetch on focus; on a 403/401 from the PUT, re-read me and hide the control or show the sign-in card; one alert line), rather than a round 3 here.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKKc9hGbPaFB47f6VRZ
