# qa capability R1.98: re-score on main d9a950621, 30 Nov (cloud qa lane; started by Lead 5; Opus 5.5 medium; live AI off; US$0)

**Item:** R1.98 "Corporate clients, employers, LMIA" (front office + case side). Last verdict: 20 Nov, main 4a44f5832 (`2026-11-20-capability-R1.98.md`).

**Verdict: Partial. Parts are missing, so there is no Works or Fails verdict (P-606 (2)).** The status stays Partial. Nothing has regressed since 20 Nov, and none of the missing parts has merged since then.

## Are all the parts merged? No
| Part (MVP-CHECKLIST:76, BACKLOG) | On main d9a950621 | Since 20 Nov |
|---|---|---|
| FO-2b corporate prospects (API) | #2019 | unchanged |
| FO-8 `prospect.won` → COMPANY client | #2255 | unchanged |
| CS-98r, CS-98a to CS-98e, CS-98s1, CS-98s2 (LMIA, P-607 (5)) | **no code** | only records merged: #3002 (CS-98 screens concept, approved by the tech lead), #3027 (CS-98b part 1 briefs). `api/prisma/schema/` has no `case-corporate.prisma` file. No open PR builds a CS-98 row (open-PR scan at 09:45 IST) |
| Corporate screens ("FO-4c", QA-604) | **no code, still no BACKLOG row** | `lead-page.tsx:6`, `pipeline-page.tsx:6` and `prospect-page.tsx:101` still say "FO-4c's" |

**Item-proof:** none to read. item-proof runs only for merged PRs whose Completes: line names a part, and no R1.98 part has merged since #2255. On main's head, run 46381719057 (d9a950621) had detect = success and prove = skipped.

## Walk: j_98 on an isolated copy (qa_r198, port 4476, PLATFORM_IDENTITY=local; never :4400)
`tests/journeys/j_98.ts` (#4388, written today by the third qa lane) covers only the corporate prospect clause. **6/9 on both runs, with the same three steps failing each time, so it is not flaky** (`2026-11-30-capability-R1.98/j98-run{1,2}.txt`).
| Step | Result |
|---|---|
| setup: lead added (FO-1) | PASS ×2 |
| W1 screen: Engage as Corporate on the lead page | **FAIL ×2**: no control (QA-604) |
| W1 underneath (FO-2b): CORPORATE prospect, company subject, primary contact | PASS ×2 |
| W2 screen: prospect page shows the company and its contact, plus Add contact | **FAIL ×2**: the page names the company but not the contact, and has no Add contact (`onPage:false, added:false`) |
| W2 underneath: second contact with role (HR) | PASS ×2 |
| W3 screen: the Corporate board lists the prospect | **FAIL ×2**: the Pipeline shows "No prospects yet" (the Individual board only) |
| W3 underneath: the Corporate board read | PASS ×2 |
| W4 screen: Convert to client on the prospect page → Won, CONVERTED | PASS ×2 |
| W5 (gate A's next step, FO-8): COMPANY client linked to the company, contact by id | PASS ×2 |

What this shows: the corporate chain works end to end through the API. On screen, a corporate prospect can be converted (W4), but it cannot be created, given contacts or found. W1 to W3 used FO-2b's routes as stand-ins.

## Clauses (clauses.tsv)
| # | Clause | Status | Why |
|---|---|---|---|
| 1 | A corporate prospect with company and contacts is created and won | not | W1 to W3 fail on screen (QA-604) |
| 2 | employer and contacts carry onto the case | not | W5 proves a COMPANY client with its contact. No LMIA file, or other case with the employer on it, can be opened (CS-98b is not built) |
| 3 | LMIA case work gets its own capability rows | not | no such rows exist. P-607 (5) keeps LMIA inside this row (20 Nov, Question 1, still open) |

## Bugs: 0 Blocker · 0 Critical · 1 Major (existing) · 0 Minor. No new rows
- **QA-604** (Gap · Major) is still open, with today's evidence added: j_98 W1 to W3 fail twice on d9a950621, and FO-4c still has no BACKLOG row.
- No other defect was found in the parts that are built (FO-2b, FO-8, the Convert path).

## What I could not test, and why
- **Headed walk:** this cloud container has no display. j_98 ran headless. A headed replay is for the Mac (`HEADED=1`).
- **400, 1024 and 1440 px, keyboard, 200% zoom, axe:** not run. There is no corporate screen to measure, and the Individual pages belong to R1.72.
- **Read-only main path on the shared demo (:4400):** not reachable from the cloud copy.
- **Coverage (c8) and the full suites:** not run, because nobody claims Works and nothing in the row's area changed since 20 Nov (P-606: no verdict while parts are missing).
- **GitHub walks (walks.yml):** none dispatched. A cloud lane asks the Lead, and a recorded j_98 would repeat 6/9 until FO-4c merges.

## Questions for the tech lead
1. **(Repeated from 20 Nov, still unanswered) R1.98's Done when vs P-607 (5).** Clause 3 says "LMIA case work gets its own capability rows", but P-607 (5) keeps the CS-98 rows inside row 98. Recommended: replace clause 3 with the LMIA clauses (open an LMIA file; the advertising clock; submit and decide; positions to workers) so that j_98 can grow W6 onwards. The founder's later decision applies, and it should not be settled silently.
2. **(Repeated) QA-604 / FO-4c.** Corporate engage, the Corporate board switch, Change type and contacts on the prospect page still have no BACKLOG row, and the row is not in MVP-CHECKLIST row 98's parts. Without it, R1.98 can never pass gate A, even after LMIA merges. Recommended: add the FO-4c row (screens lane) and list it in row 98's parts.
3. **Scheduling:** CS-98r and CS-98a are the first LMIA parts, and no PR builds them. P-607 (5) says "scheduled last in the case-side lane". Is there a target date, so that qa does not re-walk this row before then?

## Suggestions
- FO-4c: Engage as Corporate (lead page), the Corporate board switch, and Contacts with Add contact on the prospect page. j_98 W1 to W3 already check these. *Needed for the proof · Capability.*
- Do not re-walk R1.98 until FO-4c or CS-98a merges. Each re-walk costs a run and changes nothing. *Later · Scaffolding.*
