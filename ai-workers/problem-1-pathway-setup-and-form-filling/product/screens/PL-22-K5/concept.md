# PL-22-K5 — the case page as a case home (concept addendum to IR-6)

Row PL-22-K5 (BACKLOG, founder A631 "for your recommendation, yes"; PL-22a audit K5; ledger K-16 "record home: summary, status, one next step; details in drawers", A630 latest decision wins). An addendum to `screens/IR-6/concept.md`: IR-6's Overview, index and panels stay; only the header above them changes.

## Job
The case officer opens a case and sees, without reading, whose case it is, whether it is open, the one next step and who is in it. Everything else that used to sit in the header is one keyboard or mouse action away.

## Layout (1440 px, first viewport)
1. **Title and one status:** "Priya Raman family · Visitor visa" + the case status pill (Open, Closed, Withdrawn). The At-risk mark stays beside it only while a government due date has passed (an alarm, not a second status); the closing line stays under it for a closed case.
2. **Details** (one line, `FoldOut`, the app's one fold-out, BK-2): "Details · IDs, client, team, questions". Closed by default; Tab reaches it, Enter or Space opens it; its open state is kept per case in this browser (`xr-case-details:<case id>`). Inside, in this order: case number, the firm's reference, the release pill; the client line (the client's cases link, or the employer and its contacts); the case team chip with "Case team"; the employer-case line; the household's question counts (the 485-question line) and the "To confirm" tab links; the notes line.
3. **The Next step panel** (IR-6's three cards, unchanged): Readiness · Next step (the page's one filled button) · Deadline.
4. **People cards:** one card per person on the case (name, role), and the Client questionnaire card beside them with its hand-off button (unchanged words and states).
5. At 1024 px and up the home fills the first screen (`min-height: 100svh - 12.5rem`), so the index row closes it and People and filings starts below the fold. At 375 px everything stacks; no minimum height.

## Rules
* Nothing is removed: every field and control of the old header is in Details with its own hooks (`data-case-number-h`, `data-case-client-line`, `data-testid=case-team` …).
* No new data, no new endpoint, no new words for values; the people cards read the case's own people (as the old people line did).
* The people cards change nothing: people are changed in People and filings only.
* Removed words (review r1 nit 3): IR-6's one-line people summary ("Priya Raman, Partner, 2 children") became the people cards, and the Overview line's questionnaire state words ("Client questionnaire: answered and confirmed") are gone: the Client questionnaire card beside the people cards says the same state in its own words, and the Next step card carries the step. `peopleLine` stays in `case-overview-rules.ts` with its IR-6 unit lines (no page uses it now).

## Clicks (the row's "same number of clicks or fewer")
Unchanged: the next step, the hand-off, the index, every panel. One more click the first time on a case, then none (kept open per case): "Case team", the client's cases link, the release pill, "Choose employer case…", the "To confirm" tab links (the Next step's "Confirm the answers" reaches the same place in one), the notes line (the index's Notes reaches the same place in one). Raised as a question to the tech lead in the PR: the row asks for both "closed by default" and "same clicks or fewer", which cannot both hold for controls inside a closed fold-out.

## Tests
`tests/check_pl22_k5_case_home_browser.ts` (words in the first viewport at 1440 ≤ 120; the home's parts in view; People and filings not; Details closed, every field inside it once, opened by Tab + Enter, closed by Space, kept per case; axe serious/critical 0 at 1440 and 375; no sideways scroll at 375).
