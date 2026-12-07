# IR-13 fresh review (REVIEW.md §6) at 94b97670ec689bbae90dd9fa3b7f0bc03cf9ce6c

Fresh reviewer: I had no earlier round on #5628. I reviewed the whole diff `origin/main...94b97670` and did not read
`review.md` or `break-report.md`. Running copy :4616 (`xr_studio_ir13_fresh`, PLATFORM_IDENTITY=local), live AI off, US$0, no priced button pressed.
I walked the pages at 1440 px before the test ran. Journey report: `journey-test-fresh-2026-12-07.md`.

**Summary: 2 Important, 3 Nit, 2 Pre-existing.** The pages, routes, version logic, footer and test are sound. The test passed 40/40 (exit 0)
and its Mutation line is present. Two sentences in the Sample legal text say things about the product that are not
true or not proved. The row forbids that: "claim nothing product/qa/CAPABILITIES.md does not show as Works".
Verdict: **Ship after fixes** (both fixes are one-line wording changes in `legal-text.ts`).

## Findings
1. **Important** (product claim not proved): `web/src/modules/platform/legal/legal-text.ts:24`. The text says "The firm's Owner can cancel the plan from Plan and billing." In `qa/CAPABILITIES.md:164`, row R1.91 (Plans, change, cancel, invoices) is **Partial**. Its clause c2 ("card, invoices and cancel through Stripe's hosted portal from Plan and billing") is marked "**not** on Stripe test mode" and is proved only on recorded answers. R1.22 (Suspend, cancel, hold) is also Partial. This also makes the PR body's item 3 untrue (`pr-body.md:13`: "no claim … none is Works"). Fix: drop the sentence, or write "How a firm ends its plan is not settled yet." Mark it Unconfirmed: no counsel, as the other sections are.
2. **Important** (wrong product claim, the same class as an Owner-only claim): `legal-text.ts:21`. The text says "The firm's Owner decides who in the firm has an account." But in `api/src/platform/identity/keys.ts:49`, `firm_admin` holds `agent/staff:manage`, the key that guards `POST staff/invitations` (`identity/routes.ts:49`), and `settings/offices/routes.ts:30` says "Owner and Admin today". So an Admin also invites and deactivates staff. Fix: "The firm decides who in the firm has an account (its Owners and Admins invite people)." Or simply "The firm decides …".
3. **Nit** (claim wider than the test): `pr-body.md:20` says that on each page the footer's "four links in order, each lands". `check_ir13_legal_browser.ts:100-108` checks the four hrefs on three pages but clicks only the Data Processing link. (My walk clicked all four from `/legal/terms`, and each landed at the top of its page.) Fix: write "its four links in order; one clicked through". No test change is needed.
4. **Nit** (unclear wording): `legal-text.ts:22`. "A plan's price shows on the firm's plan before any payment is taken" is hard to follow. Suggested: "The firm sees a plan's price before any payment is taken."
5. **Nit** (literal instead of the constant): `legal-page.tsx:20` types `"ExpatReady"`, where `APP_NAME` from `components/frame` exists (the footer uses it). Fix: write `${doc.title} · ${APP_NAME}`.
6. **Pre-existing** (graph blind to module routes): `node product/tools/graph.mjs` exits 0, but `qa/GRAPH.md` names neither `/legal/*` nor `/pricing` or `/sign-up`, because it reads `App.tsx`'s routes only. The PR body notes the same gap in `select-suites.mjs`. This needs a later row; it does not belong in this PR.
7. **Pre-existing** (no skip link or header stop): on the outside frame, the first Tab goes straight to the footer's Pricing link. The header has no focusable item. This comes from `Frame`, which this PR may not touch.

The footer sits inside `<main>`, so it has no `contentinfo` landmark. I raise no finding on this because the Lead ruled (Lead 46 on #5628) that the footer moves into `Frame` as a follow-up.

## Done when and the PR body
* Sign-up's links land on these pages and the version shown matches the recorded one: **proved**. L1 clicks each `[data-signup-term] a` on `/sign-up`, follows the new tab, checks the pathname against `platform_terms_version.url`, and compares `[data-legal-version-name]` with the recorded version. L1 fail covers a newly published version (the page shows "its text is not on this page yet") and a version recorded at another address (break F1). Run here: 40/40.
* Mutation line present (`pr-body.md`, Done when): with the route removed, the check fails at the `/terms` landing. I did not re-run the mutation: the run needs a fresh database each time.
* Constraints: no migration, no schema or API change. `App.tsx` and `components/frame.tsx` are untouched. No file on the 13's touch list (design row line 17) is touched. The new routes go through the platform module's `routes.tsx`, and L3 checks they are not in `APP_ROUTES`.
* Every legal sentence is marked: every section and the intro carry "Unconfirmed: no counsel", and so do the Sample notice and the footer. L2 counts the marks per section.
* Body claims checked against the code: they hold, except item 3 (finding 1) and the "each lands" wording (finding 3).

## D1-D20 (one line each)
D1 Requirement fit 4/5: every row item is present; findings 1 and 2 break the "claim nothing not Works" constraint · D2 Data integrity 5: read-only, insert-only table untouched · D3 Reuse 5: one `PublicFooter`, one text file, one `Plans` reader shared with sign-up · D4 Rule integrity 5: the version is shown only when the recorded url is this page and the text matches `writtenFor` · D5 Stability 5: plans unreadable gives a plain line; trailing slash and short addresses resolve · D6 Freshness 5: the version comes from the table and is never typed · D7 AI trust N/A · D8 Orientation 5: path label, h1, tab title per page · D9 Flow 5: Pricing → Sign up → link → page → footer back to Pricing, no dead ends · D10 Language 4: plain, apart from finding 4 · D11 Feedback 5: "Reading the current version…", announced (aria-live) · D12 Visual 5: team tokens, warn Notice, readable 3xl column · D13 Accessibility 4: axe shows no violations on the three pages, keyboard reaches every link with a visible ring, 24 px targets, no sideways scroll at 375 or 720 px; footer landmark deferred (Lead) · D14 Team look 5: same Frame and controls as Pricing · D15 Speed 5: legal page version line in about 350 ms, Pricing in about 600 ms · D16 Testability 5: pass and fail lines per rule, Mutation line · D17, D20 simulated only · D18 Provenance 5: the version is named and its source stated ("the version you accept when you sign up") · D19 Closure 5: QA-867 (a broken sign-up link) is closed in the browser.

BIC-01 to BIC-20 (EXPERIENCE.md §6, the case-side checks): N/A. These are public platform pages, not case-side screens.

## Questions (left-out work, P-582)
* Store each version's text with its version (needs a migration; the PR body's question 3). Until then a new version shows "text not here yet".
* Footer on Sign in, `/sign-up/verify`, `/sign-up/invited` and `/invitation`: this comes with the move into `Frame` (Lead 46).

## What I could not check
A real screen reader. An unaided walk by an intended user (D17 and D20 stay with the founder). 1024 px with 200 % zoom: I checked only a 720 px viewport (no sideways scroll). I did not re-run the mutation (one run per database). Screenshots are in my scratchpad and git-ignored.

Fresh reviewer: Changes 94b97670ec689bbae90dd9fa3b7f0bc03cf9ce6c

## Fresh round 2 (diff only: `git diff 94b97670..000976848ea038d1f8407b1f9d4e107696b4aff5`)

**Summary: 0 Important, 0 Nit, 0 Pre-existing new.** No new finding in the diff.
* Finding 1 (cancel claim): **fixed** at `legal-text.ts:24`, now "How a firm ends its plan is not settled yet." Root cause fixed: there is no claim left for R1.91 or R1.22 to back. The PR body's item 3 is now true.
* Finding 2 (Owner-only accounts): **fixed** at `legal-text.ts:21`, now "The firm decides who in the firm has an account; its Owners and Admins invite people." This matches `firm_admin`'s `agent/staff:manage`.
* Nit 3 (one footer link clicked): **fixed** at `check_ir13_legal_browser.ts:106-110`. On Sign up the test clicks all four footer links, and each waits for its page's own mark (`[data-pricing]` exists at `pricing-page.tsx:25`, and `[data-legal=…]` per kind).
* Nit 4 (unclear payment line): **fixed**, now "How and when payment is taken is not settled yet." This removes a claim rather than adding one.
* Nit 5 (`APP_NAME`): **fixed** at `legal-page.tsx:9,20`.
* Findings 6 and 7 (Pre-existing) and the two questions: left as listed.
* Checked on :4616 (copy rebuilt from 00097684), without running the test again, since it has already run there: `/legal/terms` shows all three new sentences, the cancel sentence is gone, and the tab title reads "Terms of Service · ExpatReady". The builder's run, 43/43 (40 + 3 new L4 click lines), matches the test diff. I did not re-run it (one run per database).
* The commit after 00097684 (3b81bcaf) changes only the PR body (records). I read it and it claims nothing the code and checks do not show.

Fresh reviewer: Approve 000976848ea038d1f8407b1f9d4e107696b4aff5

## Diff-only re-review (Lead 49, L1 version words)

Scope: `git diff cad2790ba1 4ac19ca357 -- …/prototype` only (studio/tests/check_ir13_legal_browser.ts, +8/-1); web/ and api/ unchanged since the approved 000976848e. Compared with `versionWords` on #5590 (web/src/modules/platform/terms/contract.ts:24-31 at its head).

0 Important, 1 Nit, 0 Pre-existing

- **Right change:** yes. L1 (sign-up names each document's recorded version) now accepts the stored version or IR-9's wording of it, as Lead 49 asked; the copy instead of an import keeps IR-13 independent of #5590's merge order.
- **Does it weaken L1:** no in practice. The expected words come from the recorded `rec.version` itself, so a page showing any other dated version still fails; a non-date version falls back to the stored text (same check as before). The only new coincidences are "2026-11-15" vs "sample-2026-11-15" (both "15 Nov 2026", the same reading IR-9 gives the user) and the month case in the Nit. The L1 fail cases (new version → sign-up names it) still pass.
- **Copy faithful:** same regex, Date.UTC, day check, en-GB format and "Sept"→"Sep"; one guard is missing (Nit 1).

1. **Nit** — studio/tests/check_ir13_legal_browser.ts:27, unfaithful copy (missing guard): #5590 also rejects `d.getUTCMonth() !== +m[2] - 1`; the copy does not, so an out-of-range month ("2026-13-01") reads "1 Jan 2027" in the test but is shown as stored by IR-9. No effect on the seeded data (all `sample-YYYY-MM-DD` with valid months; the new-version case is `sample-ir13-…`). Fix: add `|| d.getUTCMonth() !== +m[2] - 1` to the copy's condition.

Run on my isolated copy (ir13rv, :4633, PLATFORM_IDENTITY=local): 43/43 passed on 4ac19ca357 (IR-13 alone; sign-up shows "version sample-2026-11-15"). Not re-run merged with #5590; the builder reports 43/43 there.

Reviewer: Approve 4ac19ca357b43c4f6eefa7bb25ef88447ecbe0ff

## Records-only re-Approve on the pushed head

Scope: `git diff 4ac19ca357 90d53692e7` (6 commits, all `records:`). 0 Important, 0 Nit, 0 Pre-existing.

- Files: `product/qa/reviews/claude-screens-ir13-terms-privacy.pr-body.md` (+6/-1), `product/qa/reviews/claude-screens-ir13-terms-privacy.pr-comments.md` (new, 5 lines) and `product/screens/IR-13/review-fresh.md` (+16, the diff-only section). Nothing under `prototype/` changed (`git diff 4ac19ca357 90d53692e7 -- '*/prototype/*'` is empty), so the code is still the one approved at 4ac19ca357.
- The records match the code: the Batch failures covered line for run 47803761251 names only the three "IR-13 L1: sign-up names … recorded version" lines (cad2790ba1 looked for "sample-2026-11-15" while main shows "15 Nov 2026" after #5590). The L1 change in 4ac19ca357 fixes exactly that (43/43 seen on 4ac19ca357). The Nit (the copied rule lacks #5590's impossible-month check) is recorded as not taken, acceptable as no stored version is affected. The full run on the new head (`/run full`, P-731) is owed.

Reviewer: Approve 90d53692e7596f5829f824933f89a4639032d45d
