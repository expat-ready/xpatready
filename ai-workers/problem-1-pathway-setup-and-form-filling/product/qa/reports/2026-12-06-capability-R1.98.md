# qa capability R1.98: re-walk on main bf5a63b105, 6 Dec (cloud qa lane; Lead 43's brief via Founder desk 2; Opus 5.5 medium; live AI off; US$0)

**Item:** R1.98 "Corporate clients, employers, LMIA". Last verdict: 30 Nov, main d9a950621, Partial, parts missing (j_98 6/9, W1-W3 failed on screen, QA-604).
**Why now:** FO-4c (Corporate screens: Engage as Corporate, company contacts, Corporate board) merged on main 6 Dec (#5331, merge d590cf4877; commits 5a7df34673, 1e07e94d59, 3576dcfe66).
**Scored against the narrowed Done when of P-916** (founder, 5 Dec, word for word): "corporate prospect created and won on screen, employer and contacts carry onto the case". Clause 3 of the old text is met by the LMIA rows R1.98a-f (P-896); LMIA casework stays in Release 1, after 7 Dec, and is not part of this score. Applied in `qa/CAPABILITIES.md` and `qa/clauses.tsv` (2 clauses now, was 3).

**Verdict: Partial, 1 of 2 clauses.** Clause 1 is confirmed on screen and on GitHub (P-339). Clause 2 is not: on screen, the won company's client shows none of its contacts and no case can be opened from it, so nothing carries onto a case (QA-905, new). Not Works.

## Runs (fresh isolated copies of origin/main bf5a63b105; PLATFORM_IDENTITY=local; never :4400)
| Run | Copy | Result |
|---|---|---|
| `tests/journeys/j_98.ts` run 1 | qa_r198a :4476 | **9/9 PASS** (`2026-12-06-capability-R1.98/j98-run1.txt`) |
| `tests/journeys/j_98.ts` run 2 | qa_r198b :4477 | **9/9 PASS** (`j98-run2.txt`) |
| `tests/check_fo4c_corporate_browser.ts` run 1 | qa_fo4c1 :4478 | **24/24 PASS** (`fo4c-run1.txt`) |
| `tests/check_fo4c_corporate_browser.ts` run 2 | qa_fo4c2 :4479 | **24/24 PASS** (`fo4c-run2.txt`) |
| GitHub: walks.yml run 47610375601 (push on main d590cf4877, FO-4c's merge) | GitHub runner | **walk j_98: 9 PASS, 0 FAIL** (1 video, 1 trace, 8 step shots) |
| Probe past W5, then `tests/qa/check_qa905_corporate_case_carry.ts` | qa_r198p, qa905 :4479 | **1/4**: C2-C4 FAIL (`qa905-run1.txt`) |

No step failed in either j_98 run or either FO-4c run, so the "3 tries" stop rule was not reached. Same results twice: not flaky.

### j_98 steps (both runs)
| Step | 30 Nov | 6 Dec |
|---|---|---|
| setup: lead added (FO-1) | PASS | PASS |
| W1 screen: Engage as Corporate on the lead page, naming the company → CORPORATE prospect page opens | FAIL | **PASS** |
| W1 underneath (FO-2b): CORPORATE, company subject, primary contact | PASS | PASS |
| W2 screen: prospect page names the company and its contact, Add contact adds Omar (HR) | FAIL | **PASS** |
| W2 underneath: contacts read lists Omar with role HR | PASS | PASS |
| W3 screen: Pipeline › Corporate board lists the company | FAIL | **PASS** |
| W3 underneath: Corporate board read | PASS | PASS |
| W4 screen: Convert to client → Won, CONVERTED | PASS | PASS |
| W5 (next capability's first step, FO-8): COMPANY client linked to the company, Lena as contact by id | PASS | PASS |

Note: j_98 still uses one stand-in (a cleared conflict check recorded through FO-13's route before Convert); it is not part of either clause.

### check_fo4c_corporate_browser.ts (both runs, 24/24)
C1 Engage with no company name refused at the field, with a name makes a CORPORATE prospect; C2 a company on file is matched, "Use this company" makes no second company; C3 company panel with contacts (none on an INDIVIDUAL prospect); C4 Add contact: role required at the field, Primary off while one exists, a known person offered; C5 Corporate/Individual board switch, `type=CORPORATE` kept across Board and List; C5b saved views stay on the Corporate board; C6 axe clean with both panels open, no sideways scroll at 375 px.

## Clauses (clauses.tsv)
| # | Clause (P-916) | Status | Why |
|---|---|---|---|
| 1 | A corporate prospect with company and contacts is created and won on screen | **confirmed** | j_98 W1-W4 on screen, twice locally and on GitHub run 47610375601 (P-339); FO-4c check 24/24 twice |
| 2 | employer and contacts carry onto the case | **not** | see below (QA-905) |

**Clause 2, what a person sees.** After W5, the Owner opens Clients › the won company (`/clients/:id`). Page text (run on qa_r198p): "Pine Bakery … Ltd · CL-00001 · Company · File owner: Representative (Sample) · Open a case? This client was won from prospect P-00001 by Convert to client … Program: Not chosen on the prospect · Principal applicant: Pine Bakery … Ltd · … The prospect named no program a case can open on, so this case cannot be opened from here. Cases: No cases yet." Underneath, `case_client.contact` = `{"roles":["PRIMARY"],"contactPersonId":<Lena>}` and the offer API answers `combination: null`.
* The employer reaches the case side as a COMPANY client (W5), but **its contacts (Lena, primary; Omar, HR) are not shown anywhere on the client page**.
* **No case can be opened**: the corporate prospect has no control to name a program (the lead's "Interested in" is the only source of the offer's combination), so "Open the case" is not offered.
* The card pre-fills the **company's name as "Principal applicant"**, which for an employer's case is not a person.
So nothing carries onto a case on screen. Whether the employer case is the LMIA file (CS-98a/b) is Question 1.

## Item-proof (P-339)
#5331 (FO-4c) item-proof run 47610375600: detect success, prove skipped (its body names no `Completes:`; FO-4c completes no item on its own). The recorded walk on main (walks.yml 47610375601, j_98 9/0) is the GitHub proof for clause 1. No walks dispatch was needed.

## Bugs: 0 Blocker · 0 Critical · 1 Major (new) · 0 Minor
- **QA-604 closed** (FO-4c merged; W1-W3 pass on screen). Row moved to `history/qa-bugs-closed-2026-12-06-r198.md`.
- **QA-905 new** (Gap · Major, R1.98 clause 2): employer and contacts do not reach a case on screen. Replayable check: `studio/tests/qa/check_qa905_corporate_case_carry.ts` (fails today 1/4; passes when the client shows its contacts, a case opens and the case shows the employer and a contact).

## What I could not test, and why
- **Headed walk:** this cloud container has no display; all runs are headless (`HEADED=1` on the Mac).
- **400 / 1024 px, keyboard-only, 200% zoom** on the Corporate screens: not run separately; the FO-4c check covers axe and 375 px. Clause 2 fails first, so these do not change the verdict.
- **Shared demo (:4400), read-only main path:** not reachable from the cloud copy.
- **Coverage (c8) and full suites:** not run; no row claims Works. CI on main is green for the merge.
- **Main moved on** during the run (head b386eedbbe at the end); nothing merged since bf5a63b105 touches front-office sales or case clients (#5501, #5504 are Lead records).

## Questions for the tech lead
1. **Clause 2's owner.** P-916 says "employer and contacts carry onto the case", and LMIA casework (CS-98a-f) comes after 7 Dec. Which case does clause 2 mean: (a) the LMIA file (CS-98b), so R1.98 stays Partial until CS-98b merges; or (b) any case opened for the won company now, which needs a small case-side row (contacts on the COMPANY client page, a program chosen for a corporate prospect or on the offer card, and a principal applicant who is a person)? Recommended: (b) as one runtime row, because it is small and it makes the clause testable before LMIA. Founder's call if the Lead reads P-916 differently.
2. Lead 23's table (`history/lead23-2026-12-05-b5-minimal-done-when.md`) listed only FO-4c as the remaining build for R1.98. Was W5 (a COMPANY client with its contact by id, API-side) meant to satisfy clause 2? qa reads "onto the case" plus "on screen" (the brief's rule) as needing a case on screen.

## Suggestions
- Show a COMPANY client's contacts (with roles) on `/clients/:id`, and let the offer card take a program and a principal applicant for a corporate win. *Needed for the proof · Capability.*
- Extend j_98 with W6 (client page shows contacts) and W7 (open the case, case shows the employer) once Question 1 is answered; `check_qa905` is the draft. *Needed for the proof · Scaffolding.*
