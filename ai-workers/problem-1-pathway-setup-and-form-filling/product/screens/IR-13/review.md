# IR-13 review: public Terms, Privacy and Data Processing pages and a footer (screens lane)

Reviewer (fresh context, did not build it) · round 1 · commit `08280c263cbe7a55f8d9822df69d1562950cfa1f` on `claude/screens-ir13-terms-privacy` · 7 Dec 2026 · copy http://localhost:4613 (`xr_studio_screens_ir13`), live AI off, US$0, no priced button pressed.

**Summary: 2 Important, 2 Nit, 0 Pre-existing.** Verdict: **Ship after fixes** (Changes). This counts as risky under REVIEW.md §5 only because `signup-page.tsx` is a sign-in/sign-up file; there the change is just the footer, so the risk is low.

## Done when, proved?
* **Sign-up's links land on these pages, and the version shown is the recorded one:** proved. `tests/check_ir13_legal_browser.ts 4613 xr_studio_screens_ir13` gave **39/39 PASS**. L1 reads the version and url from `platform_terms_version` itself, then publishes a new version and sees sign-up and the page both switch to it. That test would fail without the routes. I also walked it by hand (below).
* **QA-867 (sign-up's terms links opened "Page not found"):** the root cause is fixed. Routes now exist at the three urls the migration recorded (`routes.tsx:52-54`). The sign-in terms gate (`terms-gate.tsx:93-98`) uses the same urls, so its links now work too.
* **Every section is marked "Unconfirmed: no counsel" and the wording is labelled Sample:** met (L2, plus the screenshot).
* **"Claim nothing CAPABILITIES does not show as Works":** **not met.** See I1 and I2.

## The builder's choices (judged)
* Pages stay at `/legal/*`, and `/terms` and `/privacy` redirect there. **Sound.** The table is insert-only and no migration is allowed. The redirects use `replace` (L3).
* The version comes from GET `/api/public/plans`. **Sound.** It uses the same `currentVersions` rule sign-up records against (`terms/service.ts` header), so the page and the tick cannot disagree.
* The footer is a component on Pricing, Sign up (form view) and the legal pages, not in `frame.tsx` or `App.tsx`. **Acceptable** given IR-3 and IR-1 own those files. The pages left out are listed under Questions.
* The edits to `pricing-page.tsx` and `signup-page.tsx` are one import plus one `<PublicFooter />` each, so they stay clear of IR-9's hunks.

## Issues, ranked
**I1 · Important · bug class: claim beyond the product (wrong data)**
* Where: `web/src/modules/platform/legal/legal-text.ts:18`. The Terms of Service say "Each person the firm invites accepts these terms for their own use."
* Why it is wrong: the product does not do this. The terms of service bind the firm, only an Owner accepts them, and "A non-Owner is never blocked by them" (`api/src/platform/terms/service.ts:6-7,14`). The staff invitation page (`staff/accept-page.tsx`) has no terms tick. R1.100 (recorded acceptance of our terms) covers the Owner at sign-up and the sign-in gate, nothing for invited staff.
* Fix: replace it with what is true, e.g. "The firm's Owner accepts these terms for the firm; the people the firm invites use the service under them." Or delete the sentence.

**I2 · Important · bug class: unbacked security and processor claim**
* Where: `legal-text.ts:43` says "People at ExpatReady who handle the firm's information are bound to keep it confidential". `legal-text.ts:33` and `:44` say service providers are used "under written terms".
* Why it is wrong: these state that staff confidentiality undertakings and written provider agreements exist. No CAPABILITIES row, decision or record shows either. A staff confidentiality obligation is an organisational security measure, which the row bars.
* Fix: say these are not settled yet, as `:34` already does for the contact ("Which service providers are used, and on what terms, is not settled yet"), or drop the sentences. The Sample and no-counsel marks stay.

**N1 · Nit · bug class: imprecise wording (rule 99, business language)**
* Where: `legal-text.ts:31` says "such as a sign-in link or a verification code".
* Why: staff sign in with a password, and two-step sign-in is Partial (R1.5). The email the product actually sends at sign-up is the email-check link.
* Fix: "such as the link that checks your email address or an invitation".

**N2 · Nit · bug class: test proves nothing**
* Where: `tests/check_ir13_legal_browser.ts:100`. The check "a signed-in staff page has no public footer" runs with no session, so it only checks a signed-out `/home`.
* Fix: sign in first (any helper used by other tests), or rename the check to what it proves.

## D1–D20 (1–5)
| D | Score | One line of evidence |
|---|---|---|
| D1 Requirement fit | 4 | The row is met except the CAPABILITIES clause (I1, I2) |
| D2 Data integrity | 4 | Version read live, never typed; the page claims an acceptance that does not happen (I1) |
| D3 Reuse | 5 | Reuses `Plans`, `call`, `Frame`, `Notice`; one `NO_COUNSEL` constant |
| D4 Rule integrity | 4 | The same current-version rule as sign-up; L1-fail proves a new version switches both |
| D5 Stability and recovery | 4 | With the API down: "The current version could not be read just now.", text still shown; no retry button |
| D6 Freshness and governance | 4 | Version is live; the words are not stored per version (Question 2) |
| D7 AI trust | N/A | No AI on these pages |
| D8 Orientation | 5 | Header and breadcrumb name the page; tab title "Terms of Service · ExpatReady" |
| D9 Flow | 4 | Opens in a new tab from sign-up; footer moves between the pages |
| D10 Language | 3 | Plain, but I1, I2 and N1 wording; raw version token "sample-2026-11-15" |
| D11 Feedback and state | 4 | Loading ("Reading the current version…") and error states present |
| D12 Visual quality | 4 | Clean, readable measure (screenshot at 1440 px); footer is wider than the article |
| D13 Accessibility and responsive | 5 | axe clean on all three pages; 400, 720 (≈200 % zoom), 1024 and 1440 px have no sideways scroll; footer links have a visible focus ring |
| D14 Team look | 4 | The app's frame and tokens |
| D15 Speed | 5 | Pricing loads with the footer in 268 ms |
| D16 Testability | 4 | One browser check with pass and fail cases; N2 |
| D17 First use | simulated only | No intended user walked it |
| D18 Provenance | 5 | Sample and no-counsel marked on every section, the page and the footer |
| D19 Closure | 4 | Closes QA-867; the footer is missing on some public pages (Question 1) |
| D20 Pain solved | simulated only | Founder's walk |

**BIC-01–BIC-20 (EXPERIENCE §6):** N/A, all 20 checks. These are public platform pages, not case-side screens (§6 scope).

## Walk (1440 px, plus keyboard, 1024 px and 200 % zoom)
Pricing → Start free trial → Sign up shows the three links with their versions. Each link opened its page in a new tab at `/legal/*`, and each showed the same version that sign-up shows. The footer took me Pricing → Privacy → Data Processing → Terms, and each landed. Keyboard: Tab reaches the four footer links in order. The one console error came from my own forced 500 on the plans API. Screenshots are in the reviewer's scratchpad (git-ignored).

## Questions (left-out work, P-582)
1. The footer is not on the other public pages: sign in (`/account`), `/sign-up/verify`, `/sign-up/invited`, `/invitation`, and Sign up's "Check your email" view. These need an X-row once IR-3 (frame.tsx) lands, or a footer placed in the frame.
2. The table keeps a version and a url but no text. The page shows "Version X" over words that stay the same whatever X is. Storing the text per version needs a schema row.
3. `qa/GRAPH.md` lists no `/legal/*` page. The graph tool did not pick them up, so I could not run the graph check for them.

## What I could not check
A real screen reader; an intended user's unaided walk (D17, D20); the signed-in view of a legal page (no session helper used).

**Verdict: Changes.** Fix I1 and I2 before Approve.

Reviewer: Changes 08280c263cbe7a55f8d9822df69d1562950cfa1f

## Round 2 (diff only: `08280c26..91ec01dab323d87209603771f448e3e3f38ed2d4`)
**0 Important, 1 Nit, 0 Pre-existing.** I read only that diff (`ca3e2e91` answers my review; `91ec01da` fixes the breaker's findings).

**Round 1 findings**
* **I1: fixed.** `legal-text.ts:19` now reads "The people the firm invites use the service under these terms." It no longer claims invitees accept anything. This fixes the root cause.
* **I2: fixed.** The confidentiality sentence and both "under written terms" are gone. In their place: "Which providers, and on what terms, is not settled yet." (`:34`) and one Data Processing Terms section saying safeguards and providers are not settled yet (`:44`). Neither makes a security or provider claim.
* **N1: fixed** (`:32`). The new wording, "the link that confirms an email address at sign-up", matches the Check your email page ("a link and a 6-digit code").
* **N2: fixed** (test `:109`). The check is renamed to what it proves.

**New in the diff (breaker F1, F3, F4, F8), checked on the rebuilt copy at 1440 and 400 px**
* **F1** (`legal-page.tsx:22-34`): the page names a version only when that version's recorded url is this page and the version is the one the text was written for (`writtenFor`). Otherwise it says the text is not here yet, or links to where the version lives. I saw all three cases live:
  * `/legal/terms`: "The current version is sample-ir13-…; its text is not on this page yet. The text below is version sample-2026-11-15."
  * `/legal/privacy` links to its https address through `safeUrl`.
  * `/legal/data-processing` names its version.
  * This is sound and more honest than round 1's page, which put the old words under a new name. Sign-up still names the recorded version, so the row's "Done when" still holds.
* **F3:** `aria-live="polite"` is on the version line. **F4:** `[overflow-wrap:anywhere]`; no sideways scroll at 400 px. **F8:** `<PublicFooter />` on Check your email (`signup-page.tsx:108`), outside the form and inside the same Frame.
* No page errors.

**N3 · Nit · bug class: test not rerunnable**
* The test passes on a fresh copy (builder: 40/40), but a second run on the same database stops: `6/7 passed`, "waiting for locator('[data-legal-version-name]')". Its own earlier run leaves a newer Terms version current and a Privacy version recorded at another url. After F1 the pages rightly stop naming a version, but L1 still expects the seeded one.
* The table is insert-only, so the test cannot clean up after itself.
* Fix: in L1, expect the state `recorded()` implies: the name only when the version equals `writtenFor` and the url equals the page's path. Or say in the header that the test needs a fresh copy each run.

**Journey score (round 2): 9/10, pass.**
* Correct data rises to 1, because I1 is fixed and F1 stops old words showing under a new version.
* Plain words stay ½: the version still shows as a raw token.
* Error recovery stays ½: no retry button.

**Verdict: Approve.** No Important is open. N3 is optional.

Reviewer: Approve 91ec01dab323d87209603771f448e3e3f38ed2d4

## Round 3 (diff only: `91ec01da..6332c05fb6aa6b031e480c39bd91d7c28dccbcd4`)
**Rule note (REVIEW.md §6):** a push after Approve counts as a round, so this is round 3. Round 3 needs the tech lead's written `Lead allows round 3:` line. I found none in the PR comments (REST, 7 Dec) or in the branch's records. The ask reached me relayed by the coordinator ("Lead 45 asks"). This verdict counts only once that line is posted on #5628. Otherwise the tech lead picks a fresh reviewer (`Fresh reviewer:` line).

**0 Important, 1 Nit, 0 Pre-existing.**
1. **No app or test file changed: confirmed.** `git diff --stat 91ec01da..6332c05f -- '*/prototype/*'` is empty. Only three records files changed: `qa/reviews/claude-screens-ir13-terms-privacy.pr-body.md`, `screens/IR-13/break-report.md` and this file. This file matches my round-2 text exactly.
2. **The PR body answers every finding.**
   * Mine: I1, I2, N1 and N2, each "fixed in ca3e2e91". All four match what I checked in round 2.
   * Breaker fixes: F1, F3, F4 and F8, each "fixed in 91ec01da".
   * Breaker reasons: F2, F5 and F6 each carry a reason I accept (the frame and `App.tsx` belong to IR-3 and IR-1; the tab name is IR-9's; each section carries its own mark). F7 is tagged Pre-existing (the app's catch-all page).
   * N3: the reason holds. `tools/isolated.sh:5,75` drops and recreates the database on each `start`, and the test's usage line starts a copy.
   * R2-1, R2-2 and R2-3 each carry a reason or "listed only", plus question 3.
   * The round-2 summary ("reviewer Approve, 0 Important, 9/10") is accurate.

**N4 · Nit · bug class: stale claim in a record (same cause as N2, plus F1)**
* Where: the body's "Done when" section, two places.
  * The L4 bullet still says "a signed-in staff page has none". After N2, the check claims only a page with no session.
  * The first bullet still says the page names "the new one, not the old" after a new version. Since F1, the page says the new version's text is not here yet, and shows the old version's text and name (the F1 bullet just below says this correctly).
* Fix: reword those two lines to match the test's current names.

**Verdict: Approve** (no open Important; N4 is optional), on the condition in the rule note above.

Verdict: Approve 6332c05fb6aa6b031e480c39bd91d7c28dccbcd4
