## 8. Best of the team: what the partner build does better, and what we adopt

The founder asked on 10 Dec that we "be better from every angle". A read-only sweep on 10 Dec compared the partner team's newest front-end capture with our `prototype/studio/web/src`. That capture is `code/` ERv2 frontend at 24cae6b, taken 28 Oct 2026; the 28 Oct API capture has no screens. **37 screens or patterns** are better on their side or missing on ours. Each one is a row ADOPT-01 to ADOPT-37 in §9, with their file paths, their test evidence, what we have, the adoption step and a size. Teams only: no person is named.

**How to read it.** In 123 of their files the screens show a "mock" notice, and several areas have 0 tests: client portal, e-signing, invoicing, tasks, automation, firm dashboard. Where theirs is a mock and ours is Works, what they have better is the layout or the interaction, not the proof. Where we are ahead, there is no row: trust and client money, booking with Google calendar sync, workspace tabs, the configurator and its runtime proof.

**Best first (proposed essential):**
* Error page per route (ADOPT-03), code split per route (04) and a WebKit smoke run (16). Each is small and makes the product feel solid.
* Navigation shell with breadcrumbs (05), list chips and pagination (06), a settings hub (13) and a shared "no access" screen (19).
* A client portal that collects every client task (02, Charter scope), the client document % meter (10) and a phone bottom bar (11).
* A search results page (07), a calendar month view (08), Home panels for attention, workload and stages (09), and pipeline funnel reports (24).
* Template guards and version compare (12), and a session list (14).

**Proposed not essential, for the founder to decide:** French (01, 31: P-960 (5) puts French after launch; their parity check goes into I18N-1), the developer API-key page (27), the three-pane inbox (23), drag reorder in the program tree (30), full offline install (15) and component unit tests (37). A drawn signature (34) is a founder choice.
