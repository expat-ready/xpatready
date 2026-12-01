# Rule register (as of **P-886**, 1 Dec 09:2x IST; earlier: `history/RULES-2026-12-01-0925-lead10.md`)

One line per rule: `ID | rule | enforced by | as of` (P-611, P-615); what each field and ID form means, word for word: `rules/register-legend.md`.

**Account facts:** `rules/tokens-money-account.md` (Enterprise Cloud; CI machines are not the constraint, A389).

**Retired and moved rows** (B193 part 5; P-312, P-611c, P-641 since): `rules/merged-and-retired-2026-11-16.md`; struck parts of live rows: `rules/struck-2026-11-30.md`. More: `rules/register-legend.md`.

## Goal and order (detail: `rules/goal-and-order.md`)
| ID | Rule | Enforced by | As of |
|---|---|---|---|
| G-847 | Lab only until 08:00 IST 30 Nov, then product with honesty checks and daily tracking; word for word in `rules/goal-and-order.md` › G-847 line (moved 30 Nov, size wall). | prose (STATE) | P-869, 30 Nov |
| P-881 | Rule budget 15; no new custom script (DECISIONS) | prose | 1 Dec |
| P-882 | Founder desk, Lead, Enforcer; 15 Works/day (DECISIONS) | prose | 1 Dec |
| P-883 | Desk, Enforcer alive; drill | script: enforcer.sh C07/C08 (#4488, scheduled task enforcer-30min) | 1 Dec |
| P-884 | Cap 14, wave 3 | script: waves.py | 1 Dec |
| P-885 | Builders mark ready, re-run own tests | prose (judgement: settings allow lines until the drift check in enforcement sprint (b) #4503 lands) | 1 Dec |
| P-886 | Sent statement always whole | prose (judgement: a product rule; the statement-fix row's tests prove it, row owed A534) | 1 Dec |
| G-873 | Product first at stretch pace: one lab lane (G-9) plus L2 for 24 h, scheduling in code (G-10), ~23 lanes … (full row: `rules/goal-and-order.md`, 1 Dec) | prose (judgement: a planning goal; STATE product line A498 #4381, G-9 and G-10 owed) | P-870 to P-874, 30 Nov |
| IDX-31 | P-875-P-878 stand: `rules/tech-lead.md` › IDX-31. | prose | 30 Nov |
| IDX-30 | P-850, P-851, P-854-P-859, P-867 (size exception #4301) in DECISIONS; text: `rules/goal-and-order.md`. | prose | 28 Nov |
| G-848 | Word for word in `rules/goal-and-order.md` › G-848 line (moved 29 Nov, size wall). | CI: queue-gate.sh (owed, lab-automation) | P-848, 27 Nov |
| G-849 | Word for word in `rules/goal-and-order.md` › G-849 line (moved 29 Nov, size wall). | CI: Claude Approvals check, observe mode (.claude/approvals.yml on main; enforcement owed, audit item 1) | P-849, 27 Nov |
| IDX-1 | Milestone plans stand as recorded (M3 done 29/29 10 Nov; the Bake; the Chrome extension, 40 sessions); the decision list is word for word in `rules/goal-and-order.md` › Index lists. | prose | 12 Nov |
| IDX-27 | IDX-15, IDX-23 and P-690 stand, word for word in `rules/tech-lead.md` › IDX-27. | prose | 25 Nov |
| P-728 | Word for word in `rules/goal-and-order.md` › P-728 line (moved 29 Nov, size wall). | prose | 19 Nov |
| IDX-18 | Factory and finish-by-capability rows P-724, P-719 stand: word for word in `rules/goal-and-order.md` › Moved 20 Nov. | prose | 20 Nov |
| P-418 | Pick order each check: red main, merged work awaiting qa, blockers, Partials, drafted, new. Full row: `rules/tech-lead.md`. | prose | P-612 |
| P-462 | Word for word in `rules/goal-and-order.md` › P-462 line (moved 29 Nov, size wall). | hook: lane-preflight.sh --hook (part: Mac caps) | 11 Nov |
| P-468 | Word for word in `rules/goal-and-order.md` › P-468 line (moved 29 Nov, size wall). | prose | 11 Nov |
| P-464 | Word for word in `rules/goal-and-order.md` › P-464 line (moved 29 Nov, size wall). | prose | 11 Nov |
| P-470 | The XFA code is ours: small fixes in PATCHES.md, extended only where our pathways use the form; never read the ER v2 repository. | prose | 11 Nov |
| P-473 | UX style: calm work app, plain second-person client questions with "Why we ask", quiet surfaces, no motion library. | prose | 11 Nov |
| IDX-2 | One-time or standing process directions (with P-508, P-512, P-514, P-547, P-566, P-580, P-583, P-589, P-592); the list and rows word for word in `rules/goal-and-order.md` › Index lists. | prose | 16 Nov |
| P-558 | Word for word in `rules/goal-and-order.md` › P-558 line (moved 29 Nov, size wall). | prose | 13 Nov |
| IDX-5 | Product and Release 1 scope rulings stand as recorded (+P-698, P-700 to P-702, P-704); list in `rules/goal-and-order.md`. | prose | 15 Nov |
| IDX-4 | Product rulings stand in their DECISIONS rows (read one when its capability is touched); the decision list is word for word in `rules/goal-and-order.md` › Index lists. | prose | 14 Nov |
| P-488 | Gate B on a PR runs the REGRESSION-HELD checkpoint packs; records never claim Works that an open Major contradicts. | CI: ci.yml gate B (part) | 12 Nov |
| F-12Nov | Every change is judged on value against cost; no over-engineering; never compromise compliance, money or quality (founder, 12 Nov). | prose | 12 Nov |
| P-500 | Word for word in `rules/tech-lead.md` › P-500 line (moved 27 Nov). | script: cockpit-data.py (part: board numbers carry source and class, P-596) | 27 Nov |
| P-501 | lead-watch and flow-watch count only app-code PRs (by files) and Works across M2, M3, M4 and T. | script: lead-watch.sh, flow-watch.sh, app-code-prs.sh | 12 Nov |
| P-502 | Word for word in `rules/goal-and-order.md` › P-502 line (moved 29 Nov, size wall). | prose | 12 Nov |
| P-503 | Lead reports carry decided (up to five), doing (3-4) and the one thing needing the founder; planners' documents are challenged first. | prose | 12 Nov |
| P-504 | The repository is public: no specifics of the team's app in git; a classifier refusal is never routed around. | prose | 12 Nov |
| P-505 | A PR that once carried team-app detail never merges: its final files land as one clean commit on a fresh branch. | prose | 12 Nov |
| P-521 | The Lead orchestrates; only the Lead writes records; big desk items get a fresh Opus reviewer's verdict. | hook: stop-check.sh (part: lane edits to records) | 13 Nov |
| P-530 | Founder blockers are pushed: a red "Waiting on the founder" line atop STATE, a push notification, re-sent each check after 30 min. | prose | 13 Nov |
| P-532 | Word for word in `rules/goal-and-order.md` › P-532 line (moved 29 Nov, size wall). | script: handover.sh (part) | 13 Nov |
| P-542 | No product row waits on pipeline, tooling or integration work. Suspended by P-864 until the 04:00 IST 30 Nov restart (P-865; LR-155 R14). | prose | 13 Nov |
| P-551 | No new account, key or purchase by anyone but the founder; named people for on call, support and breach before the first customer. | prose | 13 Nov |
| P-553 | Launch on our own build; open-source parts only through STANDARDS §1 (P-563 stands). | prose | 13 Nov |
| P-565 | Vendor facts from public sources; a working session past about half its context is replaced after a written hand-over. | prose | 14 Nov |
| P-576 | Order of work: critical features, then builder speed (contracts, ports with fakes, schema first); never two lanes on one busy file. | prose | 14 Nov |
| P-582 | Every item left out of the first build is a BACKLOG X-row, added in the same change. | prose | 14 Nov |
| P-587 | From public repositories only gold-class code, judged at the STANDARDS §1 gate. | prose | 14 Nov |
| P-593 | The board is the one door with a Library of masters; full row `rules/tech-lead.md`. | script: library-freshness.py (part: a master behind its feeds is listed) | 14 Nov |
| IDX-13 | (P-595 every R1 row has a Source:; P-596 board numbers carry source, sha, time) stand: word for word in `rules/goal-and-order.md`. | script: cockpit-data.py | 19 Nov |
| IDX-12 | (~~P-597 desk on Fable~~, retired 29 Nov by P-788, LR-155 R6; P-599 two ready rows per lane; P-613 Plan C lanes; P-614 target kept, same measures) stand: word for word in `rules/goal-and-order.md`. | prose | 19 Nov |
| P-600 | Schema rows run in parallel, each with its own file and migration folder, additive, a later stamp; the Lead reads the migration before the label (P-601). | prose | 14 Nov |
| P-604 | Builders and qa read only the requirement text trace-requirements.py --brief prints. | prose | 15 Nov |
| P-605 | Opus 5.5 is the working model; no model switch mid-session. Part retired 29 Nov (LR-155 R6): Fable overruled by P-788. | hook: agent-model-guard.sh --hook (part; `rules/tokens-money-account.md`) | 15 Nov |
| P-606 | Finish whole: Done when names its test; no new capability while one has parts missing. Full row: `rules/goal-and-order.md`. | CI: pr-rules (part) | 15 Nov |
| P-607 | Trust never negative; fail-closed audit; support sessions read-only; no guessing, times only from the clock (A73). | prose | 15 Nov |
| P-610 | Word for word in `rules/tech-lead.md` › P-610 line (moved 27 Nov). | CI: pr-rules pr-size.sh (part: 800 changed lines; not yet a required check) | 27 Nov |
| P-611a | Each Lead rule has a script, hook or CI enforcer where one can be written; this register names it. | script: check-docs.sh (register field; test check-rule-register.sh) | 15 Nov |
| P-611b | Word for word in `rules/goal-and-order.md` › P-611b line (moved 29 Nov, size wall). | script: items.py | 15 Nov |
| P-609 | Release 1 = all 110 together (P-842), 12 Dec, aim 6-7 Dec (P-815); re-decide 1 Dec if under 72 proven. | prose | 24 Nov |
| P-820 | Nearest Partials first; Not-built only where a Partial needs it. | prose | 25 Nov |
| P-821 | Outside accounts in one sitting; the founder types every key; test mode, US$0. | prose | 25 Nov |
| IDX-28 | 25 Nov rows P-824 to P-838, P-842 (pipeline first, OS-PM lane, plan no limit, P-822 blocks, switch at 95-96%, self-checking builders, Partial %; P-842 nine more R1 rows, 110) stand in DECISIONS. | prose | 25 Nov |
| P-615 | Word for word in `rules/goal-and-order.md` › P-615 line (moved 29 Nov, size wall). | script: check-docs.sh (part: register, 25 KB) | 15 Nov |
| IDX-11 | (P-608: model and effort at every start) stands: word for word in `rules/goal-and-order.md`; P-725 overrides it for the new account's Lead. | hook: lane-preflight.sh | 19 Nov |
| P-557 | Always committed, always resumable: push every step; STATE says what is true, in flight and next (AGENTS rule 10). | prose | 13 Nov |
| P-694 | A hand-recorded payment's reversal may take trust below zero, shown red (supersedes P-607 (1)); no other outflow does. | prose (R1.58) | 18 Nov |

## When a capability counts as Works (detail: `rules/works.md`)
| ID | Rule | Enforced by | As of |
|---|---|---|---|
| P-339 | Word for word in `rules/tech-lead.md` › P-339 line (moved 27 Nov). | CI: ci.yml gate B (part) | 27 Nov |
| P-348c | Gate A: qa walks the capability by screens to the next one's first step. | prose (qa skill) | P-612 |
| P-317 | Word for word in `rules/works.md` › P-317 line (moved 29 Nov, size wall). | CI: ci.yml gate B (gate-b.mjs) | P-612 |
| P-442 | Adobe Validate proves Paper PDF copies only; a capability with no PDF is never held on it. | prose | P-612 |
| P-305 | An open Major or Critical keeps a capability Partial. | CI: ci.yml gate B (part) | P-612 |
| P-405 | A run with no pack, no server or only the fixture is Not tested; a WAIT or HELD line is never green (P-334 (6)). | prose (qa skill) | P-612 |
| P-439 | Retired 29 Nov (LR-155 R15): overruled by comment-run.yml lines 1-3, cloud lanes start runs by comment. | prose | P-612 |
| P-312a | Live AI tokens and write tokens are never widened for lanes (P-387). | CI: check-write-token.sh (part) | P-612 |

## Builders and qa (detail: `rules/builders-and-qa.md`)
| ID | Rule | Enforced by | As of |
|---|---|---|---|
| P-278 | One row per session and per PR, fresh branch from origin/main, one session per branch (P-436 (2)). | script: lane.sh (part: binding) | P-612 |
| P-526 | No duplicates: a duplicate check before shaping and building, one `Duplicate check:` line in row and PR. | CI: pr-rules brief-check.sh (part: the "Duplicate check:" line; not yet a required check) | 13 Nov |
| P-526b | Rows name what they touch and wait on; overlapping touch lists never run at once. | prose | 13 Nov |
| P-526c | No ruling lives only in an unmerged PR: records PRs over 24 h are merged or closed. | prose | 13 Nov |
| P-337 | A lane ends when its PR is labelled; a warm lane may take one more row it knows (P-341). | prose | P-612 |
| P-438b | One builder at a time on prisma/schema.prisma and api/src/case-prepare.ts; the Lead names the holder in STATE. | prose | P-612 |
| P-270 | Merge main in only on a conflict; a PR that has merged main three times lands next (P-436 (1)). | prose | P-612 |
| P-303 | Reviews on Opus: reviewer always; breaker only for money, schema, permissions or a new screen (P-278). | hook: agent-model-guard.sh --hook (part; `rules/tokens-money-account.md`) | P-612 |
| P-277 | Word for word in `rules/builders-and-qa.md` › P-277 line (moved 29 Nov, size wall). | prose | P-612 |
| P-385 | Label only on `Reviewer: Approve <exact head sha>` and green CI. Full row: `rules/builders-and-qa.md`. | CI: label-guard.yml | P-612 |
| LR-138 | An app-code PR names under "Done when" one `Mutation: <rule removed> -> <test> fails … (full: `rules/goal-and-order.md`) | CI: pr-rules mutation-check.py | 29 Nov |
| P-352 | New screens: a walk by screens before the first review and a best-in-class section in the concept (P-392). | prose | P-612 |
| P-319 | No combination key, form number or program-specific branch in engine code (P-425). | prose (slice guards retired 8 Nov) | P-612 |
| P-348d | A mutating route a pack's set-up calls needs a caller in web/src or an allow-list line. | CI: route-has-screen.mjs | P-612 |
| QA-221 | Each form's own official words decide who fills it and what it asks (ruling, 4 Nov). | prose | 4 Nov |
| P-335 | No multi-tenant work in the reference-app code, except the PF-* and FO-* modules (P-357, P-559); POC code held to production grade. | prose | P-612 |
| P-251 | Held parts are listed in STATE, nobody builds them (P-265, P-284, P-316); EE police and medical block is the one hard stop besides Validate (P-172, P-315). | prose | P-612 |
| P-293b | Word for word in `rules/builders-and-qa.md` › P-293b line (moved 29 Nov, size wall). | script: current-lead.sh, check-docs.sh (part: one current_lead line) | P-612 |
| P-314 | Builders never edit STATE.md, RULES.md, DECISIONS.md, BACKLOG.md; qa alone edits qa/CAPABILITIES.md and qa/BUGS.md. | hook: stop-check.sh (Stop) | P-612 |
| P-434b | qa: one row per lane in parallel, packs on GitHub's machines, gate A by screens. | prose | P-612 |
| P-175 | Live AI off and US$0 in every lane; never press a priced button. | script: p2/ledger.ts, launcher live off by default (part) | P-612 |

## The tech lead (detail: `rules/tech-lead.md`)
| ID | Rule | Enforced by | As of |
|---|---|---|---|
| P-478 | Every report opens with "Needs you" then "Decide when you can"; every founder action is also a card; any spend is red with US$. | prose | P-612 |
| P-591 | One cockpit from script data, refreshed each check; full row `rules/tech-lead.md`. | script: cockpit-data.py; CI: cockpit-tests.yml (part: data) | 14 Nov |
| P-486 | Word for word in `rules/tech-lead.md` › P-486 line (moved 29 Nov, size wall). | prose | 11 Nov |
| P-486b | Lane briefs: context limit ~400k tokens; confirm the sent bubble; sessions are not started over Remote Control. | prose | 11 Nov |
| P-384 | The founder gives product direction only; the Lead owns the pipeline, paid runs included. | hook: merge-guard.sh (part: only the Lead copy merges, closes or reviews) | 7 Nov |
| P-402 | Standing approvals (label, records PRs, requeue, retarget); full row `rules/tech-lead.md`. | hook: merge-guard.sh (part: only the Lead copy merges) | P-612 |
| P-423 | The Lead reads the diff before labelling money, permissions, schema, a migration, .github/ or .mergify.yml (P-823 relaxes). | prose | P-823 |
| P-823 | Additive migration, money, public-route PRs auto-labelled after Approve + green ci; Lead reads after. | CI: queue-gate (owed, OS-3) | 25 Nov |
| P-294 | Product questions that decisions, canada.ca or best practice settle are ruled by the Lead and recorded. | prose | P-612 |
| P-390 | Preference questions go to the founder one at a time with a recommendation, listed in STATE; while away, proceed when reversible. | prose | P-612 |
| P-254 | Impact on time, cost and quality is stated before recording a choice. | prose | P-612 |
| P-170 | Immigration values only from official sources with page, quote and date (AGENTS rule 4). | prose | P-612 |
| F-6Nov | Checks every 30 min, prompt exactly `run lead-watch; read STATE Start here`. Full row: `rules/tech-lead.md`. | hook: lead-check-guard.sh | 6 Nov |
| P-339b | Each check reads the app view and every lane and acts at once on a stalled lane (P-381, P-420); a lane counts only after a push (P-326). | script: lead-watch.sh (part) | P-612 |
| P-338 | Every report: Works, merged, blocked, next three with IST times, on time or late and why; hourly to the founder (P-434). | prose | P-612 |
| P-348e | Word for word in `rules/tech-lead.md` › P-348e line (moved 29 Nov, size wall). | hook: lane-preflight.sh --hook (part: Mac disk, load, copy cap) | P-612 |
| P-286 | standby Leads; numbering in series 2 (P-433). Part retired 29 Nov (LR-155 R1): the count of two; STATE keeps one standby. | prose | P-612 |
| P-388 | No prompt-waiting call while the founder is away; no hand-over with an in-process subagent running (P-409). | prose | P-612 |
| F-7Nov | Never run guard or test suites in the main copy: use a scratch clone. | prose | 7 Nov |
| P-363 | Retired 29 Nov (LR-155 R17): overruled by the gh.sh fallback (tools/gh.sh); LR-060 plans one allow-list door. | prose | P-612 |
| P-387 | settings.json stays as on main; only the founder widens permissions; full row `rules/tech-lead.md`. | hook: stop-check.sh (part: lane edits); sandbox denies settings writes | 7 Nov |
| P-302 | Times only from `TZ=Asia/Kolkata date`. | prose (check-docs.sh warns on STATE times, never fails) | P-612 |
| P-336 | Records by the Lead alone; STATE ≤ 12 KB; DECISIONS appended. Full row: `rules/tech-lead.md`. | script: check-docs.sh | P-612 |
| P-440 | This page is refreshed at every hand-over and lags DECISIONS by at most 3 rows. | script: check-docs.sh (RULES LAG; test check-rules-lag.sh) | 9 Nov |
| P-371 | Never cancel a CI run; re-run the failed part alone (P-384); product code only through the queue; check fixes may land ahead on green (P-214). | prose | P-612 |
| P-618 | Word for word in `rules/tech-lead.md` › P-618 line (moved 29 Nov, size wall). | script: outside-deps-watch.py | 15 Nov |
| IDX-29 | Rows P-635, P-673, P-674, P-680, P-682 stand: word for word in `rules/tech-lead.md` › IDX-29. | prose | 25 Nov |
| P-622 | Word for word in `rules/tech-lead.md` › P-622 line (moved 29 Nov, size wall). | prose (B193, B194) | 16 Nov |
| P-623 | WIP limits per group and who orders qa's queue: row in `rules/tech-lead.md` › Moved 19 Nov. | prose (B193, B194) | 16 Nov |
| P-628 | While the founder is away the Lead decides product questions, records each ruling and its reason for his review. | prose | 16 Nov |
| P-632 | A needed tool that is off goes to the founder at once with the best fix, never a workaround (`design/required-tools.md`). | prose (B198) | 16 Nov |
| P-636 | Board words Planned, Built, Proven (+ In progress); only Proven counts as delivered; Refresh on demand. | script: cockpit-data.py (part) | 16 Nov |
| P-637 | Word for word in `rules/tech-lead.md` › P-637 line (moved 29 Nov, size wall). | CI: queue-gate.sh label (part) | 16 Nov |
| P-639 | The board and the Lead's check verify each other. Full row: `rules/tech-lead.md`. | prose (part script; see full row) | 16 Nov |
| P-644 | Build 10, prove 10 R1 rows a day (floor 7/7); who leads what: row in `rules/tech-lead.md` › Moved 19 Nov. | prose (plan in design/) | 16 Nov |
| P-646 | Jam alarms each check; drafts until Approve; act unasked: row in `rules/tech-lead.md` › Moved 19 Nov. | script: lead-watch.sh (1b, 2b) | 16 Nov |
| P-647 | Each check reads claude.ai/code statuses and acts on waiting lanes; no lane waits on a network change. | prose (built-in browser script) | 16 Nov |
| P-651 | (with P-648, P-649) full tests once, in the merge queue. Part retired 29 Nov (LR-155 R15): the Namespace trial ended; P-822 adds pr-suites before the label. | prose | 17 Nov |
| IDX-7 | Dated rulings (P-616, P-619, P-620, P-621 and the rest) stand as recorded; the list word for word in `rules/goal-and-order.md`. | prose | 15 Nov |
| IDX-10 | Rows (IDX-6 one-time exceptions, P-617 and others; P-539 public repo, private strategy) stand: word for word in `rules/goal-and-order.md` (Lead 87, 19 Nov). | prose | 19 Nov |
| IDX-8 | Org move rows (P-657, P-660, P-661, P-662) stand as recorded; word for word in `rules/tech-lead.md` › Org move (moved 17 Nov by Lead 77). | prose | 17 Nov |
| P-663 | Ramp targets by date and the stop on new rows while the queue is slow: row in `rules/tech-lead.md` › Moved 19 Nov. | prose | 17 Nov |
| P-678 | Word for word in `rules/tech-lead.md` › P-678 line (moved 29 Nov, size wall). | script: private-sync.sh | 17 Nov |
| P-683 | Approve on the branch first, then open the PR non-draft. Full row: `rules/builders-and-qa.md`. | prose | 17 Nov |
| P-685 | Old drafts with a matching Approve: the Lead runs `tools/pr-ready.sh`, never the founder. | script: tools/pr-ready.sh | 17 Nov |
| P-686 | Records PRs skip the 800-line limit; tooling rows exempt; IDX-moved rules count (#2086). | script: pr-size.sh, decision-impact.sh, check-docs.sh | 17 Nov |
| P-691 | Word for word in `rules/tech-lead.md` › P-691 line (moved 29 Nov, size wall). | prose (ruleset bypass; library/engineering-change-log.md) | 17 Nov |
| P-699 | Agents build, review, test and label; when a tool path is stuck, the Lead does the step in the signed-in browser (safety rules still apply). | prose | 18 Nov |
| IDX-9 | Row word for word in `rules/tech-lead.md` › IDX-9. | prose | 19 Nov |
| P-731 | Word for word in `rules/tech-lead.md` › P-731 line (moved 29 Nov, size wall). | CI: label-guard (CI-PRE, owed) | 19 Nov |
| P-822 | `pr-suites` green before the label (partly reverses P-651 (2)). | CI: queue-gate (owed, OS-3) | 25 Nov |
| P-733 | Word for word in `rules/tech-lead.md` › P-733 line (moved 29 Nov, size wall). | CI: walks.yml (ENF-733), #2233; prose | 19 Nov |
| P-734 | Daily number Proven; focus-list brief guard: `rules/tech-lead.md` › P-734. | script: check-focus-list.sh (#2254) | 19 Nov |
| IDX-14 | Product rulings P-735, P-736, P-737, P-741 stand: row word for word in `rules/tech-lead.md` › IDX-14. | prose | 19 Nov |
| IDX-17 | Test-run rows P-742, ~~P-743 (`FULL_RUN_FROM` to 22 Nov 20:00 IST),~~ P-744 (B203 now): word for word in … (full row: `rules/goal-and-order.md`, 1 Dec) | CI: queue-gate.sh FULL_FROM; script: records-only.sh | 20 Nov |
| IDX-19 | 20 Nov rows P-739, P-740, P-745 to P-748: row word for word in `rules/tech-lead.md` › IDX-19. | script: B204 waves check | 20 Nov |
| IDX-20 | 20 Nov rows P-749 to P-756 stand: list word for word in `rules/tech-lead.md` › IDX-20 row. | script: lead-pr.sh | 20 Nov |
| IDX-21 | 20 Nov P-757 to P-765 stand: row word for word in `rules/tech-lead.md` › IDX-21. | script: lead-watch.sh (part), check-docs.sh lock; hook: founder-click-guard | 20 Nov |
| IDX-25 | P-782-P-815 stand: `rules/tech-lead.md` › IDX-25. | script: human-sample.py (ENF-782b) | 22 Nov |
| IDX-26 | P-816 to P-819 stand in their DECISIONS rows. | prose | 25 Nov |
| P-738 | Word for word in `rules/tech-lead.md` › P-738 line (moved 29 Nov, size wall). | script: flow-constraint.py (ENF-738) | 19 Nov |

## Tokens, money, account (detail: `rules/tokens-money-account.md`)
| ID | Rule | Enforced by | As of |
|---|---|---|---|
| P-446 | Word for word in `rules/tokens-money-account.md` › P-446 line (moved 29 Nov, size wall). | prose (lead skill) | 9 Nov |
| P-446f | Context by session type: builders end with the row (split before ~400k), qa ~300k, reviewers fresh (~150k); nobody reaches auto-compact. | prose | 9 Nov |
| P-440b | The start read is this page plus the newer DECISIONS rows; never re-read big files on a check (P-372 (3)). | script: check-docs.sh (part: 25 KB, lag) | 15 Nov |
| P-440c | No raw dumps into a Lead's context: filter every tool output. | prose | 9 Nov |
| P-440d | Burn watch every check; over 3%/h twice in a row: end idle sessions, hand over any over 250k, tell the founder. | prose (usage-log.sh logs only) | 9 Nov |
| P-445b | Unused connectors stay off. | prose | 11 Nov |
| P-175b | Live AI is off on every copy; a live call only as a paid run the Lead approved, from a Terminal tab. | script: STUDIO_*_LIVE off by default in api/src (part) | P-612 |
| P-295 | Day cap US$30, US$50 on 9 Nov (P-309, P-429, P-434); the Lead approves inside it, the founder above. | script: p2/ledger.ts (part: reserve before the call) | 9 Nov |
| P-295b | Word for word in `rules/tokens-money-account.md` › P-295b line (moved 29 Nov, size wall). | script: p2/ledger.ts (part) | P-612 |
| P-377 | Live runs from a Terminal tab (sandbox network); a paid run on the data Works counts on, never fixture-only. | prose | 9 Nov |
| P-461 | Use the plan to its limit (P-344; P-431 replaced); the weekly meter is not a stop line; at 98% tell the founder; lanes push after every step (P-458). | prose | 11 Nov |
| P-845 | Word for word in `rules/tech-lead.md` › P-845 line (moved 27 Nov). | prose | 27 Nov |
| P-458 | On an account switch: get_usage first, then `RESUME-ON-NEW-ACCOUNT.md`. | prose | 11 Nov |

## The compass (P-312)
Word for word in `rules/tech-lead.md` (judged daily from tools, never from prose).

## Prose-only rows: G-4 candidates (P-611)
The list, word for word: `rules/prose-only-g4-candidates.md`. Each prose row's outcome (check, merge, retire) and the check queue by breaks: `design/rule-triage-2026-11-16.md` (16 Nov).
