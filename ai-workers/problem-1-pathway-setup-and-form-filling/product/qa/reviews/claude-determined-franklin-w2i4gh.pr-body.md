Title: runtime: QA1082-WON-PROSPECT — the demo seed sends one retainer and wins one prospect (QA-1082)

## Explainer
What changed: the demo's Sample front office (the seed the demo reset and the configured load run, `demo-front-office.ts`) now takes one new Sample prospect, Priya Raman, through the steps a person takes: a "no conflict" conflict check, a retainer drafted from the firm's "Standard retainer" template (uploaded once from the product's own starter) and sent; only then is she moved to "Retainer sent". Step 2 (in progress) adds a second new prospect whose retainer is signed on the local stand-in signing rail, which wins the prospect (E_SIGNED), so the pipeline shows "Won – client" and one prospect reads "Signed".
Why: QA-1082 (Gap, Major): the golden copy's pipeline showed "Retainer sent 0 · Won – client 0" and no prospect read "Signed", so demo scene 5 had no screen.
What could break: the reset writes 1 more lead now (2 with step 2), one retainer template, one conflict check, one retainer and one signing request on the Sample firm; tests that counted 5 prospects or 6 leads are updated here (IR-2c, PL-2). A walk that switches off every retainer template of the firm (J-54 does) leaves our template off; the seed then drafts nothing and says why in the log, and never moves the prospect to "Retainer sent" without a retainer.

## What and why
Row QA1082-WON-PROSPECT (runtime, size M, two resumable steps; spec from the tech lead, Lead 5, started by Founder desk 4 on the founder's "go", 13 Dec). Touch: `samples/demo-front-office.json`, `api/src/demo-front-office.ts`, `api/src/demo.ts` (passes the two extra services), the seed's suite `tests/check_ir2c_demo_front_office.ts`, `tests/check_pl2_golden.ts`, the module row file.

## Plan
1. **Step 1 (done, below):** a 7th lead with a `retainer` block (its conflict check's fixed id and Sample fee rows); the file names the template (`retainerTemplate`). Through the services as the firm's Owner in the firm's scope: `ConflictChecks.record` (NO_CONFLICT, fixed requestId), `Retainers.starter` + `uploadTemplate` (once, by name), `draft`, `send`; the stage move only after the send. Each step resumes on its own record; a refusal (an HTTP answer) is said in the result's `why` and the next lead is still seeded.
2. **Step 2 (next):** an 8th lead whose retainer is signed: the client and the representative consent and sign on the local stand-in rail (fake adapter), its webhook completes the request through `Signing.receive`, and `onSigningCompleted` wins the prospect (E_SIGNED). Started only after step 1 passed (it did).

## Done when; stop after 3 tries on any failing step
Done when: the golden copy's pipeline shows Retainer sent >= 1 and Won – client >= 1, and one prospect reads "Signed" (QA-1082).
* Step 1, Retainer sent >= 1: **pass** `tests/check_ir2c_demo_front_office.ts` "QA1082 pass (step 1)": the prospect is on Retainer sent, its one retainer Sent from "Standard retainer", after its NO_CONFLICT check, with one live signing request; `tests/check_pl2_golden.ts` "QA1082-WON-PROSPECT step 1: the pipeline shows Retainer sent >= 1". **fail** "QA1082 fail": with the template switched off by a person, the reset drafts no retainer and leaves the prospect on Engaged; switched on again, the next reset finishes it. A second reset changes nothing (now also retainers, templates, conflict checks, signing requests).
* Step 2, Won – client >= 1 and "Signed": tests to come in this PR.

Mutation: demo-front-office.ts the stage move without `sent &&` -> "QA1082 fail: with the template switched off ... leaves the prospect on Engaged" fails (exit 1)

## Checks
* `tsx --tsconfig api/tsconfig.json tests/check_ir2c_demo_front_office.ts 4431 xr_studio_rt_won` on a fresh isolated copy: 20 passed, 0 failed (exit 0).
* The mutation above: run on a fresh copy, caught (19 passed, 1 failed, exit 1), reverted.
* `npm run typecheck`: PASS, no new type errors (api 15 known, web 0).
* Still to run before review: `run-suites.sh --changed`, `graph.mjs --check`, `count-any.mjs`, `check_pl2_golden.ts`, a walk at 1440 px.

## Questions
None yet.

Duplicate check: searched BACKLOG*.md (only the QA1082-WON-PROSPECT row, line 2032), history/BACKLOG-done-*.md, open PRs (none on QA-1082, the demo seed or a won prospect), main's code at f573c2568 (no seeded retainer, conflict check or won prospect) and qa/BUGS.md; none.
Docs read: none (no new library API).
Cost: US$0 (no model call; live AI off; the fake signing adapter, no vendor call). Context share: about 35% of this session.
On the demo: after Demo › reset, Front office › Pipeline shows Priya Raman on "Retainer sent"; her page's retainer card reads Sent.
Card unchanged: the row's items are in `api/src/MODULE.demo.rows/QA1082-WON-PROSPECT.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKov5AZ3WEEF2SScpspv
