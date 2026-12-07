Title: screens: FO-11u part 1 (L-11u) — the WhatsApp screens' contract, mirrored from L-11a PR 2, ahead of the sections

**L-11u (FO-11's screens part; concept `screens/fo-11u-whatsapp/concept.md`, approved, P-940; Q3 STOP taken as recommended), screens lane.** Lead 52's brief via Founder desk 4, 7 Dec 19:2x IST. Live AI off, US$0, no priced button pressed, no migration, no schema, no API change. A draft: the sections, their four one-line wiring edits and the browser check wait on L-11a PR 2 (#5791, still a draft today), as the brief says ("build only what does not depend on it").

## Explainer
What changed: `web/src/modules/front-office/whatsapp/contract.ts` is new. It holds the screen side of the WhatsApp routes: zod shapes for the connection panel, the opt-in wording and a person's contact state. Their names and fields are copied from #5791's `routes.ts`, `accounts.ts` and `contact.ts` as pushed on 7 Dec. It also holds the pure helpers the sections will use for their words: the connection in words with one next step (BR-3), the templates line (BR-4), the wording field's check, the next version and the "published meanwhile" words (BR-5), the opt-in line with its evidence (BR-7), which buttons to show without ever widening the server's `canRecord`/`canStop` (BR-7, BR-8), the section title for a company prospect (BR-9) and a "no codes on the main path" check (BR-11).
Why: the brief allows the parts that do not depend on #5791. With the contract and its rules fixed and tested now, the sections PR is only drawing and wiring once the routes are on main.
What could break: nothing in the app. No file imports `contract.ts` yet, and no route, menu or page line changes.
Where it differs from the concept (follows #5791, concept §6 "names follow theirs"): there is no PENDING status (#5791 sends CONNECTED or FAILED, or not connected); there is no token hint (#5791 sends only a key version, which is never shown); there is no "Check again" step when Connected (BR-3; #5791 serves no check route; Disconnect… stays the section's own action under More); and there is an `available: false` state for a server without the Meta app, said as "Not available yet" with no step.

## Plan
1. This PR: `contract.ts` and `tests/check_fo11u_contract.ts`, Node only.
2. Next PR, once #5791 is on main: `whatsapp-page.tsx`, `connect-section.tsx`, `templates-section.tsx`, `opt-in-wording-section.tsx`, `contact-section.tsx`, `opt-in-dialog.tsx`; the four one-line edits (route, menu, prospect page, lead page; concept question 2 (b)); the shapes of the templates list (`GET …/whatsapp/templates`), the request bodies (connect, publish, opt-in) and the 409 refusal codes, from #5791 as merged; `tests/check_fo11u_whatsapp_browser.ts` on the real routes; `qa/built/FO-11u.md`.

## Duplicate check
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("FO-11u", "L-11u", "whatsapp"), open PRs (#5791 is the API side; no other PR touches `web/src/modules/front-office/whatsapp/`), main's `web/src` (no whatsapp module) and qa/BUGS.md; none.

## Done when
* `tests/check_fo11u_contract.ts`: a pass and a fail for each of BR-3, BR-4, BR-5, BR-7, BR-8, BR-9 and BR-11, plus #5791's answers parsing: 20/20, exit 0.
* The row's full Done when (the browser check on the real routes and the reviewer's Approve on it) is the next PR, after #5791 merges.
Mutation: `&& !!c.wording` removed from `buttonsOf` in contract.ts -> tests/check_fo11u_contract.ts fails ("the screen never widens the server": 19/20, exit 1)
Mutation: `&& !!c.numberDisplay` removed from `buttonsOf` -> tests/check_fo11u_contract.ts fails ("no number → no Record button": 19/20, exit 1)
Stop after 3 tries on any failing step and report the exact error on the PR.

## Checks
* `npx tsx tests/check_fo11u_contract.ts`: 20/20, exit 0. `run-suites.sh --only check_fo11u_contract.ts` stops here: the demo database is not running in this cloud copy (exit 2). The check needs no server; the PR's GitHub check runs it.
* `tsc --noEmit` (web): exit 0. eslint on the two new files: clean.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, unchanged.
* No screen changes, so there is no walk or screenshot in this PR.

## Review (Opus, P-303)
* Round 1 on 06e9216b52350e8808dbd50736da0c25265534d0: Changes, 2 Important, 3 Nit (`screens/fo-11u-whatsapp/review-build-r1.md`). The shapes match #5791 at 9b432599ec field by field. I1 (no "Check again" when Connected, not named): named in the Explainer and in a comment at `saidOf`. I2 (BR-9 had no fail): a read-only viewer sees the line but no buttons, now 20/20. N1 (the no-number fail proved nothing): fixed, the person now has `canRecord: true`, plus the second mutation line. N2 (`carriesCode` claims more than it checks): its comment now says what it catches. N3 (wording drift from §5): not changed; the sections PR takes §5's words where it draws them. Templates list and request bodies: added to the Plan's step 2.
* Round 2 on 237f787627007dfb994d2e7f7d1babb12ae659d6, diff-only from 06e9216b52 (P-277): **Approve**, 0 Important, 0 Nit (`screens/fo-11u-whatsapp/review-build-r2.md`; the reviewer re-ran 20/20 and both mutations). Later commits change only records files.

## Questions for the tech lead
1. **Recommend: merge this contract PR now and take the sections in a second PR after #5791** (one small item per PR). The alternative is to hold this branch and add the sections on top once #5791 merges, making one larger PR.
2. **Recommend: #5791 keeps its shapes**, or tells this lane if they change before it merges. This file copies them, so a rename after this merges is a one-file change.

On the demo: nothing visible yet.
Docs read: none (no new library API; zod as already used in `client-money/settings/card-payments/contract.ts`)
Card: web-shell gets its row fragment `web/src/MODULE.rows/FO-11u.md` (the test and the not-yet-imported entry point).
Branch: `claude/dreamy-wright-rouyv8` (this cloud session's assigned branch).
Cost: US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotcHWZiZzhkqnA65Hd
