# Review: PL-3 Pricing proof (G12 PRICING-PROOF), head d0b10713ae762083751a153c603414cfec8d48ae

1 Important, 2 Nit, 0 Pre-existing

Round 1, a fresh whole-head review against origin/main 0fed41941. Non-risky PR: no money path changed, no permissions, schema, migration, CI or merge rules. Read first: root REVIEW.md, the screen-review and journey-test skills, the PR body, `git diff 0fed41941...d0b10713 -- ai-workers`, and CAPABILITIES rows R1.1, 1.3, 1.4, 1.8, 1.14, 1.22, 1.34, 1.65, 1.90, 1.91 and 1.97 plus BUGS QA-897 on this head. PL-3 has no `screens/PL-3/concept.md`, so the backlog row (Lead 56) serves as the concept.

## What I ran (isolated copy rv_pl3 on :4598, never :4400; live AI off, US$0, no priced button)
* `check_pl3_pricing_claims.ts`: 8/8 passed, exit 0.
* `check_pl3_pricing_browser.ts rv_pl3 4598`: 13/13 passed, exit 0. Each plan card shows 4 items (seats and three `platform_plan_limit` rows). The test changes the table, reloads, and the card shows "Up to 4,321 active individual cases" and "Unlimited file storage". The same check fails before the change. /trust returns 200 but shows "Page not found" (the dependency on IR-8, the public Trust page in #5631). No "(Sample)" appears on Pricing and the ribbon is shown. Axe finds nothing at 1440 or 375 px.
* `journeys/j_89.ts rv_pl3 4598`: 17/17 passed.
* My own Playwright walk (scratchpad, headless):
  * Widths 1440, 1024, 400, and 1024 at 200% zoom (512 CSS px): no sideways scroll, axe (WCAG 2.2 A/AA) found 0 violations of any impact, load 290 to 330 ms, no console or page error.
  * Heading tree: H1, then H2 plan name with H3 "What's included", then H2 "How we protect your firm's data" (screen-reader only), then H2 "Questions".
  * Keyboard tab order: period switch, then 3 plan buttons, then 3 strip links, then Sign in, then footer. The strip link shows a 2 px focus outline. Enter on a strip link opens /trust. Back returns to Pricing.
  * Team's button opens Sign up, which still shows "Team (Sample)".
* GET /api/public/plans: each plan adds only `limits: [{metric, limit}]` for active plans, for example team: individual cases 150, corporate cases 30, storage 25600 MB. These are plan-catalogue values; no firm data, ids or plan ids are exposed. **No leak.**
* Not run: pf5s1, pf16, ir13 and j_19 (the PR body reports them green), `graph.mjs` (it writes GRAPH.md into the repository), api `tsc`. The run left only git-ignored files in the repository: browser-check screenshots in `product/screens/PL-3/screenshots/` and `studio/var/isolated-logs/rv_pl3-api.log`. The tree is clean and HEAD is still d0b10713.

## Findings

**1. Important: overclaim beyond the capability row (rule: claims only on CAPABILITIES rows).** `web/src/modules/platform/signup/pricing-claims.ts:304` (strip "walls") and `:317` (FAQ "Can another firm see our clients?") say "Each request works only inside its own firm" / "inside your firm" as settled fact.
* What R1.4 (each query runs inside its firm; Works) proves is narrower: "A request's firm is set for its database session from the signed-in person only; a query with no firm set returns nothing".
* The broader sentence is what R1.3 (walls between firms) covers, and R1.3 is Partial. Its open Major QA-897 shows that a database session with sample-solo's firm set still reads 1 row of sample-firm's `runtime_case` (BUGS.md:346, 7 Dec re-test on 38064eb3).
* A firm reading "Can another firm see our clients?" gets a flat reassurance, then a qualifier that contradicts it.
* The claims scan cannot catch this. `check_pl3_pricing_claims.ts:195` accepts any text that contains "being proven" anywhere, so one hedge clause clears an unhedged sentence that rests on the same claim.
* Fix: use R1.4's own words. For example, strip: "Each request's firm is set from the signed-in person; a query with no firm set returns nothing. Walls around case files are being proven." FAQ: the same opening, then the existing R1.3 sentence. Optionally, have the scan require the pending words in the same sentence as the Partial claim.

**2. Nit: unhedged title on a Partial row.** `pricing-claims.ts:301` gives the strip link the title "Hosted in Canada" with no qualifier, yet the claim rests partly on R1.1 (hosting in Canada; Partial: staging green, production skipped). The body text hedges ("at launch"). The scan checks only `c.text`, never `c.title` (`check_pl3_pricing_claims.ts:195`). Fix: use the row's own wording "Canada hosting" as the title, and have the scan check `title + text`.

**3. Nit: wording broader than R1.8 (audit trail).** `pricing-claims.ts:306` says "Every change recorded with who and when", but R1.8 (an audit trail nobody can edit) covers "every create, change and delete on PF/FO tables", that is, the platform and front-office tables. Fix: "Every change to firm and front-office records is recorded with who and when; …".

## Judgements asked for
* **Strip and FAQ claims against the rows:**
  * canada / where: R1.65 (Canada storage) and R1.14 (backup copy in a second Canadian region) are Works; R1.1 is Partial and hedged "at launch". Supported.
  * walls / other-firms: see finding 1.
  * chain: R1.8 and R1.97 (tamper-evident chain) are Works. Supported apart from Nit 3.
  * trial-end: R1.90 and R1.22, unchanged text.
  * change: R1.91.
  * leave: R1.22 ("the Owner of a firm on hold or cancelling downloads its full data") and R1.34 (one person's export). Supported.
  * "Unconfirmed: no counsel." appears on exactly the three legal answers.
  * The pinned statuses match CAPABILITIES.md on main (checked by hand).
* **Plain plan names with no demo-mode switch:** this meets the row. No demo-recording switch exists on main (IR-1 is unmerged). The page still says Sample twice: the IR-2a ribbon on every page and the lead line "Plan names and prices are Sample." (pricing-page.tsx, lead `<p>`). So AGENTS rule 4 (anything not official is labelled Sample) holds. Not a finding.
* **Public API addition:** no leak (see above). The zod `.default([])` keeps an older answer parseable.
* **qa's j_89 and pf5s1 test changes:**
  * W1 now compares against `plainPlanName(stored name)`. That imports product code, but P4 of the new check asserts independently that no "(Sample)" appears, so the coverage holds.
  * W3 and QA-741 (no stray digits on a card) now also allow the plan's stored limit digits, read from the database at run time, not from the page. The allowed set grows only by those digits, for example a stray "30" on team would now pass. That widening is inherent to showing the limits and small. Not a weakening worth a finding.
* **Accessibility:**
  * The trust strip is a labelled `section` with an sr-only h2. The FAQ uses `dl/dt/dd`. Plan cards use h2 plus h3.
  * Link text is distinct across the three strip links, and focus is visible.
  * Axe finds 0 violations at all four widths.
  * Before this PR, the FAQ questions were h2s; as `dt` they drop out of heading navigation. That is acceptable.

## Questions (left-out work, for the Lead)
* The /trust links show "Page not found" until IR-8 (#5631) merges, as the brief accepts. The browser check turns into a hard fail once `routes.tsx` routes /trust; if IR-8 routes it in another module's file, the check will also fail loudly. Re-run it after IR-8 merges.
* Sign up still shows "Team (Sample)" right after Pricing shows "Team" (declared out of scope). Is a row needed for consistency?
* The pinned statuses in the claims scan will not notice if qa moves R1.4, R1.8 or R1.97 back to Partial (IR-8 precedent). Accepted as designed.

## Journey test (reviewer, the one score for this check)
Journeys: (1) a firm Owner compares plans and reads what each holds; (2) the same person checks trust, follows a strip link and comes back; (3) reads the five questions; (4) starts a trial from the Team plan into Sign up; (5) the same at 1024 px, at 200% zoom, at 400 px, and keyboard-only; (6) recovery: back from /trust, reload. Break-it: the plan table is edited live (P1 of the check), and a null or zero limit is covered by `pricing-included.ts`.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 4 items per plan, read from the table; trial reached Sign up |
| Next step obvious | 1 | one filled button (Team); strip links underlined |
| Plain words | 1 | "Up to 150 active individual cases", "25 GB of file storage" |
| Feedback and state | 1 | loading, error and prices-unavailable states kept |
| Correct data | 1 | cards equal the table; a live edit shows after reload |
| Error recovery | ½ | strip links land on "Page not found" until IR-8 |
| Accessibility and sizes | 1 | axe 0 at 4 widths, logical tab order, visible focus |
| Speed | 1 | about 0.3 s to cards |
| Visual quality | 1 | clean cards, strip and two-column FAQ (1440 and 512@2x screenshots) |
| Trust and sources | ½ | Sample labelled and counsel line present; walls wording overclaims (finding 1) |

**Score 9/10, pass (no 0).** To raise it: fix finding 1 (trust), and IR-8 merging (recovery). Not tested: a real screen reader, and an unaided walk by an intended user (D17 and D20 stay with the founder). The BIC scorecard does not apply: this is a public platform page, not a case-side screen (EXPERIENCE §6 scope).

## Verdict
Changes: fix finding 1, the walls and other-firms wording in `pricing-claims.ts:304` and `:317`, so it says only what R1.4 proves. Nits 2 and 3 are optional.

Reviewer: Changes d0b10713ae762083751a153c603414cfec8d48ae

## Answers (builder, round 1)
* I-1 fixed: the walls strip line and the other-firms answer now use R1.4's own words ("Each request's firm is set from the signed-in person; a query with no firm set returns nothing") before the R1.3 "being proven" sentence; the claims scan gains a check that no line says "only inside" a firm (9/9).
* N-2 fixed: the strip title is "Canada hosting" (R1.1's words); the scan now reads title and text together.
* N-3 fixed: "Every change to firm and front-office records is recorded with who and when" (R1.8's scope).
* Browser check on a fresh copy after the fixes: 13/13 (exit 0).
