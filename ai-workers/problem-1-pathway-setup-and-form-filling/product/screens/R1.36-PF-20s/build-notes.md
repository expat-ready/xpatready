# PF-20s part 1 build notes (screens lane, 5 Dec)

Concept approved by Lead 26 on #5118 at 3c99ec0a9d (P-223 (4)): Ask me first shown, not selectable, with "Coming soon: messages
can't be held for approval yet"; the row splits into PF-20 part 2 and PF-20s part 2; three wiring edits allowed.

## Files changed
* New: `web/src/modules/platform/automation/contract.ts` (shapes, the derived choice, the timing sentence, wait drafts and
  their checks), `automatic-messages-page.tsx`, `timings-page.tsx`; `tests/check_pf20s_automatic_messages_browser.ts`;
  `web/src/MODULE.rows/PF-20s.md`; `product/qa/built/PF-20s.md`.
* Wiring (one line each, allowed by the Lead): `platform/routes.tsx` (two routes), `platform/account-sections.ts` (menu entry,
  `agent/template:configure`), `platform/settings/advanced-page.tsx` (a Timings link for holders of that key).
* No server, schema or contract change: FO-12b's routes as they are.

## Top 5 production improvements over the board
1. Toggle buttons (`aria-pressed`) instead of a segmented radio look: an arrow key never switches a message off (challenge M2).
2. The Off dialog says that switching on again does not restart the people it stopped (challenge m2).
3. Timings names each message by its subject and refuses a wait before the message ahead of it (m6, M4).
4. "Change timings" lands on, and focuses, that message's section on Timings.
5. 44 px choices and Save at 375 px (UXL-09, P-795); the choices stack under the text.

## Deviations from the board (and why)
* The Ask me first line reads the Lead's words ("Coming soon: …"), once at the top of the page (m8), not under one row.
* Going-cold's sentence reads "Sent at once, 3 days after the start, then 7 days after the start." (one rule for every row)
  where the board drew "then 3 days and 7 days".

## Team-name mapping
The engine's `AUTO | ASK | OFF` show as AG-16-50's "Send automatically" / "Ask me first" / "Off"; a recipe is "an automatic
message"; a step is "Message N". Module `fo` shows as "Leads and prospects". Team's code: no matching screen (Unverified: no
`code/` capture in this cloud copy, freshness.sh could not run).

## Mock vs real
Real: FO-12b's routes, PF-20's engine, the local email adapter (live sending off). Sample: the recipes' wording and waits
(FO-12b's library). Nothing mocked in the browser check.

## Checks run (STANDARDS §2–§6, EXPERIENCE §4, §7)
* `check_pf20s_automatic_messages_browser.ts` 44/44 on an isolated copy (:4671), keyboard only; axe-core clean at 375/1024/1440
  on both pages, on the Off dialog and with a field error; no sideways scroll; AG-16-50's banned words absent.
* `check_pf1_module_routes.ts` 28/28 · `check_pf121_switches_browser.ts` (Advanced) · `tsc -p web` · eslint on changed files ·
  `graph.mjs --check` exit 0 · `count-any.mjs` 413 = base · `module-cards.py pr`: only main's own `MODULE.cases.md` (41 lines).
* States drawn: loading, empty, error with Try again, saving (`aria-busy`), refused (re-read), long label (wraps), read-only
  row for a recipe no module registers. No conflict state (the routes carry no version: m4).
* UXL-01 one filled button per panel (the pressed choice is a state, not an action; Save per message) · UXL-03 each choice
  group is labelled by its message · UXL-05 the dialog's primary is right-most, Cancel focused · UXL-09 44 px at 375 ·
  UXL-10 no sideways scroll · UXL-11 one column at 375. Others N/A (no ids, no tables, no long lists).

## Self-score D1–D20 (honest)
Most dimensions 4. D5 (completeness) 3: Ask me first, Approvals waiting and the going-cold / Message many timings are part 2
(Not built, by the Lead's split). D11 (performance): one GET per page and one call per changed step; not measured beyond the walk.

## Known gaps
* Ask me first and "Approvals waiting": PF-20 part 2 (runtime) and PF-20s part 2.
* Going-cold days and Message many's limit on Timings: after their settings route (runtime row), PF-20s part 2.
* A message already holding steps for approval keeps them held after Send automatically (challenge m3; PF-20 part 2).
* The going-cold description against its three steps (challenge m7): FO-12b's owner.

## AI cost
US$0; live AI off.
