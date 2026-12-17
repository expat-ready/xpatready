# ADOPT-05 journey test (reviewer, 12 Dec 2026)

Commit tested: 1df9d96c48c80071cf2e71d7d1d51d7ce55b39ae, on an isolated copy on :4445 started from a clean worktree (`AI_LIVE=off PLATFORM_IDENTITY=local`) and stopped afterwards. US$0, no live AI. Browser: headless Chromium through the house launch options. No visible-browser walk was possible in this sandbox, so the steps were driven by Playwright with only what a person sees (links, trail, headings).

## Journeys
1. **Owner finds Team (main path).** Sign in as the Owner, open Home, find "Team" under "Firm settings" and open it. Expected: trail "Firm settings › Team", one h1 "Team". **Held:** 1440 and 1024 screenshots; trail checked on :4445.
2. **Owner by keyboard only.** From the menu's first link, Tab to Team and press Enter. **Held** (new check, keyboard line).
3. **Case officer (wrong role).** The menu lacks Team, Licences, Security, Offices, Branding and the other keyed entries. Team by URL shows "Not available" (the server refuses). **Held** (BR-2 lines; `adopt05-officer-team@1024.png`).
4. **Phone width (375).** Four one-line rows that scroll sideways, then the Demo box; no page scroll sideways. **Held**, but the heading sits lower (four rows instead of two), as the concept accepted.
5. **A My account page.** Availability's trail starts "My account". **Held.**
6. **An area page (Leads).** It keeps its own first crumb "Sales". **Held.**
7. **Every Work-list entry opens its page** (bk384 N3 walk). **Failed:** the check stops at Clients because its selector still looks inside the Work landmark (review finding 1). By hand-reading, the product links work: Clients and Cases are in "Clients and cases", Web form in "Firm settings".
8. **Workspace tabs (PF-31).** Menu links open or focus a tab. **Held:** pf31 76/76.
9. **Reload and back.** The menu is a pure render of the config, and reload keeps it (pf31 and pf5s passed). Nothing to save, so there are no duplicates or races to break.

## Data underneath
No API, schema or data change. `/platform/me` keys drive the visible set, and the Case officer's keys lack `agent/staff:manage`, as the check asserts.

## Break it (short)
* Wrong role by URL: Team as Case officer is refused on the page.
* Long labels: "Automatic messages" and "Security & your data" fit the 13 rem column at 1024.
* Self-link: Home's trail "Work" links to Home itself (Nit 3 in review).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2 |
| Next step obvious | 1 | four named groups; Team at a glance |
| Plain words | 1 | headings exactly per concept §5 |
| Feedback and state | 1 | active entry highlighted; trail names the group |
| Correct data | ½ | right set per role, but the bk384 walk cannot confirm every Work link (J7) |
| Error recovery | ½ | refusal page fine; a named regression check crashes instead of reporting (J7) |
| Accessibility and screen sizes | 1 | axe 0 serious or critical at 375/1024/1440; keyboard; one line per row |
| Speed | 1 | no new requests; pages render as before |
| Visual quality | ½ | 375 menu now four rows above the heading; Home self-link |
| Trust and sources | ½ | N/A for AI; group crumb with no link (Firm settings) reads as plain text, consistent |
| **Total** | **7.5/10** | |

**Verdict: below pass (8).** No criterion is at 0. To raise it: fix bk384:136 and rerun it (Correct data and Error recovery to 1); drop the Home self-link (Visual quality).

Could not test: a real screen reader, 200 % zoom, a person's visible unaided walk (D17/D20 stay with the founder).

## Round 2 rescore (head 32b1ffab6b)
J7 is fixed: `check_bk384_names_browser.ts` is 34/34, exit 0, on the reviewer's own copy on :4446. Every Work-list and Demo link opens its page with no refusal. Correct data goes from ½ to 1 and error recovery from ½ to 1. Nothing else changed in the diff. **Total 8.5/10.**
