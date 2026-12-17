# Journey test, reviewer role: CORP-FILTERS (R1.80, P-1040), 16 Dec 2026

Commit `01babc33550ed29bc660abc26519a84d4500159b`; isolated copy screens_corpr on :4447 (PLATFORM_IDENTITY=local), stopped after. Headless Chromium, signed in as the Sample firm's case officer. Screenshots: `screens/CORP-FILTERS/screenshots/` (`rv-*` are mine; `01`-`04` from the row's check).

## Journeys
1. **Main (case officer):** "Show me only my corporate clients, then my individual cases." Clients → Corporate → count line "2 of 2 corporate clients shown", only Companies; Cases → Individuals → only individual cases, "N individual cases shown". Held (row's check DW1, DW2; my walk at 1440 and 1024 px).
2. **Alternate, search inside a kind:** search a worker's name under Corporate finds its case; under Individuals "No individual case matches …". Held (DW3).
3. **Linked address:** open `/cases?kind=corporate&q=…` in a new tab: Corporate pressed, search filled, one row. Reload keeps it. Held (DW3).
4. **Empty:** Corporate on a firm with no Company clients: "No corporate clients yet · A corporate client is a Company · Show all clients". Held (`rv-clients-corporate-empty-1440.png`).
5. **Error, bad input:** `?kind=company` in the address shows All; the API refuses it 400 "Give kind once: individual or corporate." Held (DW3, DW5).
6. **Wrong plan:** a firm whose plan has no corporate cases sees no filter; a `?kind=` address shows every row and drops the kind. Held (DW4).
7. **With the At-risk filter:** At risk + Individuals: "No individual case is at risk"; + Corporate: "No corporate case is at risk". Held; the "At risk (N)" button count does not follow the kind (review Nit 1).
8. **Recovery, Back:** choose Corporate, press Back: leaves the list (to /home), since the choice replaces the address entry. Matches the search's behaviour; the PR's "Back keeps it" wording overstates (review Nit 3).
9. **Keyboard and sizes:** Tab reaches the filter after the menu; Enter and Space choose (DW1, DW2); no sideways scroll at 375, 1024 and 512 px CSS (200 % of 1024) on both lists.
10. **Screen boundary:** a filtered row opens its case as before; the employer page link is CORP-NAV's row, not tested here.

## Data underneath
API totals equal the database counts written from the rule in SQL: clients all 8 = 6 individual + 2 corporate; cases all 7 = 3 individual + 4 corporate (the LMIA file, a Company's case, a worker linked by an LMIA position, a worker linked by a WORKER_PERMIT case link). A read-only filter: nothing written, no audit line expected. Firm and staff scope still applied on the server (runtime.ts:1223, clients.ts:105).

## Break it
Doubled `kind` (400), unknown kind (400 in words; address reads All), plan switched off mid-session (filter gone on next load, address cleaned, skeleton rather than a flash of filtered rows), very long search under a kind (existing 80/200 caps apply). No Blocker or Major found.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-3 |
| Next step obvious | 1 | Empty state offers "Show all …" |
| Plain words | ½ | Two unnamed "All" buttons side by side on Cases (`rv-cases-individual-1024.png`) |
| Feedback and state | 1 | Count line names the kind; pressed state; skeleton while loading |
| Correct data | 1 | Counts equal the database's (37/37) |
| Error recovery | 1 | Bad kind refused in words; bad address falls back to All |
| Accessibility and screen sizes | 1 | axe WCAG 2.2 A/AA clean; keyboard; 375/1024/200 % |
| Speed | ½ | Lists answered within my 1.2 s waits; LCP/CLS not measured (JOURNEY_STRICT blocked by the pre-existing /api/demo/status 403) |
| Visual quality | ½ | Two filter groups run together with no visible names |
| Trust and sources | 1 | Sample banner shown; no AI; no immigration value added |

**8.5 / 10, no 0: pass.** To raise it: name the two groups on Cases (or "All kinds"), and fix the /api/demo/status 403 so a strict timing run can be made.

## Not tested
A real screen reader; an intended user's unaided walk (D17, D20 with the founder); an at-risk case under a kind (none at risk in the Sample data); a visible headed browser (headless only in this cloud copy).
