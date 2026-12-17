# CORP-NAV review, round 1 (R1.80, founder decision P-1040: the corporate module slice)

Commit reviewed: 5ef35cdfc7db25dfa7c0239e629b91d1a39abe35 (branch `claude/screens-corp-nav`). Independent reviewer, a fresh context that did not build the row.
Contract: the BACKLOG row CORP-NAV plus P-1040. No `concept.md` exists. The row is the contract (see Q4).

**0 Important, 3 Nit, 1 Pre-existing**

## What I ran
* `check_corp_nav_browser.ts` on my own isolated copy (corpnavrev, :4443, AI_LIVE=off, PLATFORM_IDENTITY=local): **40/40 passed, exit 0**. Copy stopped.
* My own layout-shift probe (Playwright, Owner of the Sample firm, Sample plan allows corporate cases), /home and /cases at 375, 1024 and 1440 px.
* My review of the screenshots from my run (on-worker-case-1440, on-employer-1440, on-employer-375), and a read of the diff, `case-access.ts` (caseScope), `clients.ts` (the Clients list's reach), `case-links.ts`, and the other suites that read the staff menu.

## The five questions asked of me
1. **Server gate and 404s: correct, no leak found.** `employers.ts:86,99`: the module check comes before any read, and off returns the same 404 body as an unknown id. `ofCase` (`:124-128`) applies caseScope *before* the module check, so off/on gives the same answer for a case the reader may not see. A person client's id is 404 (`displayKind: "COMPANY"`, `:100`), and so are another firm's client and case (firmId on every query; caseScopeWhere carries firmId). A case outside scope is shown by its number only, with no id and no name (`:111,117`), which is stricter than `Clients.one` (it lists every case id). The employers list reaches exactly what `GET /runtime/clients` already shows under the same key `agent/case:show`, so it adds no new reach. Proved by my run: Z lines 4-6 and N lines 9-16.
2. **Words and recording mode: fine.** "Employers", "Workers' cases", "Client code", "Open the client record", "not shared with you" are plain and match the Clients page ("Client code", clients.tsx:164). In recording mode the Demo group goes, no demo chrome remains, and the Sample banner is hidden (my run's recording line; its body text starts at the firm name). One wording point is Nit 3.
3. **The departure from the web-only touch list: accept (PR Q1).** A hidden link alone cannot give a firm on corporate 0 a 404. The gate must be on the server, and main has no reader for `corp_position.linked_case_id` or `corp_case_link`. "No new table" holds: the diff has no prisma, migration or schema file, and `limits.ts` is only imported. The one-workspace rule holds: every read is firm-scoped, with no workspace switch and no second menu.
4. **Test proof and race risk.** Each Done-when clause has a pass and a fail. Corporate 0 is proved by: menu absent at 1440 and 375, both addresses show the not-found body, the API answers 404. Corporate on is proved by: menu present in order, exactly two worker cases with the unrelated STREAM_CHANGED case excluded, each worker case names the employer and links back. The PR's mutation (`on()` forced true) turns the Z lines red. Race: `WORK_MENU` is unchanged, and the other menu suites (`check_bk384_names_browser.ts:117-121`, `check_film_firm_pages_browser.cjs:109-118`) assert inclusion and order, not an exact count, so a late group cannot fail them. `check_adopt05_nav_shell_browser.ts` now waits for the group. The visible cost of the late arrival is a layout shift (Nit 1).
5. **Employer line placement: acceptable.** `case-overview.tsx:157`: the line sits first in the Overview, left of its help mark and above the Readiness, Next step and Deadline cards (on-worker-case-1440). It reads as context for the case and fits in the existing row, so the line itself shifts nothing. It does not repeat the header's "Linked:" line, which reads `case_link`, a different table (case-links.ts:143).

## Findings
| # | Tag | Where | Bug class | Finding and fix |
|---|---|---|---|---|
| 1 | Nit | `web/src/modules/platform/frame.tsx:84,104` | late layout shift | The Corporate group arrives after `/runtime/corporate` answers. At 375 px the narrow menu sits above the page, so the new row pushes Firm, My account and the page down: a shift of 0.032 on /home and 0.037 on /cases (my probe; the sources are the `firm` and `account` navs). At 1024 and 1440 px it is about 0.005. That is a third of the 0.1 CLS line at narrow widths, on every staff page's first load. Fix: draw the group from the same first answer the frame already waits for (carry `corporate_on` with the `me` read), or hold the menu until both answers are in. |
| 2 | Nit | `tests/check_corp_nav_browser.ts:246-247` | test claims more than it checks | The line says "no … Sample pill", but its regex is `/Simulated\|Prototype\|Stand-in\|Acting as/`, with no Sample. Fix: drop "Sample pill" from the line's text, or add the Sample label to the regex (recording mode hides it, so it would pass). |
| 3 | Nit | `web/src/runtime/employer-page.tsx:97,105,107` | one thing, two names | The employer page calls the employer's case an "Employer filing", while the case-opening hint calls it "the employer's own LMIA file" (`runtime/clients.tsx:378`). Fix: choose one term for both, after a check with PRODUCT.md §3-§4 (rule 99, wording). |
| 4 | Pre-existing | /home and /cases at 1024 and 1440 px | layout shift over budget | CLS is 0.29-0.49 on /home and 0.13-0.16 on /cases, from `MAIN` (0.11-0.15) and Home's sections (0.16-0.35). These sources are not this diff's. Any JOURNEY_STRICT walk of Home fails the web.dev 0.1 line. This is for a later row. |

## Questions for the tech lead (left-out work, P-582)
* **Q1 (PR Q2), decide before Film 1 is recorded.** Every Sample plan allows corporate cases (solo 5, team 30, firm 120), so this PR puts "Corporate › Employers" (an empty list) into the Sample firm's menu. P-1040 says "Film 1 stays without corporate". The PR follows the row's rule exactly, and the fix is a Sample-plan data decision, so I list it as a question, not a finding. It needs a row or the founder's word.
* **Q2 (PR Q4).** No route writes `linked_case_id` or `corp_case_link`, so a firm cannot link a worker's case from a screen today. The data comes from SQL in the test and from CORP-GOLDEN for the Sample. An X-row is owed.
* **Q3 (PR Q3 and Q5).** I agree with keeping both: a position that has moved past CASE_LINKED still names its case, and the filing link opens the case page.
* **Q4.** No `concept.md` was written for two new pages. The row plus P-1040 were enough to judge correctness, but the states (empty, refused, more than 200) and the words were the builder's own choices with nothing to check them against. A short concept was arguably owed for a page this visible in Film 2.

## Journey test (reviewer, the one score for this check; kept in this file, since the caller allowed this one file)
Journeys, all as the Sample firm's Owner unless named:
(1) the main path: menu, Employers, the employer, a worker's case, back;
(2) a plan with corporate 0: no menu, the address shows not-found;
(3) the empty list;
(4) the wrong role, a Case officer with own cases only, who sees number only;
(5) the wrong firm by URL, which gets 404;
(6) a person client's id by URL, which gets 404;
(7) reload: the menu returns after its query.
Journeys 1, 2 and 4-6 were walked by the script in a real browser, plus my screenshots and probe. Journey 3 is code-read only. Journey 7 was seen in the probe (the group arrives about 600 ms after first paint).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 40/40; the walk goes from employer to case and back |
| Next step obvious | 1 | each case number is a link; the employer name on the case links back; "Open the client record" |
| Plain words | ½ | clear overall; "filing" against "LMIA file" (Nit 3) |
| Feedback and state | 1 | loading skeleton, empty text, refused and failed notices with Try again, the one not-found body |
| Correct data | 1 | counts 1 and 2; each case once; STREAM_CHANGED excluded; scope respected |
| Error recovery | 1 | Try again on a failed read; 404 has "Back to Home" |
| Accessibility and screen sizes | 1 | axe shows 0 serious or critical on both pages; keyboard Tab and Enter; no sideways scroll at 375 |
| Speed | ½ | reads are quick; the menu arrives late and shifts the page at 375 (Nit 1) |
| Visual quality | 1 | team look, tables match Clients (on-employer-1440, -375) |
| Trust and sources | 1 | no AI on these pages; Sample banner outside recording; nothing invented |
| **Total** | **9 / 10** | **Pass** (8 or more, no 0) |

To raise it: Nit 1 (speed), then Nit 3 (words).

## What I could not check
* A real screen reader, and 200 % zoom by hand.
* The BIC-01 to BIC-20 scorecard and D1-D20 were not scored line by line: there is no concept for them, and the slice is two read pages. D17 and D20 stay with the founder (simulated only).
* `graph.mjs` was not run (records only). `npm run typecheck` was not rerun (the builder reports PASS; skipped to save memory).
* `check_bk384_names_browser.ts` was not run (it needs PLATFORM_SYSTEM_IDENTITY=local); I read it, and it asserts inclusion, so the new group does not break it.

Reviewer: Approve 5ef35cdfc7db25dfa7c0239e629b91d1a39abe35
