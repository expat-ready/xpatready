# qa after-merge — lane A, 2 Dec

Lane "qa A: walk each merge within 1 h", restarted on the new account after the 2 Dec midday switch. Cloud qa, Opus 5.5 medium, live AI off, US$0.
Main tested: f4ac6614f (holds #4592 at acceebf1f, #3861 at e3ebc9758; #4625 after them is records only). Isolated copies :4470-:4475 only, each stopped in its own command; :4400 not touched.
Split with qa D (PR #4629): lane A took the R1.* app merges; #4607 (tooling) is covered by #4631.

## Verdict
No regression from either merge. R1.97 and R1.95 stay without a verdict (P-606): their remaining parts have not merged.
* **#4592 R1.97 AUD-1c part 1** (tamper-evident audit chain, migration) — merged part works; **parts missing: AUD-1c part 2 (the 30-minute checker), AUD-2c (the locked bucket)**.
* **#3861 R1.95 PF-22v** (saved views and the custom-field filter) — merged part works underneath; **parts missing: PF-22s parts 4-5 (Settings › Custom fields, record panel, Views menu)**.

## Gate B (CI's scoring data, live AI off)
* Neither merge reaches a C<n.n> acceptance pack (`select-suites.mjs --packs` on each merge's diff): gate B has no row to score; CI's PR runs were green (ci 46825205571 for #4592, 46834737337 for #3861; packs job skipped by the P-371 memory as already judged).
* So the walks below are the merges' own checks and their nearest neighbours, on isolated copies of main f4ac6614f.

| Check | What it walks | Result |
|---|---|---|
| check_aud1c_chain.ts (copy :4470) | AUD-1c CH1-CH8: 1,000 lines from 20 writers chain with no gap; edit/delete detected; demo load and reset leave chains intact | 43/43, twice |
| check_pf22v_saved_views.ts (scratch DB) | PF-22v V1-V9: personal/shared views, 403/404 walls, firm walls, cf.* filter, dropped parts | 61/61, twice |
| journeys/j_8.ts (:4471) | R1.8 audit trail: one writer per action, insert-only, through API, DB and screen | 33/0 |
| journeys/j_88.ts (:4472) | R1.88 firm reads its own audit log: filter, export, other roles refused | 26/0 |
| check_aud4s_activity_log_browser.ts (:4473) | My account › Activity log in a browser, keyboard only, axe | 63/0 |
| check_aud1a_insert_only.ts (:4474) | AUD-1a insert-only, with AUD-1c's narrowed delete rule | 42/0 |
| journeys/j_95.ts (:4475) | R1.95 done-when, by screens with stand-ins | 13 PASS / 10 FAIL — see below |
| check_fo2_leads_prospects.ts | FO-2 lead lists (the lists PF-22v's filter joins) | 119/0 |
| check_fo2v_lead_visibility.ts | own versus all on leads | 14/0 |
| check_fo2p3_prospects.ts | pipeline list | 44/0 |

**J-95 in detail:** every step of parts 1-3 passes underneath (field stored SELECT+required; Agent refused 403; required blank refused 422 on the field; pipeline filtered by `cf.<key>` shows only the matching prospect; the Agent's view is theirs alone; Agent sharing refused 403 SHARE_NOT_ALLOWED; Owner's shared view listed for the Agent; archive without confirm 409 FIELD_IN_USE naming 1 record; archived, value kept; the view then reads "1 filter part no longer applies"). All 10 FAILs are screen steps J-95 names as part 4 or 5 (PF-22s, no PR yet) — the expected "parts missing" result, not a bug.

## Bugs
None new. 0 Blocker · 0 Critical · 0 Major · 0 Minor.

## Coverage
Not measured this round (c8 run not repeated for two partial, API-only parts; no verdict depends on it).

## Not tested
* Headed walk: no display in this cloud container; the J-95 / AUD-4s browser steps ran headless.
* Read-only main path on the shared demo (:4400, QA-13): no shared demo runs in this container.
* 400/1024/1440 px replays: no new screen merged (both parts are API/schema), so nothing new to size.
* Graph (`graph.mjs`) and decision-impact: left to qa D's tooling round.

## Questions for the tech lead
None.

## Suggestions
* *Later · Scaffolding:* when AUD-1c part 2 lands, J-8 or a J-97 should walk "a changed line is detected" end to end from the checker's alert, not only CH-level.

## Hand-over
Round done on main f4ac6614f (no app merge after it at 2 Dec ~15:2x IST). Retitling records PR #4634 and posting its summary comment were refused in this session, so I stopped there and did not try another way. Next: the next R1.* app merge to main.
