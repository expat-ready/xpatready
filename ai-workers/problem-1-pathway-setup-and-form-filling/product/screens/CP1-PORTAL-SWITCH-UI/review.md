# CP1-PORTAL-SWITCH-UI: review, round 1

Reviewer (fresh context, did not build it) · commit `68e92ddaa27ba89392af694de8b05259715abb7c` · branch `claude/screens-portal-switch` · 14 Dec 2026.
Row: QA-1265 (Major), R1.62 Client portal. No concept board (QA fix over CP1-PORTAL-SWITCH's existing API), so the row's Done when and `STANDARDS.md` / `EXPERIENCE.md` are the bar.
Not a risky PR under REVIEW.md §5: the server's permission checks and routes are unchanged. The UI only hides what the server already refuses (403 checked in U2 and U4).

**1 Important, 3 Nit, 1 Pre-existing**

## What I ran
* Isolated copy `revswui` on :4443 (AI_LIVE=off, PLATFORM_IDENTITY=local), fresh database: `tsx studio/tests/check_cp1_portal_switch_ui_browser.ts 4443 xr_studio_revswui`: **25/25, exit 0** (3 min 29 s). Copy stopped afterwards.
* My own scripted walk as the Owner (journeys in `journey-test-reviewer-2026-12-14.md`): Details closed then opened by keyboard, double click, reload, two tabs, 512 CSS px (1024 at 200 %), Settings hub › Firm › Advanced by the menu, and every 4xx response logged.
* `node product/tools/graph.mjs` (G1 0, G2 0, G3 472, G4 0, G5 0, G6 29).
* Code read: `portal-switch.tsx` (new), `cases.tsx:481`, `advanced-page.tsx:74`, the check, and the backend `api/src/platform/client-identity/portal-switch.ts` to check the words.

## Done when, line by line (row's words)
| Step | Proved by | Held |
|---|---|---|
| A key-holder turns it on; the client's portal sees the case | U1 pass/fail (Home lists 0, then 5 to-dos) | Yes |
| Without the key the switch is absent | U2 pass (no node, no Tab stop) / fail (PUT 403, value unchanged) | Yes |
| Another firm's case gives 404 on screen | U3: the page's "This case could not be opened · No such case.", GET/PUT 404; the switch's own 404/403 words replayed | Yes |
| The firm default sets a new case | U4: new case on and following the default; old case stays off; Case Officer has no section and gets 403 | Yes |
| Keyboard-only; axe clean; 400/1024/1440 px | U1/U4 Tab+Space; U5 axe on `main` ×6, no sideways scroll | Yes |
| Mutation line (LR-138) | none | **No** (finding 1) |

## Findings
1. **Important: broken rule LR-138 (mutation line per rule), test proof unverified.** `product/qa/reviews/claude-screens-portal-switch.pr-body.md:28` reads "Mutation: pending (filled in before the review)." LR-138 (`rules/goal-and-order.md:183`) needs one `Mutation: <rule removed> -> <test> fails (exit N)` line for each rule the PR adds, or `Mutation: none: <why>`. CI no longer checks this (`RULES.md:41`, "prose"), so the review has to. **Fix:** run the mutations and write the lines. At least: the key gate (`portal-switch.tsx:47`, `if (!may) return null`; drop it and U2 pass should fail, because the Case Officer's GET 403 draws the section in its error state); the policy gate (`:89`; U4 fail); the server's words (`refusal`, `:22`; U3 404/403 steps); the default's re-read of open cases (`:96`; U4's page step). Bug class: missing mutation proof.
2. **Nit: one claim has no test that can fail (test proves nothing).** The PR says the stored value is re-read after a refusal (`portal-switch.tsx:58`). U3's 403 step (`check_cp1_portal_switch_ui_browser.ts:145-151`) starts from "on" and expects "on", and the UI never changes the value before the server answers, so the step still passes if line 58 is removed. Double click sending one PUT (`:51`) is also untested, though I saw 1 PUT and 1 audit line by hand. **Fix:** in the 403 step, change the stored value underneath (API) before the click, then expect the new stored value. Or write `Mutation: none: <why>` for those two lines.
3. **Nit: wrong on-screen words after the change (stale copy).** `advanced-page.tsx:63` still says "Two switches for your whole firm, both on unless an Owner or Admin turns one off." An Owner or Admin now sees three, and the third is off by default. Also, the note at `:73` ("applies only to deadlines missed after it") now sits directly above the portal section. **Fix:** make the header true for both views, or move the portal section above the note (rule 99 wording, so a Nit only).
4. **Nit: the switch is hard to find (next step not obvious).** The switch sits in the case's Details fold, which is closed by default. The fold's label `case-overview.tsx:111` "Details · IDs, client, team, questions" does not mention the portal, and nothing on the first screen says "Client portal" (my walk, J1). The PR asks the Lead about placement (Question 1). The smallest fix within this row is to add "portal" to that label. If the Lead wants it in the first viewport, that is a later row.
5. **Pre-existing: the graph tool cannot see `staffApi` calls written as template strings (tool blind spot).** `graph.json` lists all four portal-switch routes (and `PUT /platform/firm-switches/:switchName`) as `webUse: false, testedBy: []` under G3, though this check and `check_cp1_portal_switch.ts` call them. Log it for a `graph.mjs` row. It is not this PR's fault.

## D1–D20 (1–5)
D1 requirement fit 5: every Done when step held (table) · D2 data integrity 5: one PUT and one audit line on a double click; two tabs end at the value the second tab asked for (explicit `on`, not a toggle) · D3 reuse 4: own `SwitchButton` copies `advanced-page.tsx`'s `SwitchRow` look rather than sharing it · D4 rule integrity N/A · D5 stability 4: reload keeps state; refusal re-read untested (finding 2) · D6 governance 4: audit lines come from the server; the UI does not show them · D7 AI trust N/A · D8 orientation 4 · D9 flow 3: the switch is hidden in a closed fold (finding 4) · D10 language 4: plain state words; the Advanced header is wrong (finding 3) · D11 feedback 5: toast, On/Off in words, role alert with the server's words · D12 visual 5: matches the firm switches (my screenshot j6) · D13 accessibility 5: axe clean ×6, keyboard, 512 CSS px fits · D14 team look 5 · D15 speed 4: one GET per open case, no per-row requests; not timed against §9 · D16 testability 3: the pass/fail pairs exist, the mutation lines do not (finding 1) · D17 and D20: simulated only · D18 provenance 4: says whether the value is set on the case or follows the default · D19 closure 5: staff switch → client Home shows to-dos.

## BIC (EXPERIENCE.md §6), case-side scope
| Check | Result | Evidence |
|---|---|---|
| BIC-01 to 10, 12, 15 to 17 | N/A | no facts, questions, documents, AI, tasks, filing or review here |
| BIC-11 one primary per panel | Met | one switch per panel, labelled "Client portal" (j1-open-1440) |
| BIC-13 errors say what and how | Met | 403: "You need the "Portal: configure visibility" permission. Ask your firm's Owner or Admin." at the switch (U3) |
| BIC-14 help in place | Met | the state is explained in visible words; no icon-only control |
| BIC-18 states | Partly | loading is "Loading…" text, not a skeleton (same as the existing Advanced page); saved and failed are both visible |
| BIC-19 low load | Met | one heading, one control, no ids (j1-open-1440, j5) |
| BIC-20 accessible | Met | keyboard Tab+Space (U1, U4); no sideways scroll at 400 and 512 CSS px; h3 inside Details like "People" |

## Could not check
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); timings against `STANDARDS.md` §9; the mutation runs themselves (finding 1 asks the builder to run them; I only reasoned which step fails). The only 4xx in my walk was `GET /api/demo/status` 403 (demo chrome on an isolated copy), and it does not come from this PR.

## Questions for the tech lead (left out, P-582)
* Placement (PR Question 1): if staff should see the switch without opening Details, that is an X-row.

**Verdict: Block** (REVIEW.md: Changes, one open Important with a clear fix). To fix: finding 1 (LR-138 mutation lines). Nits 2–4 are optional.
Journey score (reviewer, the one score for this check): **8.5/10, pass** (`journey-test-reviewer-2026-12-14.md`).

Reviewer: Changes 68e92ddaa27ba89392af694de8b05259715abb7c
