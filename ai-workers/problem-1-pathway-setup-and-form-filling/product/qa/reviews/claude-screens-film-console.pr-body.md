Title: screens: FILM-CONSOLE — QA-1301, QA-1309: our console reads finished while recording (sign-in card, Integrations, Security settings)

No migration; no shared contract changed (console web pages, one new console file, two tests, this body file).

## Explainer
What changed: with recording mode on (IR-1), three of our console's pages no longer show our internal words.
(a) QA-1301, the console's sign-in card: the line "Local stand-in sign-in (second step taken) until our staff's sign-in pages are built." shows only where the firm's card shows its stand-in block (`useDemoChrome`: a local copy, recording off). The card still opens with "For ExpatReady's own staff."
(b) QA-1309, Integrations: a stand-in row reads "Demo service on this copy" (it was "Stand-in on this copy"), and its what-to-do reads "This copy uses a demo service, so nothing reaches the real service." The adapters read "Local demo sign-in" and "Demo billing (no card is charged)". The summary line follows, e.g. "9 Demo service on this copy · 2 Working".
(c) QA-1309, Security settings: the two go-live versions we seeded drop their "(SA-…)" requirement id and their "Sample: …" sentence, so they read "Go-live value." and "Go-live value: 60 minutes idle, 12 hours absolute, enforced."
With recording off, every word stays as before, for us.
Why: the investor film is shot on the golden copy with recording on, and these pages read unfinished (qa explore film-path, 15 Dec).
What could break: display only. The API's answer, the stored versions and the version history are unchanged. Recording on changes only what the three pages say. The demo words still say plainly that nothing reaches a real service.

## What and why
Items QA-1301 and QA-1309 (`product/qa/BUGS.md`), lane ask FILM-CONSOLE from the tech lead (Lead 3, 15 Dec): console pages only.
Touch: `web/src/modules/system/contract.ts`, `frame.tsx` (the console's own card), `integrations-page.tsx`, `security-versions.tsx`, new `film-words.ts`; tests `check_qa1309_film_words.ts`, `check_qa1309_film_console_browser.cjs`; this body file.

## Plan
1. QA-1301: split `COPY.signInLead` into "For ExpatReady's own staff." and `COPY.signInStandIn`. `SystemSignIn` shows the second line only when `useDemoChrome()` is true, the same rule as `modules/platform/frame.tsx`.
2. QA-1309: `film-words.ts` (pure, no React): `filmIntegration(item, recording)` and `filmReason(reason, recording)`. The Integrations page maps each item before counting the summary. The Versions list renders `filmReason(v, recording)`, which changes only a seeded version (`changedBy` "seed:…"); a reason a staff member typed is never changed. Both read `useRecording()`.
3. Tests: the pure words in Node, and the three pages in a browser at 1440 and 390 px, with recording on and off, on an isolated golden copy.

## Done when; stop after 3 tries on one step
Done when: `check_qa1309_film_words.ts` exits 0; `check_qa1309_film_console_browser.cjs` exits 0 on a fresh isolated golden copy built from the branch (1440 and 390 px, recording on and off); a mutation for each fix fails; a fresh reviewer approves the exact head.
* `npx tsx --tsconfig api/tsconfig.json tests/check_qa1309_film_words.ts`: 16/16 PASS, exit 0 (after the review fix).
* After the review fix, the browser check again on a fresh isolated golden copy (film_console :4475): 28/28 PASS, exit 0.
* `zsh tools/isolated.sh film_console 4475 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && trap '… stop' EXIT && bash tools/demo-golden.sh 4475 && node tests/check_qa1309_film_console_browser.cjs 4475`: 28/28 PASS, exit 0 ("PASS  golden demo copy"). Screenshots (git-ignored): `product/screens/QA-1309/screenshots/`, 12 shots, looked at: Integrations at 390 and Security settings at 1440 with recording on read cleanly.
* Try 1 of the browser step stopped before the app: this cloud copy's Chromium differs from the project's Playwright pin. Run with `PW_CHROMIUM=/opt/pw-browsers/chromium` (the check reads it, as the qa film check does).

Mutation: film-words.ts without the "Sample:" strip → "FAIL  recording on: the domains seed reads \"Go-live value.\"  (\"Go-live value. Sample: the company's own domains are not named yet.\")", 10/11, exit 1; file restored.
Mutation (review fix): filmReason without the seed guard → "FAIL  recording on: a staff member's own reason is unchanged: \"Per audit (SA8-D15) and (PF-115).\"  (\"Per audit and.\")" and two more, 13/16, exit 1; file restored.
Mutation: frame.tsx showing the stand-in line always (`{true ? …}`) and integrations-page.tsx without the film mapping (`filmIntegration(i, false && recording)`), on isolated film_mut :4476 → "FAIL  QA-1301 console sign-in card has no stand-in line @1440 recording on" and "FAIL  QA-1309 Integrations shows no internal words @1440 recording on  (Services 9 Stand-in on this copy · 2 Working)", the same at 390, 22/28, exit 1; files restored.

## Review findings, each answered once
* Fresh reviewer (whole head) on b2bd535eb3: Block, 1 Important, 1 Nit, 0 Pre-existing; journey 8/10. Important 1 (`filmReason` rewrote every version's reason, so a staff member's own reason was cut while recording, e.g. "Per audit (SA8-D15) and (PF-115)." → "Per audit and."): fixed in the next commit. Only seeded versions (`changedBy` "seed:…") change, the "Sample:" strip starts at a sentence start, and the reviewer's strings are test cases. Nit 1 (the stale branch in `filmIntegration` was dead: a stale row is never STAND_IN, checks.ts): fixed in the same commit (branch dropped; the test now checks a Not working row keeps its own what-to-do).
* A new fresh reviewer reviews that whole head (REVIEW.md §6).

## Checks
* `run-suites.sh --changed origin/main..HEAD` selects ALL (`modules/system/contract.ts` is a shared contract), so by the skill the suites of the touched files ran: `run-suites.sh --only "…"` at 66a3998254, exit 0, 10/10 PASS: check_console_routes_browser.ts 11/11, check_ir1_recording_browser.ts 24/24, check_pf115_registry_browser.ts 32/32, check_pf115_security_contract.ts 21/21, check_pf119_integrations.ts 35/35, check_pf119_integrations_browser.ts 15/15, check_pf17_console_browser.ts 32/32, check_pf1_module_routes.ts 28/28, check_pf4s_system_signin.ts 104/104, check_qa1309_film_words.ts. The PR's GitHub check runs the rest.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base. `pr-body-check.py`: exit 0.
* `module-cards.py pr`: "0 module(s) touched" (no card owed); its one FAIL is `api/src/MODULE.cases.md: 41 lines, over 40`, a card on main this PR does not touch (pre-existing).
* Walk at 1440 px (and 390): the browser check is the walk by screens: console sign-in card → sign in → Integrations → Security settings, recording on and off, 28/28.

## Deviations and interpretations (said, not silent)
* The lane's do-not-touch list names "frame.tsx", owned by #7267 and #7272. Those PRs own `web/src/components/frame.tsx` and `web/src/modules/platform/frame.tsx`. QA-1301's card is in `web/src/modules/system/frame.tsx`, which neither open PR touches, so this PR changes that file only (3 lines). If the lead meant every frame.tsx, the fix moves to the lead's call.
* Staging (Lead 4, 15 Dec: lane SA7-AUTH-STG1 removes the staging wording): this PR uses the firm card's rule, `useDemoChrome` (a local copy and not recording), so the stand-in line is also hidden off a local copy, staging included. The overlap is that line only: `COPY.signInLead` in `modules/system/contract.ts` and its `<p>` in `modules/system/frame.tsx`. If SA7-AUTH-STG1 rewords it, whichever PR merges second takes the other's split.
* `lib/demo-chrome.ts` is touched by #7267 (it adds `unPriced`). This PR only imports `useDemoChrome` and `useRecording` from it, so there is no change and no conflict.
* QA-1309 also lists Firms (plans "(Sample)", Account manager "None", Storage "—") and the staff name "Platform Owner (Sample)", and the console shows the "Sample data" banner. The lane's ask is Integrations and Security settings only, so those stay open on QA-1309.
* The film words ("Demo service on this copy", "Local demo sign-in", "Demo billing") are this lane's choice; the API's words are unchanged.

## Questions
* For the tech lead: are the film words above right? Recommendation: keep them. They say plainly that nothing reaches a real service, which the honest-demo rule asks for.
* For the tech lead: QA-1309's Firms and staff parts remain open. Recommendation: a follow-up row for Firms (plan names and filled Sample values).

Duplicate check: searched open PRs (57, titles and bodies, 15 Dec: none names QA-1301, QA-1309 or FILM-CONSOLE), BACKLOG.md (no FILM-CONSOLE row; QA-1301 and QA-1309 only in qa/BUGS.md), main's code at 74c28088 (no film wording on the console pages); none.
Docs read: none (no new library API).
Cost: US$0 (no model call; live AI off).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJic7DBBqMwbnffEjt
