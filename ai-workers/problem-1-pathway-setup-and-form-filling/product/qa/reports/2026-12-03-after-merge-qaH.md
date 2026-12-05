# qa after-merge H — R1.75, R1.60, R1.61, R1.34, R1.95 (3 Dec ~19:xx IST)

**Run:** `/qa after-merge R1.75 R1.60 R1.61 R1.34 R1.95`, started by the Founder desk for Lead 8 on the founder's typed yes (Lead 9 took over at 18:5x IST). Cloud qa lane H, Opus 5.5 medium (P-788). Main **14b3d5ec1** (#4812). Isolated copies `qah60` :4471, `qah61` :4472, `qah95` :4473, each a fresh database per run, `PLATFORM_IDENTITY=local`, `AI_LIVE=off`, fake card rail; US$0, no model call. The shared demo :4400 does not run in this cloud container, so the read-only demo walk was not possible.

## Verdict
**No row moves to Works. The premise of the run ("these five are merged and wait only on qa") does not hold on main 14b3d5ec1:** each row still has a part that is not merged, so by P-606 each stays **Partial with no verdict and no score out of 10**. What did change: R1.60's bell now works (FO-7s3n, #4742), so R1.60 is one part short instead of two.

| Row | Was | Now | Parts missing on main 14b3d5ec1 (where they are) | Walk here (twice, fresh copies) |
|---|---|---|---|---|
| R1.60 Deposit request prepared on signature | Partial (21/23) | **Partial, one part missing** | FO-7s3r part 1 (the list route; PR #4804 open) and part 2 (the Money page's Trust requests table with Send, Edit amount, Don't send; no PR) | j_60 **22/23** twice (W3b now PASS; W4 FAIL) |
| R1.61 Sign and pay by single-use link | Partial (17/20) | Partial, unchanged | FO-7c2b part 2, the copy's card pay page (PR #4798 open) | j_61 **17/20** twice (W5-W7, the card path) |
| R1.75 Tasks: My Tasks, Unassigned, hand-over | Partial | Partial, unchanged | PF-29f p4 (`/tasks` screens; PR #4799 open) and p5 (record panels, Deactivate hand-over, j_75; PR #4815 open) | qa_r175_r134_probe **19/19** twice (API); no screen exists, no j_75 |
| R1.34 One person's data export | Partial | Partial, unchanged | PF-26s (the screen), CS-X1 (case side), the client-money and front-office.services exporters; no PR for any | probe **19/19** twice: every export route still answers 503 in plain words (3 of 6 REQUIRED_MODULES registered: front-office.person, front-office.sales, platform.messages) |
| R1.95 Custom fields and saved views | Partial (parts 1-3) | Partial, unchanged | PF-22s parts 4-5 (Settings › Custom fields, record panel, Views menu); concept PR #3862 only, no build PR | j_95 **13/23** twice; all 10 FAILs are PF-22s screen steps; every part 1-3 step underneath PASS |

## What changed on main since each row's last score
`git diff --stat <last tested>..14b3d5ec1` on each row's paths:
* R1.60 (e298580f5): **#4742 FO-7s3n part 1** (trust-request labeller, the bell's words) merged 3 Dec 08:39 UTC. FO-7s3r part 1 sits on the same branch after that merge, in open PR #4804; not on main.
* R1.61 (bbec498e2): #4739 FO-7s3b part 1d (Issue dialog, firm's day for invoice dates; R1.58). No regression: j_61 unchanged at 17/20.
* R1.75 (fd6df055d): one line in `notifications/contract.ts` (FO-7s3n's). Nothing under tasks.
* R1.34 (e298580f5): nothing under `platform/person-export`.
* R1.95 (f4ac6614f): nothing under custom fields or views.

## R1.60 walk (by screens and underneath)
* W1-W3 (one PREPARED request CAD 1,000.00 + CAD 130.00 estimated tax, no number, no invoice; one Needs you notification) PASS.
* **W3b PASS (new):** the Owner opens the bell on a staff page, the panel lists "Deposit request for <client>" once the loading line ends, and the link opens `/money/trust/requests/<id>` showing the client. This needed **QA-834's test fix** (the journey read the panel at once, while it said "Loading your notifications…"): j_60 now waits for the loading line to go and for the link (`tests/journeys/j_60.ts` W3b). Before the fix, run 1 here failed W3b with that text. QA-834 closed.
* **W4 FAIL (the gap, QA-835):** the client's Money page `/money/parties/person/<id>` reads "Summary No issued invoices or trust money for this client yet. Trust New trust request… Record tr…": no Prepared request, no Send, Edit amount or Don't send.
* W5-W12 PASS underneath: Send refused while trust details are empty (409, plain words); 403 ×3 without `agent/payment:record`; firm B 404; Edit amount CAD 1,200.00 + 156.00 with one before-and-after audit line; Don't send with an empty reason 422; second signature makes none; trust Yes later prepares one; the next capability's first step (R1.58, record the e-Transfer against DR-0001) 201, request Paid CAD 1,356.00.
* Clauses: c1 stays `not` (a person cannot do "Ask me first" without W4); c2 stays `confirmed`.
* Note for repeat runs: running j_60 twice on one copy fails setup and W11 the second time (firm B's trust answer persists); each run here used a fresh copy.

## Bugs
0 Blocker · 0 Critical · 5 Major (Gap) · 0 Minor new: **QA-835** (R1.60, FO-7s3r), **QA-836** (R1.61, FO-7c2b part 2), **QA-837** (R1.75, PF-29f), **QA-838** (R1.34, PF-26s/CS-X1/exporters), **QA-839** (R1.95, PF-22s parts 4-5), one per missing part as the run's brief asks; numbers self-assigned. **Closed: QA-834** (test race in j_60 W3b; fixed in this run's R1.60 PR).

## Not tested
* Headed walks with a person at the screen: no display in this container; the journeys drive Chromium by screens.
* 400/1024/1440 px, 200% zoom, axe: not rerun (no new screen merged for any of the five; R1.60's bell is PF-18ns's existing panel).
* GitHub `walks.yml` on main's head (P-339): not dispatched from a cloud lane (the skill says ask the Lead); not needed while no row can be Works.
* c8 coverage, graph, full suites: not rerun; no app code for these rows merged beyond #4742, whose own pack (check_fo7s3n_trust_request_label 17/17 twice) qa G ran.

## Questions for the tech lead
1. The founder-report (17:52 IST) counted these five as "merged, waiting only on qa". On main each has an open or unbuilt part (table above). Which source made that count, so the next report reads the parts from `qa/MVP-CHECKLIST.md`/open PRs instead?
2. R1.60 W4 needs FO-7s3r part 2 (screens), which has no PR. Is it next in the money lane after #4804?

## Suggestions
* *Needed for the proof · Scaffolding:* the founder-report should mark a row "waits on qa" only when `qa/built/<ID>.md` exists for it (none of the five has one).

## Hand back
This cloud lane lists no Lead session and could not add labels or post PR comments (both calls were refused), so this record and the PR bodies carry the question. **The five PRs #4817 (R1.60), #4818 (R1.61), #4819 (R1.75), #4820 (R1.34) and #4821 (R1.95) need `review: approved` from the Lead.**

LANE-REPORT: done qa after-merge H on main 14b3d5ec1. R1.60 Partial: j_60 22/23 twice, the bell W3b now PASS after QA-834's test fix, FO-7s3r missing (QA-835), #4817. R1.61 Partial, unchanged: j_61 17/20 twice (QA-836), #4818. R1.75 Partial, unchanged: API 19/19 twice, no screens (QA-837), #4819. R1.34 Partial, unchanged: 503 by design (QA-838), #4820. R1.95 Partial, unchanged: j_95 13/23 twice (QA-839), #4821. 0 Blocker · 0 Critical · 5 Major (Gap) · 0 Minor; QA-834 closed; live AI off, US$0.
