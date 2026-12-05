qa: capability R1.114 — depth evidence on main 5ec22dd86: both clauses hold twice, 14-step probe green; QA-873 (new, Minor); QA-863 widened and QA-874 (Lead 31)

**qa capability R1.114 (platform banner), started by the desk for Lead 31. Main 5ec22dd86 (holds #4929 and #4933). Live AI off, US$0.**

**Verdict:** both clauses hold on main's head, twice, on fresh isolated copies, by screens and underneath:
* Clause 1: our staff publish one EN/FR banner with a start and an end.
* Clause 2: firm users see it only in that window and can dismiss it.

**Partial until P-339:** the row needs the pack green on main's head on GitHub's runners, with the run id and a re-run. That is the only missing part; no product part is missing.

**Duplicate:** expat-ready/xpatready#5217 (another qa lane, opened 16:06 UTC, just after this run's duplicate check) scores the same row with j_114 and `Completes: R1.114`. **This PR leaves the CAPABILITIES row and clauses.tsv to #5217** so they cannot conflict. It adds:
* independent evidence: report `qa/reports/2026-12-05-capability-R1.114-depth.md` and a new probe, `studio/tests/qa/qa_r114_probe.ts`, 14/14 on three fresh copies;
* QA-873 (UX, Minor, new): a scheduled banner cancelled before its start reads in History like one that ran, its window collapsed to the start. Check `studio/tests/qa/qa_r114_qa873.ts` fails today.

**The PF-114 suites, run twice here:**
| Suite | Run 1 | Run 2 |
|---|---|---|
| `check_pf114_banner.ts` | 32/0 | 32/0 |
| `check_pf114_banner_web.ts` | 13/13 | 13/13 |
| `check_pf114_banner_browser.ts` | 24/24 | 24/24 |

On GitHub's runners they are green only on #4933's head: pr-suites run 47530448391, jobs 145706403146, 145706403195 and 145706403186.

**The probe adds:**
* an empty dialog and an over-long message, each with its words on its own field;
* a double click publishes exactly one row; non-English words are kept exact;
* the firm bar at 400 and 1024 px;
* a firm token and Support refused, with the REFUSED trail line;
* 422 Problem Details naming the field for wrong payloads (including a `link` field);
* a stale edit is 409;
* two overlapping publishes at once: one 201 and one 409;
* one trail line each for publish, edit and end;
* a dismissal is one row per person;
* reload mid-dialog writes nothing.

**Lead 31's two records (records only, no app code):**
* QA-863 widened with part (f): the routes #5216 lists, whose path keys have no Sample value in j_10.
* QA-874 (Bug, Minor, new): `pages/programs.tsx`'s Ctrl/Cmd+K listener has no hidden-tab guard (QA-860's class, #5218).

**Bugs:** 0 Blocker · 0 Critical · 0 Major · 2 Minor new (QA-873, QA-874); QA-863 widened.

**Not tested:**
* the shared demo :4400 (not running in this cloud container);
* a headed walk (no display): the person view was judged from screenshots instead;
* c8 coverage.

Question for the tech lead (also as a PR comment): let #5217 carry the R1.114 row and clauses, and merge this PR as added evidence plus the bug rows? If #5217's on-merge walk is not taken as the P-339 run, please dispatch item-proof (pr=4933) or pr-suites on main's head; cloud lanes cannot (P-439).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQwxym7Wx9KjQARwCY
