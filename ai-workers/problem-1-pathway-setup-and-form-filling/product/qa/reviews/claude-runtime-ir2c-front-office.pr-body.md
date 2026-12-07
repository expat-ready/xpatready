runtime: IR-2c — the demo reset writes the Sample firm's front office once: six leads, five prospects over four stages with values, services, phones and an identity check

**IR-2c (Lead 44 on #5580; investor-ready audit #5503 section 5 fix 2, split from IR-2), runtime lane, second track.** No schema, no migration, no shared contract changed; `api/src/demo.ts` gains one private method and two calls. Live AI off, US$0. The PR stays unlabelled; the Lead labels it (second track).

## Explainer
What changed: after Demo › Reset (and the configured load), the Sample firm's Pipeline is no longer empty. It has six leads with phones and an "interested in" service, five of them prospects spread over Engaged, Qualified, Consult and Fees discussed, each with a value in CAD, and one identity check recorded on the Fees-discussed prospect's person. Names are plain ("Amara Okafor"), with no "(Sample)" suffix: every value is Sample per AGENTS rule 4, and IR-2a's per-page ribbon says so.
Why: the investor-ready audit found "Not assessed", "No values" on every Pipeline column and an orange "No identity check is recorded" banner on the demo's prospect (#5503 screens 4-6).
What could break: (1) every demo reset and configured load now runs about 25 front-office service calls (about 1 s on a copy); a failure is logged (`demo_front_office_failed`) and never stops the reset. (2) A test that expects the Sample firm to have no leads or prospects after a reset would now see six leads. None of the suites run below does; the full check runs the rest. (3) The seed writes audit lines and module events as the Owner (`staff:<id>`), the same lines a person's change writes. It writes no bypass line, so AUD-1a's one-bypass-line-per-firm count is unchanged.

## What and why
* `samples/demo-front-office.json` (data): the firm key, the Owner (`user-R`), five service names, six leads with fixed `requestId`s; one lead carries an identity check with a fixed `requestId` (the check's id). Made-up people (example.com, 555 numbers), made-up fees.
* `api/src/demo-front-office.ts`: `seedDemoFrontOffice` runs in the firm's own scope (`withFirm`), never on a bypass use, as the Owner's staff context (their roles' permission keys, as the guard gives them). It calls the front office's own services: `Leads.add`, `Prospects.engage`, `Prospects.move` (cause PERSON), `ProspectEdit.value`, `IdentityChecks.record`. Only the services list has no writer except FO-1a's seed, so it is written directly by label, as FO-1a writes it (`created_by = seed:IR-2c`).
* **Once per firm (Lead 44's condition):** a lead whose fixed `requestId` already has its arrival receipt is skipped whole. A service already on file by label is left as it is. So a second reset changes nothing, and a person's later change (a value, a stage, a service switched off) stays. The reset still never deletes front-office rows (unchanged).
* `api/src/demo.ts`: `Demo.frontOffice(where)`, called after the configured load's Sample-firm seed and at the end of the reset (after the Sample firm settings are reset). It resolves the four services by class through `ModuleRef`, as the checkpoint steps do, and does nothing in a production configuration (`sampleSeedDecision`, as `seedSampleFirmsAsDemo`). `seedDemoFrontOfficeSafely` never throws.
* Module card: `api/src/MODULE.demo.rows/IR-2c.md` (entry points, tables, test).

## Plan
1. Read the front office's services and the demo reset (done). 2. Data file and seed (done). 3. Pass and fail checks, mutation (done). 4. Nearest suites on isolated copies. 5. Walk at 1440 px. 6. Opus reviewer on the exact head (no breaker: no new screen, no permission, money or schema change).

## Done when; stop after 3 tries on any step
* **IR-2c pass:** after a reset, the Owner's `GET /api/front-office/prospects` lists 5 prospects, each with a value, over 4 stages; 6 leads each have a readable phone and a service; no prospect, person or service name carries "(Sample)"; the identity check is recorded (`GET people/:id/identity-checks`); a second reset changes no count (leads, people, prospects, stage moves, services, checks, module events, staff audit lines). Test: `tests/check_ir2c_demo_front_office.ts`, checks "IR-2c pass: …".
* **IR-2c fail:** a person's later value and a switched-off service are kept by the next reset, and the Sample solo firm gets nothing. Same test, checks "IR-2c fail: …".

Mutation: demo-front-office.ts the "lead already on file is skipped" rule removed (`&& false`) -> check_ir2c_demo_front_office.ts "IR-2c pass: a second reset changes nothing" fails (5 prospects became 10; exit 1)

## Checks and results (on dddc0d34a; in progress)
* `tests/check_ir2c_demo_front_office.ts` on an isolated copy (rt ir2c, :4431, local sign-in): 12 passed, 0 failed, exit 0. Mutation on its own fresh copy (ir2cm, :4432): 11 passed, 1 failed, exit 1; restored.
* Nearest suites by their usage lines (`run-suites.sh --only`, isolated copies, live AI off): bk12 sample case 34/34, csw1 firm id 47/47, csw3 firm scope 160/160, demo-link 10/10, demo-link seed 10/10, demo-off 12/12, ir2c 12/12; all exit 0.
* **check_aud1a_insert_only.ts failed first**, for a real reason: its DW3 check says a reset adds only its own `platform.bypass` lines, and a firm's *first* reset now also writes the seed's lines (6 `lead.created`, 10 `lead.engaged`, 3 `prospect.stage_moved`, 5 `prospect.value_set`, 1 `identity.checked`, as the Owner). The test now runs one reset before its load (commented, IR-2c), so DW3 holds for every reset after a firm's first: 42 passed, 0 failed, exit 0. See Question 1.
* `run-suites.sh --changed origin/main..HEAD --list` selects 752 suites (`demo.ts` is read by most), in effect ALL; per `/next` §4 only the nearest suites ran here (above); the PR's check runs the rest.
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413 (no rise). eslint clean on the three changed code files; `tsc -p api/tsconfig.check.json`: no error in them.
* `module-cards.py pr`: FAIL only on `MODULE.cases.md: 41 lines, over 40`, which is the same on origin/main (8612127a8); this PR does not touch that card. Pre-existing.
* Walk at 1440 px on a fresh copy (ir2cw, :4434), as the Owner after a reset: Pipeline shows five cards over Engaged (2), Qualified, Consult and Fees discussed, "Open prospects by value: CAD 14,850"; Leads › Mine lists the six; Daniel Haddad's prospect shows CAD 4,500 and no "No identity check is recorded" banner; 0 page errors; exit 0. Seen and left for IR-2b: the owner reads "Representative (Sample)" on every card (staff names are IR-2b's); the seeded leads sit under Mine, not Unassigned leads (the Owner owns them, as a hand-added lead is the adder's, AG-2-4 rule 8).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("demo-front-office", "front office seed", "IR-2"), open PRs (#5579/#5589 IR-6 and #5572 DEMO-MENU are other rows), main's code (`seedSampleFirmsFrontOffice` seeds only stages, reasons and the web form; `booking-seed.ts` only the consultation type) and qa/BUGS.md; none. Row IR-2c is not yet in main's BACKLOG.md; built from Lead 44's answer on #5580.
Docs read: none (no new library API; Nest `ModuleRef.get(…, { strict: false })` is already used by demo.ts's checkpoint context)
Card unchanged: no; `MODULE.demo.rows/IR-2c.md` adds the entry points, tables and test (frozen lines untouched).
Reviewer: round 1 (Opus, screen-reviewer) running on dddc0d34a; its verdict line is staged here for the Lead when it ends (P-911).

On the demo: on :4400, Demo › Reset, then sign in as the Sample firm's Owner and open Pipeline: five cards over Engaged, Qualified, Consult and Fees discussed with values (CAD 1,800 to 4,500); Leads shows six, each "Interested in" a service; open Daniel Haddad's prospect: an identity check is recorded.
Cost: US$0.

## Questions (also as 'Question for the tech lead' PR comments)
1. **Question for the tech lead: the seed's audit lines name the Sample Owner as the actor (`staff:<Owner id>`), because the services write `actorOf(ctx)`; is that acceptable for the Sample firm's demo data?** Recommendation: yes, keep it. These are Sample people in a Sample firm, written once, and going through the services keeps every rule and event they apply. The alternative is a seed actor (`seed:IR-2c`), which would mean writing rows past the services or adding an actor option to four services, outside this row. AUD-1a's test now states the first-reset exception (above).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKot7GFxymXbGt1MFWv1
