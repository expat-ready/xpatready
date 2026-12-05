# Fresh review: PF-121 part 2 (R1.121, firm capability switches), PR #4928, head 1341a741

0 Important, 3 Nit, 0 Pre-existing

* Fresh reviewer (REVIEW.md §6), no earlier round on this PR; the whole head against main (`git merge-base origin/main HEAD` = 0d798471), 18 files, +771 / -15. I did not build it. Not a risky PR (§5): no money, permission key, schema, migration or CI file. It adds one read route behind part 1's guard.
* Concept: there is no `concept.md`. The row's "Part 2 (screens)" text in `BACKLOG.md` (PF-121) and the PR's Done when are the bar.
* Verdict (skill): **Ship**. Every Done-when line is proved by a named test line that fails without its rule (the PR lists six mutations; the pack's W1–W5 lines name them). My own walk and break pass found no bug the change adds.

## Commands run (this cloud copy; `cloud-setup.sh` first, Node 24.21.0, own port 4672, never :4400)
* `zsh studio/tools/isolated.sh pf121fr 4672 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && trap '… stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf121_switches_browser.ts 4672 xr_studio_pf121fr`: **35/35, exit 0**. A second run on a fresh copy: **35/35, exit 0** (not flaky).
* My journey and break script (scratchpad only, not committed) on its own fresh copy, same command shape: exit 0. Results are below.
* `npx tsc --noEmit -p web`: **exit 0**. `npx tsc --noEmit -p api`: **exit 134**, out of heap at 12 GB on this 15 GB machine (CI notes that main needs more than 10.5 GB). This is the machine, not the PR. Instead, `tsc -p` on a tsconfig that extends `api/tsconfig.json` with only `api/src/features/case-at-risk.ts` and `tests/check_pf121_switches_browser.ts` (and everything they import): **exit 0, 0 errors**. GitHub's `types` job is skipped on this draft head, so the full api check still needs CI once the PR is ready.
* `npx eslint` on the 7 changed code files: **exit 0**. `node product/tools/graph.mjs --check`: **exit 0** (G1 0, G2 0, G4 0, G5 0). The new route is named by the pack (W5).
* GitHub check runs at 1341a741 (REST): CodeQL, guard, lint, pr-rules, safety and walk are success. ci, types and pr-suites are skipped (draft).

## Code checked and sound
* `api/src/features/case-at-risk.ts:82` `ofCase`: the id is checked as a UUID first, then the case is read with part 1's `caseScopeWhere` (the same filter as the list route, firm always the session's). Any id it cannot see is the one 404 (`xyz`, an unknown UUID and a quoted SQL-like id each returned 404; no session returned 401). Marks are read by `firmId` and `caseId`; "standing" is one query, not one per row. `@CaseRead` + `agent/case:show` match part 1's list route.
* `advanced-page.tsx`: the server's `canChange` decides read-only. The PUT sends the absolute value, so a stale second tab cannot flip the wrong way. A double click sent one PUT and wrote one audit line (busy guard). A refusal shows next to the switch and the stored value is read again.
* `cases.tsx` and `milestones.tsx`: one rule for the pill (`markShown`: switch on and case open, step standing). The history line stays whatever the switch (AG-16-37). A cancel reads the marks again (break M1). With the switch off, an old `?filter=at-risk` address shows the "switched off" notice and the whole list. The 409 the browser logs then is a handled 4xx, which strict mode allows (`acceptance/lib/browser.ts:21`).
* Every file in the diff belongs to the row (rule 12). No new account, key or library (rules 80 and 6). The cost of US$0 is plausible (no model call).

## Findings
1. **Nit: hover-only tooltip** (BIC-14 "Help in place", Partly). `web/src/runtime/milestones.tsx:37`: `AtRiskMark` puts what the mark means ("A government due date passed (marked …)") only in a native `title` on a pill that cannot take focus. It shows on hover only, never on keyboard focus. Nothing needed to act is hidden there: the header link's label and the filter's "Due dates passed" column say the same. The "Overdue" pill beside it and many runtime pills use the same pattern, so this is not a Must. Fix: use the house `components/ui/tooltip.tsx` with a focusable trigger, or add visually hidden text.
2. **Nit: partial data join** (`web/src/runtime/cases.tsx:225`). Under the At-risk filter, the Client column shows a name only for cases that are in the list's loaded first page. In a firm with more cases than one page, most at-risk rows say "Open the case to see", even though the server knows the name. Fix: return the client's display name from `GET /api/runtime/at-risk` (already scoped), or keep the names the filter's search already reads.
3. **Nit: the test proves less than the claim** (`tests/check_pf121_switches_browser.ts:150`). The plan says the new route gives the one 404 for "another firm's or an unseen case", but only another firm is tested. Every seeded role holds `agent/case:view.all` (pf3 migration lines 602–607), so a same-firm person who cannot see the case is never exercised. I checked by hand: a Case Officer reads a case they are not on (200), the same as the list route. The code is right by construction (part 1's `caseScopeWhere`). Fix: in the pack, give a staff member a role with only `agent/case:view.own` and expect 404.
* Not repeated: round 2's N7 (the filter's search reads up to 50 pages), N8 (focus after "Show all cases") and N9 (`markShown` comment) stand as listed in the PR body. The PR's Question 5 (part 1's PUT race) is part 1's code and has a follow-up row recommended.

## D1–D20 (one line each; D17 and D20 simulated only)
D1 1, row part 2 met (switches, mark in words with icon, filter, history line, filter gone when off) · D2 1, one mark per deadline after two sweeps, one audit line per change · D3 1, one `AtRiskMark` and one `markShown` rule shared by list, header and step · D4 N/A · D5 1, reload keeps `?filter=at-risk`, back returns to it, double click safe · D6 1, change audited with actor, before and after · D7 N/A (no AI) · D8 1, My account › Advanced breadcrumb and menu entry · D9 1, header mark links to Government steps; the off notice names where to turn it on · D10 ½, the Escalation line reads as a no-op (part 1's Sample words; Question 3) and "In My account: Advanced." repeats the breadcrumb · D11 1, toast, aria-busy, inline refusal, read-only says who can change it · D12 1, team tokens and pill tones (screenshots below) · D13 1, axe clean at 400, 1024@200 %, 1024 and 1440, no sideways scroll, keyboard path in the pack · D14 1, house Pill, Notice, Table and PlatformFrame · D15 1, filter offered 357 ms after load · D16 1, six named mutations each fail the pack · D17 simulated only · D18 1, history line names the due date and the day marked · D19 ½, Escalation stays inert until AG-11 (the PR's Question 3; no `Completes:`) · D20 simulated only.

## BIC scorecard (EXPERIENCE.md §6; case-side parts: list and case page)
BIC-01–07, 09, 10, 12, 15–17 N/A (no questions, documents, signing or review here) · BIC-08 N/A (no application cards touched) · BIC-11 Met (no new primary button) · BIC-13 Met (switch refusal inline, search error notice) · BIC-14 **Partly** (Nit 1) · BIC-18 Met ("No case is at risk" teaches; skeleton while loading; read-only says why) · BIC-19 Met (one heading per panel; filter is a two-button group) · BIC-20 Met (keyboard path, 200 % zoom at 1024 without sideways scroll, axe clean).

## Journey test (reviewer role, 4 Dec 2026)
Journeys (persona: the Owner as case lead; a Case Officer): (1) main: Cases, then At risk (1), then the case, then the header mark to Government steps, where the history line reads "Marked at risk on 4 Dec 2026: the due date of 2 Dec 2026 passed." (2) Alternate: a search by a non-English client name ("Klientin Größe …") under the filter finds the case. (3) Owner flips At-risk marks off by double click: one PUT, one audit line, the filter is gone, an old filter address explains itself, the case page has no pill and keeps its history line. (4) Wrong role: the Case Officer sees read-only switches; the pack's API 403 writes no line. (5) Recovery: reload and back keep the filter. (6) Break: bad ids, no session, two sweeps, double click, stale second tab: all held. Screenshots (1440, 400, 1024 at 200 %) are in this session's scratchpad, not committed. Not tested: a real screen reader, an intended user's unaided walk (D17 and D20 stay with the founder).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1 to 4 end to end |
| Next step obvious | 1 | header mark links to steps; off notice names My account › Advanced |
| Plain words | ½ | Escalation's line reads as a no-op; repeated "In My account: Advanced." |
| Feedback and state | 1 | toast, busy, inline refusal, read-only reason |
| Correct data | 1 | 1 mark per deadline; 1 audit line per change; history kept when off |
| Error recovery | 1 | reload, back, stale tab, old filter address |
| Accessibility and screen sizes | ½ | axe clean at all widths; tooltip hover-only (Nit 1) |
| Speed | 1 | filter in 357 ms |
| Visual quality | 1 | team look; danger pill with icon |
| Trust and sources | 1 | no AI; Sample wording marked; mark names its due date |

**Journey score: 9/10, pass (no criterion at 0).** To raise it: Nit 1, then clearer Escalation words when AG-11 lands.

## What I could not check
The full `tsc -p api` here (machine memory; CI's `types` must pass once the PR is ready). The builder's git-ignored screenshots (I took my own). A same-firm view-own-only person (no such seeded role; Nit 3).

**Verdict: Approve** (no open Important; three Nits, none blocking).

Fresh reviewer: Approve 1341a74111c29329d08038aee2a2d4e7a6d4478b

## Round after merge (diff only, REVIEW.md §6): 1341a741 → 4adf3a2e
* 93f1c1f0 adds records only: this review and one line in `qa/reviews/claude-screens-pf121-advanced.pr-comments.md`. 4adf3a2e is a pure merge of main (e0b7453a, no conflict).
* The PR's 18 files from 1341a741 to 4adf3a2e: `account-sections.ts`, `routes.tsx` and `cases.tsx` gain exactly main's lines (Tasks and Custom fields menu entries and routes, the `count` field, `TasksPanel` on the case page), the same text as `git diff 0d798471 e0b7453a` on those files. Nothing else changes. The PR's own +/- lines against the new main (`git diff e0b7453a 4adf3a2e`) match its lines against the old base (785 lines), apart from that one records line. The merge adds nothing of ours.
* What main changed among the files the PR imports is additive only: a wrapping Dialog footer (`controls.tsx`), a maintenance-mode watch and a toast guard (`lib/api.ts`), and the Tasks count beside a menu entry (`platform/frame.tsx`). No api file the new route uses changed (`case-access.ts`, `case-deadlines/`, `core.ts`, `identity/keys.ts`). Nothing the pack's lines select on changed (`data-firm-switch*`, `data-case-filter*`, `data-at-risk-*`, `data-gov-*`), so I did not run the pack again. The coordinator's web tsc on the merged tree: exit 0.
* No new finding. 0 Important; Nits 1–3 above stand.

Reviewer: Approve 4adf3a2e09d0c80cdb5c664b90bbb1185e667939

## Diff-only re-read: 4adf3a2e → 556e0164
* 3de2b135 is records only (the section above, plus one line in the PR's comments file). 556e0164 changes one comment line: `tests/check_pf121_switches_browser.ts:19`, the usage line, now without `--tsconfig studio/api/tsconfig.json`. That is the form `run-suites.sh`'s guard reads (`product/tools/run-suites.sh:407`: `isolated.sh <name> <port> start [KEY=VALUE …] && (tsx|node) studio/tests/<file>`). The old form did not match, which is why pr-suites part 5 failed. No code changed.
* The run command changed, so I ran it: `bash product/tools/run-suites.sh --only "check_pf121_switches_browser.ts"` (it runs by the usage line, plain tsx, on its own isolated copy) gave **PASS 35/35, 134 s, exit 0**.
* No new finding. 0 Important; Nits 1–3 stand.

Reviewer: Approve 556e0164dec479d331cd69d44770b541bb70c247

## Diff-only re-read: 556e0164 → 1a7db05e
* 686e5034 is records only (the section above, plus one comments line). 1a7db05e is a pure merge of main (53721560). Main changed none of the PR's 19 files: from 556e0164 to 1a7db05e only the two records files differ. The PR's own +/- lines against the new main match its lines against e0b7453a (856 lines), apart from those records lines.
* Could our diff reach the lead page's Tasks panel (TK7-1)? I see no path.
  * The lead page draws `SalesFrame` (`front-office/sales/lead-page.tsx:209`), which does not read `ACCOUNT_SECTIONS`, so the Advanced entry is not on it.
  * TK7-1's other page, `/tasks`, uses `PlatformFrame`. There the Advanced entry is one more static link (key null, no request), and TK7 selects only `data-record-task*`, `data-add-task*` and `data-task*`. No file in our diff draws or renames those.
  * Our two new queries run only on the case list (`/runtime/at-risk`) and the case page (`/runtime/cases/:id/at-risk`). No front-office or tasks file imports from `milestones.tsx` or `cases.tsx`. The case page's late header pill is on the case page (TK7-3), not the lead page.
* A likelier cause, from reading the suite, not proved: TK7-1 reads the field error and focus after a fixed 300 ms wait, and the refused "①" after a fixed 1200 ms wait (`tests/check_tk7_record_tasks_browser.ts:106` and `:109`). Both are wall-clock waits that a loaded batch runner can miss. I could not read the batch's failed lines (GraphQL), so this stays a pointer for the TK7 owner, not a finding here.
* No new finding. 0 Important; Nits 1–3 stand.

Reviewer: Approve 1a7db05e45ca369e4b44f31f57b8f5c904162b79

## Diff-only re-read: 1a7db05e → 6bbbe3d1
1 Important, 0 Nit, 0 Pre-existing (new in this diff; Nits 1–3 above stand)
* 87d85f99 is records only. 6bbbe3d1 is a pure merge of main (c9fa0b07), and main changed none of the PR's files. Against the new main the PR is 20 files: the 18 row files, this review, and `tests/check_tk7_record_tasks_browser.ts`.
* ca5459f3, `tests/check_tk7_record_tasks_browser.ts:118–120`: before counting, TK7-1 now waits up to 15 s for the new task in the lead's panel. The wait is sound.
  * It fixes the root cause in the test: the count raced the panel's re-read after "Task added." (`tasks-panel.tsx:101`).
  * The fail meaning is kept. `.catch(() => undefined)` swallows only the timeout; the single `.count()` after it still needs `inPanel === 1`, so a task never shown, or shown twice, still fails.
  * Nothing else in TK7 changes.
* **I1 (Important, off-row check fix; judgement rules 12 and 29, REVIEW.md §9).** `check_tk7_record_tasks_browser.ts` is R1.75's suite (PF-29f p5, the Tasks panel; its commits on main are R1.75 p5a). Rule 12 says every file in the diff belongs to the row. Rule 29 says a check fix lands ahead, with its written reason. Here another row's check fix rides inside this screens PR, so it merges only if PF-121 merges and is reviewed under the wrong row. Fix: take the 3 lines out of this PR into their own small test-only PR that lands ahead, with run 47464241272 as its reason (they are correct as written; I would approve them there). Then merge main here. Alternatively, the tech lead writes the exception on this PR.

Reviewer: Changes 6bbbe3d1982f6bd70e67d91249e035d9616aa1fd

## Follow-up PR (claude/screens-pf121-followup, whole diff against origin/main e8928633)
0 Important, 0 Nit, 0 Pre-existing
* **I1 resolved.** The TK7-1 wait now lands on its own test-only PR (cherry-pick 2b09b7b8). `tests/check_tk7_record_tasks_browser.ts` on this head is byte-identical to 6bbbe3d1's (empty diff), so my earlier reading holds. The wait fixes the root cause in the test (the count raced the panel's re-read, `tasks-panel.tsx:101`), and the fail meaning is kept: one `.count()` after a swallowed timeout still needs `inPanel === 1`.
* The rest is records (REVIEW.md §2 skips their content): #4928's last comment lines 8–10, my section on 6bbbe3d1, and this PR's body and comments. The body has a What and why, Done when with a stop rule, the mutation (the wait removed fails with the panel's list read slowed 1.5 s), the checks with exit codes, risk and revert. No app, api or migration file is in the diff.
* Evidence I relied on: the builder's `run-suites.sh --only check_tk7_record_tasks_browser.ts` on a fresh isolated copy at 9adc396d73 gave PASS 11/11, exit 0, and pr-body-check passed. 9eb4f2f7 adds only the two new records files on top, so I did not run it again.

Reviewer: Approve 9eb4f2f717755648fb2c21d9a63369fefdf623af
