# qa after-merge — re-score sweep, 30 Nov 2026 ~09:0x IST

**Run.** Cloud qa lane (Opus 5.5, medium), the Lead's dispatch of 30 Nov (duplicate check origin/main beba25aa4 at 08:47 IST). Main head **beba25aa4**. Scope: the 16 Not-built rows last scored 18 Nov (R1.22 last scored 27 Nov, carried in the dispatch) and the 9 never-scored rows R1.113-R1.121, judged against each row's Works wording only. Method: each row's parts from `MVP-CHECKLIST.md`, merged PR titles on main (`git log --merges`), and the code on main (`api/src`, `web/src`, `prisma`). No isolated copy, no walk (no row claims Works), live AI off, US$0.

**Verdict.** **No row is already met and none is misfiled as Not built.** All 25 stay Not built for a person (no part reaches a screen that does the Works wording); 10 have parts merged since their last score (API, a table or a port; no screen that does the Works wording), each now named in its row. No verdict on any (P-606: parts missing).

## Rows with parts merged since their last score (still Not built for a person)
| Row | Merged on main | Still missing |
|---|---|---|
| R1.34 | PF-26 part 1, export port and registry (#3637, API) | PF-26 part 2 (request, job, download), PF-26s, CS-X1 |
| R1.36 | PF-20 part 1, automation engine (#3646, no route) | PF-20s, FO-10, FO-12b, FO-12c, FO-12s |
| R1.52 | part 1, PF-19m mailbox tables (#3653) | PF-19mc, PF-19mi, PF-19mx, PF-19ms, FO-11 |
| R1.57 | FO-7c part 1, payment account and Stripe card rail (API, fakes) | FO-7s2 screens |
| R1.60 | FO-7b 1a-1c (drafts from a signed retainer with a deposit flag; issue; refunds) | part b: no signature event makes the draft by itself, no once-only guard on that event |
| R1.64 | PF-F2 parts 1 and 1b, tus rail (#3277, #3640) | CS-D1 case doors; a screen a person uploads through |
| R1.79 | PF-R1 (#3291), CS-R1, PF-R2fo (#3734), PF-R2cm (#3812), all on the API reports door | PF-R3, the Reports page |
| R1.91 | PF-16 part 1a plan-change routes (API; the trial banner #2935 and PF-5s screens count for R1.90 and R1.92) | Owner's plan/card/yearly/invoice/cancel screens, billing emails |
| R1.97 | AUD-2's write-once archive port only (inside PF-11c part 1, #3195) | AUD-1c hash chain, AUD-2c Object Lock bucket |
| R1.112 | FO-3v part 1, My meeting link on each Video booking (#3418) | Meet/Teams/Zoom provider links |

## Rows with no part merged
R1.22 (nothing since 27 Nov), R1.43, R1.62, R1.66, R1.75, R1.95 (#3860/#3861 open at P-844).

## Never scored (R1.113-R1.121): all Not built, all Not shaped
Nothing on main for maintenance mode (113), the platform banner (114; PF-16's trial banner is a different thing), the settings registry (115; only personal settings and PF-21d's data-erasure switch), staff idle/12 h sign-out (116), staff administration beyond PF-4s sign-in (117), the Business analytics page (118), the integrations status page (119), our global templates and system emails (120; PF-19c is the firm's own, R1.46), or the firm's Escalation and at-risk switches (121; `platform/switches` holds only our staff's data-erasure switch).

## Bugs
None new. No BUGS.md row changed.

## What I could not test
Nothing was walked: no row claims Works, so per P-405 none is "Not tested" in a verdict sense; the call is on code and merges only. A part merged under a title that names neither its part id nor its R1 row would be missed by this method; the code read covered the feature files for each row to reduce that.

## Questions for the Lead
1. **R1.112 parts.** `MVP-CHECKLIST.md` names FO-3v as the row's one part, but FO-3v part 1 says Meet/Teams come later. Should the checklist name the later FO-3v parts (or the FO-3s calendar rows) so the row is not read as "all parts merged"?
2. **R1.60 part b.** The deposit draft is staff-started today. Is part b (made by the signature event, once) shaped and owned?

## Suggestions
- *Later · Scaffolding*: a checklist column "parts merged" generated from merge titles would make this sweep a script, not a read.

Next in this round: R1.76, R1.35, R1.58, R1.55, R1.45 as their last parts merge (none expected before ~+6 h).
