No migration, no shared contract changed. Screen-only: one console page on part 1's existing `GET /api/system/integrations`.

## Explainer
What changed: our staff console now has an **Integrations** page (`/system/integrations`). It shows each outside service ExpatReady uses (email, file storage, the three sign-ins, AI drafting, background jobs, payments, e-signature, virus scanning), one row per service: its state in words with an icon, its key facts, when it was last checked and last worked, the last error and, when it is not Working, what to do.
Why: R1.119 (map row 119; SA-8-26: "A read-only Integrations status page shows each Expat Ready service's state, key facts and last error"). Part 1 (#4959) built the checks, the store and the read-only GET; there was no page to read them.
What could break: (1) the Platform group's menu now shows Integrations only to holders of `system/integration:view` (the Owner, Admin and Support; part 1 seeded it), where before it showed to every signed-in staff member as a placeholder; (2) `tests/check_console_routes_browser.ts` used this page as its placeholder sample for axe; it now takes the first still-placeholder page the Owner may open.

## What and why
R1.119, **PF-119 part 2** (screens) exactly as the BACKLOG row writes it: "the page in our console: one row per service with its state in words and an icon (never colour alone), facts, last error and what to do. Refresh re-reads the list; it does not run a check."
* **One row per service**, in the API's order: the service's name; its state as a pill with a lucide icon (hidden from screen readers) and the API's own `stateWords` (Working ✓, Not working ✕, Stand-in on this copy ⚗, Not set up ⊖, Not checked yet ◷); the facts in words (Adapter, Region, Production access, Last AI run, Jobs waiting, Jobs failed, Mode; any other name as sent), Last checked and Last success in UTC; the last error with its time; "What to do" on every row that is not Working. A line whose checks stopped (part 1's `stale`) reads Not working with part 1's out-of-date words.
* **Read-only:** no field, switch or form on the page. **Refresh** calls `GET /api/system/integrations` again (react-query refetch) and says "List read again at …" in a status line; it never runs a check (the job does, every 5 minutes, Sample). No new route, no write.
* **Who:** the menu entry and the page need `system/integration:view` (SA8-D15; part 1's key, `placeholders/sections.tsx` now names it). Without it: the console's no-key words (BR-1), no request sent; a 403 from the API shows the API's own words.
* A summary line beside "Services": the count per state in words.
* Files: `web/src/modules/system/integrations-page.tsx` (replaces the placeholder), new `integrations-contract.ts` (shapes and words, read by the check in Node), `placeholders/sections.tsx` (the key), `tests/check_console_routes_browser.ts` (the built page and the axe sample), new `tests/check_pf119_integrations_browser.ts`. `routes.tsx` and `frame.tsx` needed no change (the console-routes PR had already registered the path).

## Plan
1. Contract and page (done). 2. `tests/check_pf119_integrations_browser.ts` on an isolated copy (done, 15/15). 3. Suites, graph, any-ratchet. 4. Mutations (below). 5. Own reviewer (Opus) on the exact head; no breaker (Lead 30: no money, schema or permission change). 6. The pack twice on fresh isolated copies, the Approve line staged.

## Done when (this part); stop after 3 tries on any step
The row's part 2 tests, each with a pass and a fail, in `tests/check_pf119_integrations_browser.ts` (a journey as our Platform Owner):
* **I1:** each service shows its state in words with an icon, the API's own words; every state shows: Working, Not working, Stand-in on this copy, Not set up, Not checked yet, and the out-of-date line; a Not working one shows its last error (time and words), last success and what to do; fail: a Working row has no what-to-do line and no row that is not Working lacks one.
* **I2:** nothing on the page is an input that changes a setting (no field, switch or form; the one button is Refresh).
* **I3:** Refresh re-reads (one more GET) and shows the stored change; fail: it runs no check (no other row's checked time moves) and sends nothing but GETs.
* **I4:** a Support member reads the page; fail: a Billing operations member, without the key, has no Integrations in the menu, reads the no-key words and the API answers 403.
* **I5:** keyboard only (Tab to Refresh, Enter re-reads); axe-core WCAG 2.2 A/AA 0 at 1440 and 1024.
Plus green `ci` and `pr-suites`, and `Reviewer: Approve <head>` staged in `product/qa/reviews/claude-screens-pf119-page.pr-comments.md`.

Mutation: integrations-page.tsx no icon beside the state -> I1 "one row per service, each state in the API's own words with an icon" fails (exit 1)
Mutation: integrations-page.tsx the what-to-do line hidden -> I1 "the Not working row shows ... what to do", "a row whose checks stopped ...", and "no row that is not Working lacks one" fail (exit 1)
Mutation: integrations-page.tsx Refresh re-reads nothing -> I3 "Refresh reads the list again" and I5 "Enter reads the list again" fail (exit 1)
Mutation: integrations-page.tsx no key check on the page -> I4 "a Billing operations member, without system/integration:view, ... reads the no-key words" fails (exit 1)
Mutation: integrations-page.tsx the state code instead of the API's words -> I1 (both state checks), the stale row and I3 fail (exit 1)
(Each run at 8095dd7cb2 on its own fresh isolated copy with tests/check_pf119_integrations_browser.ts, then reverted.)

## Checks
* `tests/check_pf119_integrations_browser.ts` on fresh isolated copies built from the branch, started and stopped in the same command: 15/15 at db997df22f (exit 0); 15/15 at 8095dd7cb2 (exit 0, run 1); run 2 below.
* `run-suites.sh --changed origin/main..HEAD`: the selector chose ALL browser suites ("src/modules/system/integrations-page.tsx: no route found"), so per /next §4 the touched files' suites ran with `--direct`: 23/23 PASS (exit 0), including `check_console_routes_browser.ts` 11/11 and this check 15/15. The PR's GitHub check runs the rest.
* `node product/tools/graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0). `count-any.mjs --against origin/main`: 413 at the base, 413 now (no rise).
* `npx eslint` on the changed files and `tsc -p web --noEmit`: clean.
* Walk like a person at 1440 px (the check's walk, as our Platform Owner from Firms → Platform → Integrations, then Refresh, keyboard, 1024 px); screenshots `product/screens/PF-119/screenshots/part2-01-owner-1440.png`, `part2-02-owner-1024.png` (git-ignored, on the lane's copy). The next capability's first step (Templates, R1.120) is still a placeholder.
* Review: round 1 Approve at db997df22f (0 Important, 3 Nits, 2 Pre-existing; journey score 9/10), the 3 Nits fixed in 8095dd7cb2; round 2 on the diff since. No breaker (Lead 30: no money, schema or permission change).
* Pre-existing, part 1's (for a later row, not changed here): `checks.ts:92` the out-of-date line's words carry a raw ISO time; `adapters.ts:100` the job queue's fact says "pg-boss".

## On the demo
At :4400 after the merge: sign in to the console (`/system`, the stand-in, ops.sample@expatready.example.com), open Platform → Integrations. On the demo every service reads "Stand-in on this copy" (or "Not checked yet" in the first 5 minutes after a restart); press Refresh to read the list again.

## Questions
None for the tech lead. Note: the out-of-date line's error words carry an ISO time ("Not checked since 2026-12-05T13:40:20.429Z."): they are part 1's words from the API (`checks.ts` `list()`), shown as sent; a follow-up could word them as the page's other times. Recommendation: leave for now (screen only shows the API's words).

## Concept
No separate concept file: the row's part 2 text is the spec and Lead 30's brief asked to build exactly as the row says (reviewer only, a read-only page). The layout follows the console's existing pages (Maintenance, Security settings): heading, lead line, one action at the right, the list in one bordered box.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-119 only, part 1 done in #4959), open PRs and branches (none names PF-119 part 2; Lead 30 checked 19:2x IST, and `git ls-remote` shows only part 1's merged branch), main's code (`integrations-page.tsx` was the console-routes placeholder) and qa/BUGS.md (no integrations entry); none.
Docs read: lucide-react@1.60.0 icon names (CircleCheck, CircleX, FlaskConical, CircleMinus, Clock, RefreshCw), checked against the installed package's exports; no other new library API (react-query, zod, playwright as used on main).
Card unchanged: no entry point, invariant, table or test line of web-shell's card changes (a page under modules/system/, as the card's invariant on our console's pages says).
Cost: US$0, live AI off, no model call. Context share: about 30 %.
Completes: R1.119

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPVL5BRoobWzcdpGtL
