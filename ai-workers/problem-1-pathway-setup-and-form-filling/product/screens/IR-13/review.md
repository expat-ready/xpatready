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
