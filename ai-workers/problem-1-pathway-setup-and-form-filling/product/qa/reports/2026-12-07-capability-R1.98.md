# qa capability R1.98: re-walk after FO-98c, main b996ab6920, 7 Dec (cloud qa lane, Lane Q-98; Founder desk 3 for Lead 51; Opus 5.5 medium; live AI off; US$0)

**Item:** R1.98 "Corporate clients, employers, LMIA", scored on the two clauses narrowed by **P-916** (founder, 5 Dec): "A corporate prospect with company and contacts is created and won on screen; employer and contacts carry onto the case". Clause 3 of the old text is the LMIA rows R1.98a-f (P-896), not scored here.
**Last verdict:** 6 Dec, main bf5a63b105, Partial 1 of 2 (QA-905: the won company's client page showed no contacts; "Open a case?" said the prospect named no program).
**Why now:** its last part, FO-98c (#5592, "a case for the won company"), merged 7 Dec 05:04 UTC as c9c5bcc603.

**Verdict: Works, both clauses confirmed.** QA-905 closed.

## Runs (fresh isolated copies of origin/main b996ab6920; PLATFORM_IDENTITY=local; never :4400)
| Run | Copy | Result |
|---|---|---|
| `tests/journeys/j_98.ts` run 1 | qa_r98a :4476 | **12/12 PASS** (`2026-12-07-capability-R1.98/j98-run1.txt`) |
| `tests/qa/check_qa905_corporate_case_carry.ts` run 1, 1440 px | qa_r98a :4476 | **5/5** (`qa905-run1.txt`) |
| `tests/journeys/j_98.ts` run 2 | qa_r98b :4477 | **12/12 PASS** (`j98-run2.txt`) |
| `check_qa905_corporate_case_carry.ts` run 2 at 400, 1024, 1440 px | qa_r98b :4477 | **5/5 each** (`qa905-run2-<w>.txt`) |
| `tests/check_fo98c_company_case_browser.ts` (FO-98c's own C1-C6) | qa_r98c :4478 | **38/38** (`fo98c-run1.txt`) |
| GitHub: walks.yml run [47753619776](https://github.com/expat-ready/xpatready/actions/runs/47753619776), job 146412004174 (push on main c9c5bcc603, FO-98c's merge) | GitHub runner | **walk j_98: 12 PASS, 0 FAIL** (1 video, 1 trace, 11 step shots; artifact `walk-j_98-c9c5bcc603…`) |

| After review nit 3 (C2 read from `[data-client-contacts]` only): j_98 run 3 + `check_qa905` run 3, 1440 px | qa_r98d :4479 | **12/12** and **5/5** (`j98-run3.txt`, `qa905-run3.txt`) |

No step failed anywhere, so the 3-tries stop rule was not reached. Same results twice: not flaky.

### j_98 steps (all runs)
setup · W1 screen + underneath · W2 screen + underneath · W3 screen + underneath · W4 Convert → Won · W5 (FO-8) COMPANY client with Lena by id · **W6 (new, FO-98c)**: (1) the client page lists Lena, Omar and Ravi with their roles (Primary contact, HR, Other); Program offers startable non-Corporate programs, Principal applicant starts empty and never lists the company; the Owner picks "With an LMIA – inside Canada" and Ravi and opens the case; (2) the case page reads "Client: Pine Bakery … Ltd (employer) · Contacts: Lena … (Primary contact), Omar … (HR), Ravi … (Other)"; (3) underneath the principal is Ravi and the `case.opened` audit line names his contact person id.

## QA-905 re-test (independent of W6's own path)
`check_qa905_corporate_case_carry.ts` was rewritten for FO-98c (it opened the case with the card's button alone; the card now needs a program and a principal, and j_98 W6 already opens the case). A fresh page as the Owner, by screens: C2 the client page names the company and all its contacts with roles; C3 its Cases section lists the case and the link opens it; C4 the case's Client line names the company "(employer)" and every contact; C5 underneath the principal is a contact, never the company. 5/5 at 1440 (run 1), 400, 1024 and 1440 px (run 2). Each part of QA-905 holds: (a) contacts shown, (b) a case opens from the win, (c) the company is never the principal (FO-98c C3/C5 fail lines and j_98 W6).

## Clauses (clauses.tsv)
| # | Clause (P-916) | Status | Evidence |
|---|---|---|---|
| 1 | A corporate prospect with company and contacts is created and won on screen | **confirmed** (again) | j_98 W1-W4 twice locally and on GitHub run 47753619776 |
| 2 | employer and contacts carry onto the case | **confirmed** | j_98 W6 twice locally and on GitHub run 47753619776; QA-905 re-test 5/5 ×4 |

## P-339 (GitHub on main)
Walks run 47753619776 walked j_98 12/0 on main at c9c5bcc603, main's head when FO-98c merged. Main has since moved to b996ab6920 (246 commits; 67 api/web files, including the case page's IR-6 Overview); no walk of j_98 ran on main after that, so qa's two local runs are on b996ab6920 itself (12/12 each). A lane may not post `/run walks j_98` (hook P-911); it is staged in `qa/reviews/claude-intelligent-babbage-n7q0f7.pr-comments.md` for the Lead. Precedent: R1.121 (5 Dec) went Works on its merge's push walk plus local runs on head. If the head walk is red, the row goes to `qa/REGRESSION-HELD.md`.

## Bugs: 0 Blocker · 0 Critical · 0 Major · 0 Minor new
- **QA-905 closed**, moved to `history/qa-bugs-closed-2026-12-07-r198.md`.
- `qa/built/FO-98c.md` removed (re-scored, P-221).

## What I could not test, and why
- **Headed walk:** no display in this cloud container; runs are headless (`HEADED=1` on the Mac).
- **Shared demo (:4400) read-only:** not reachable from the cloud copy.
- **Keyboard-only and 200% zoom** of the new card: not walked separately; FO-98c's check covers field errors and refusals (38/38). Axe was not run on the client page here.
- **Coverage (c8) and full suites:** not run; CI on main is green for the merge.

## Questions for the Lead
1. Please post `/run walks j_98` (staged) so the row has a walk on main's head; Works stands on run 47753619776 unless you rule (as Lead 41 did for R1.106) that only a head walk counts.
2. FO-98c's PR named its concept Questions 1-3 as unanswered (built on (a) each: no Corporate-pathway programs; the hired worker is a contact, role Other; the Client line names the company "(employer)"). qa tested those (a)s; say if any changes.

## Suggestions
- Run axe and a keyboard-only pass on `/clients/:id`'s "Open a case?" card for a company. *Later · Capability.*
