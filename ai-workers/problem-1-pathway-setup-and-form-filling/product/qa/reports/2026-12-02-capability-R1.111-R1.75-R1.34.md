# qa capability R1.111 · R1.75 · R1.34 — 2 Dec 2026 (qa lane A)

Asked by: the founder ("go full power", 12:0x IST 2 Dec), routed by Lead 18. Cloud qa, Opus 5.5 medium. Tested main
**e298580f5** (tree f8cf38415). Isolated copies only (:4471 j_111, :4472 probe, :4473 qa walk), each started and stopped in
the same command; live AI off; US$0. :4400 never touched (no shared demo reachable from the cloud).

## Verdict

| Row | Status | One line |
|---|---|---|
| R1.111 statement and period exports | **Works** (was Partial) | The only gap, j_111 (P-700), merged in #4575; its recorded walk is green on GitHub and here twice; packs green on main's head tree |
| R1.75 Tasks | **Partial**: parts missing PF-29e, PF-29f | API is solid (packs + qa probe 14/14 twice); no screen and no handover, so a person cannot use it |
| R1.34 one person's export | **Partial**: parts missing PF-26s, CS-X1, client-money and front-office.services exporters, PF-26u | Closed by design in the running app: every route answers 503 "Not available yet" until all six required modules register |

R1.75 and R1.34 are "parts missing" under P-606: the Partial status records what is merged, not a verdict on the whole row.

## R1.111 — Works (P-339)

* **Recorded walk (gate A, P-700):** walks.yml run [46804986899](https://github.com/expat-ready/xpatready/actions/runs/46804986899)
  on main ca9bdb617 (#4575's merge), job 143200733749 "walk j_111": **18 PASS, 0 FAIL**, exit 0; artifact
  `walk-j_111-ca9bdb61712c397072ef1e8e02edfb411a0b45c7` (video, trace, 17 step shots). Also green on the PR head 9d9351a90
  (run 46798779833). The walk ends at the next capability's first step: W4, Money › Invoices for the same day lists the three
  exported invoices, as many as the export's Invoices file.
* **Same app on main's head:** from ca9bdb617 to e298580f5 no statement, export or Money web file changed (only FO-6j's
  `signing_signer_id` column and the public-sign page). Here on e298580f5: `j_111` **18/18 twice** on its own isolated copy.
* **Pack on GitHub's runners, main's head tree:** merge-queue ci run
  [46818835796](https://github.com/expat-ready/xpatready/actions/runs/46818835796) (commit 181a07328, tree f8cf38415 =
  e298580f5's): `check_fo7r_statement` 46/46 (job 143248749939), `check_fo7r3_exports` 49/49 (143248750077),
  `check_fo7r_statement_send` 43/43 (143248750143), `check_fo7s5_statements_browser` 30/30 (143248750055).
* **qa's own walk** `tests/qa/qa_r111_walk.ts` on e298580f5: **24/24** (non-empty period; running balances equal the
  ledger; today's export sums to closing − opening per currency, trust apart; wrong input, other firm, reload; 400, 1024,
  1440 px; axe clean).
* Data (P-322): j_111 makes its own Sample client (three invoices CAD/USD, a CAD payment, trust Yes + CAD 200 deposit) on a
  fresh copy with the Sample firms: the data the verdict counts on.
* Clauses: both confirmed. Open: QA-813 (UX Minor, narrow-width statement table), unchanged.

## R1.75 — Partial (parts missing PF-29e, PF-29f)

Merged: PF-29a/b part 1 (d4120657f), PF-29d + CS-T1 hosts 2a (c1767b3c2), PF-29c 2b (d0b8901bd), **PF-29c 2c (#4548, today)**.
Not merged: **PF-29e** (handover when staff leave), **PF-29f** (My Tasks, Unassigned, the record panel, Home section).
`grep -r platform/tasks web/src` is empty: no screen calls the task API, so there is nothing for a person to walk.

* Packs, merge-queue run 46818835796 on main's head tree: `check_tk1_tasks` 42/42 (job 143248750004), `check_tk3_task_queues`
  32/32 (143248750077), `check_tk3c_task_part2c` 27/27 (143248749939). Same counts here.
* **qa probe** `tests/qa/qa_r175_r134_probe.ts` P1-P9 over HTTP on an isolated copy, **twice, all pass**:
  no sign-in 401 · blank title, 201-character title and 30 Feb refused on their own fields in words ("Write what needs doing
  (up to 200 characters)", "A real date between 2000 and 2100") · a Persian/Japanese title kept exactly · the task is on My
  Tasks; an unowned one on Unassigned · one Idempotency-Key sent twice at once stores one task (200 + 201, same id); the key
  reused for a different task is refused ("This request key was already used for a different task.") · the same person
  taking it twice at once gets 200 twice and **one** "Task taken" audit line (by design, #3635 round-6 nit 2); a second
  person gets 409 "Representative (Sample) already has this task" · a stale version is 409 "This task changed. Reload to see
  it." · a Billing person's My Tasks is 200 and does not show the Owner's task · audit lines written.
* First probe run had a wrong expectation of mine (one 409 for a same-person double take); the code says that is a no-op
  on purpose, so the probe was corrected, not a bug filed.

## R1.34 — Partial (parts missing PF-26s, CS-X1, client-money + front-office.services exporters, PF-26u)

Merged: PF-26 part 1 (port, registry, JSON package), part 2 (request, job, download, log, refusals), part 3a (sales
sections), erasure follow-ups, **part 3b-1 (#4565, today: platform.messages sections)**.

* **Found:** in the running app every export route answers **503 "Not available yet" — "One person's data export opens
  once every part of the product adds its data to it."** (`api/src/platform/person-export/service.ts:58` REQUIRED_MODULES,
  `:134`). Registered on main: `front-office.person`, `front-office.sales`, `platform.messages`. Not registered:
  `front-office.services`, `case-side` (CS-X1), `client-money`. This is the design (no package ever offered as complete
  without every module), not a bug; it means **no person can export anything today**, so clause 1 and 2 cannot be confirmed
  on the running app.
* qa probe E1-E5, twice, all pass: the Owner gets the gate in plain words (Problem Details, code NOT_AVAILABLE_YET) · a
  Billing person is 403 on allowed and request **before** the gate (clause 3 "others refused" confirmed) · two requests at
  once and an unknown person: 503, never 500 · nothing stored (no `platform_person_export` row) and no audit line while
  closed · a made-up download address gives no file.
* Packs (build proven on in-process apps with all exporters faked or registered): `check_pf26_person_export` 42/42 (job
  143248750177), `check_pf26_person_export_port` 23/23 (143248750001), both on main's head tree, and here.
* Clauses: 3 confirmed; 1 and 2 not (gated).

## Suites, coverage, graph

* Suites: read from the merge-queue run 46818835796 (all 24 shards + regression green on main's exact tree), P-85; the
  five R1.75/R1.34 packs rerun here, all green.
* **Not done this round:** c8 coverage, `graph.mjs --write`, `decision-impact.sh`, a headed walk (no display in the cloud
  copy; journeys ran headless), the read-only walk on the shared demo :4400 (not reachable from the cloud). No coverage
  figure is claimed.

## Bugs

0 Blocker · 0 Critical · 0 Major · 0 Minor new. QA-813 (UX Minor, R1.111) stays open.

## Questions for the Lead

1. R1.34's 503 gate means R1.34 shows nothing to a person until three more exporters land (front-office.services,
   case-side via CS-X1, client-money). Is any BACKLOG row carrying the `client-money` and `front-office.services`
   exporters? I found CS-X1 for the case side but no named row for the other two (the MVP checklist lists PF-26, PF-26s,
   CS-X1 only). If none, that is a Gap for the checklist row.
2. R1.75 has no shaped part on the checklist row for "handover on screen" other than PF-29e/PF-29f; confirm both are the
   full remainder so the row can be scored when they merge.

## Suggestions

* *Needed for the proof · Capability:* name the client-money and front-office.services exporters as backlog parts of R1.34
  (or fold them into PF-26 part 3b-2), otherwise R1.34 can never open.
* *Later · Scaffolding:* add `j_75` and `j_34` journey stubs with the parts-missing header now, so gate A recordings exist
  the day PF-29f and PF-26s merge.

## Evidence files

* `prototype/studio/tests/qa/qa_r175_r134_probe.ts` (new, 19 checks; run line in its header).
* `prototype/studio/tests/qa/qa_r111_walk.ts` (existing), `prototype/studio/tests/journeys/j_111.ts` (#4575).
* Screenshots: j_111's step shots are in the GitHub artifact above (local shots are git-ignored).

## PR not opened (refused)

2 Dec ~12:2x IST: opening the verdict PR (head `claude/wizardly-feynman-kc1u9n`, base main) was refused by this session's
permission check, so there is no PR number and no `review/<PR>` branch to note it on. Not retried or routed around (brief:
"don't route around it"). The ready title and body are in `2026-12-02-capability-R1.111-R1.75-R1.34-pr-body.md` beside this
report; the Lead or the founder can open the PR from this branch as is.
