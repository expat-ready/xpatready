# IR-13 break report (Public Terms and Privacy pages and a footer)

Commit 08280c263cbe7a55f8d9822df69d1562950cfa1f, branch claude/screens-ir13-terms-privacy. Isolated copy http://localhost:4613
(database xr_studio_screens_ir13, PLATFORM_IDENTITY=local); never :4400. Live AI off, US$0, no priced button pressed.
Scope: the row in `design/second-track-IR-rows-2026-12-07.md` (IR-13; no concept.md for this row) and the brief: /legal/terms,
/legal/privacy, /legal/data-processing, /terms and /privacy redirects, the version line from GET /api/public/plans, the
"Unconfirmed: no counsel" marks, PublicFooter on Pricing, Sign up and the legal pages.
Method: two Playwright probes (scratchpad, not committed) with route mocks of /api/public/plans, axe (all tags), the aria
snapshot, Tab walks, 320/375/1024 px, 512 px (1024 at 200 %), dark mode; one psql insert (below).
State left behind: one PRIVACY_NOTICE row `breaker-future-2099` (published 2099-01-01, url https://example.org/p) in the
insert-only table; the builder's own run had already made `sample-ir13-mxco08m3` the current Terms version.

## Findings

**F1 Major: the page claims a version whose recorded document is not this page.**
legal-page.tsx:19 picks `terms.find(t => t.kind === kind)` and never compares `current.url` with the page's own path.
Steps: mock /api/public/plans so the current TERMS_OF_SERVICE is `{version:"sample-2027-01", url:"https://example.org/terms-v2"}`
(or PRIVACY_NOTICE `{version:"sample-2027-02", url:"/legal/privacy-2027"}`); open /legal/terms (/legal/privacy).
Expected: the page does not claim that version (for example, "The current version is published at <url>"), because sign-up's link
and the acceptance row point elsewhere. Actual: "Version sample-2027-01: the version you accept when you sign up." is shown above
this page's own hard-coded text. Sign-up's link meanwhile goes to https://example.org/terms-v2, and /legal/privacy-2027 is
"No such page". The same happens with a new version at the same url: the unchanged text in legal-text.ts gets the new
version name. The builder's L1 "fail" case (check_ir13_legal_browser.ts:87-92) does exactly this and passes. Nothing ties a
version to its wording, so a firm that accepted `sample-2026-11-15` now sees the same words labelled `sample-ir13-mxco08m3`.
At least guard on `current.url === location.pathname`.

**F2 Minor: the footer is not a footer landmark.** PublicFooter is rendered inside Frame's `<main>` (legal-page.tsx:41,
pricing-page.tsx:64, signup-page.tsx:151), so `<footer>` has no contentinfo role. The aria snapshot shows `main > navigation "Site"`
and no contentinfo. Screen-reader users cannot jump to it as the page footer. The labels "Path" and "Site" do not clash
(checked: no other `aria-label="Site"` in web/src).

**F3 Minor: the version line is not announced when it settles.** legal-page.tsx:25 has no `role="status"`/aria-live. With
/api/public/plans held 6 s, the line reads "Reading the current version…", then changes to the version or "could not be read"
with no announcement. The static "Sample wording" Notice *is* a status region (aria snapshot: `status`), so the live region
sits on the text that never changes and not on the one that does.

**F4 Minor: a long version name breaks the layout.** Mock a version of 300+ characters: scrollWidth 2712 at 1440 px and 2392
at 375 px (sideways scroll). legal-page.tsx:26 `<span data-legal-version-name>` has no `[overflow-wrap:anywhere]`/`break-all`.
The value is platform-written, so this is unlikely but costs nothing to fix.

**F5 Minor: tab title brand differs from its neighbours.** Legal pages: "Terms of Service · ExpatReady" (legal-page.tsx:18).
Pricing and Sign up: "Pricing · Expat Ready", "Sign up · Expat Ready" (pricing-page.tsx:19, signup-page.tsx:38). Moving through
the footer changes the brand spelling from tab to tab.

**F6 Minor: the marks are inline on the main path, not "in Details", and per section, not per sentence.** The row says "Every
legal sentence is marked 'Unconfirmed: no counsel' in Details". The build prints the mark 9 to 10 times per page in body text
(intro, each section, the Notice, the footer). EXPERIENCE.md:46 keeps provenance in the "Details" drawer. Either the row or the
build should change, recorded in challenge.md; the PR has no note about it.

**F7 Minor: an unknown address under /legal/ lands in the staff Studio.** /legal/x and /legal show "No such page" with
"Cases (as Case officer)" and "Back to Immigration programs", tab "ExpatReady · Content". This is App.tsx's existing fallback,
but these are new public addresses that anonymous visitors will mistype. Not caused by this diff; listed so the reviewer knows.

**F8 Minor: the footer stops at the first step of Sign up.** signup-page.tsx:98 ("Check your email", the sent state) returns its own
Frame without PublicFooter. After pressing "Create account" the footer disappears on the same address /sign-up. The row says
"a site footer on public pages".

## What held
- /terms → /legal/terms and /privacy → /legal/privacy with `replace`: Back after the redirect returns to /pricing, not to /terms.
  /terms/, /privacy/, /legal/terms/ (trailing slash), /LEGAL/TERMS and /legal/privacy?x=1#s all render the right page.
- Plans endpoint failing: a 500, an aborted request, a malformed 200 (zod fail) and a missing kind each give "The current version
  could not be read just now." All sections and the Sample notice still show (6 sections on Terms). Slow (6 s): the text shows
  at once with "Reading the current version…", then the version.
- Future-dated version: a PRIVACY_NOTICE row published 2099-01-01 with an https url is ignored by /api/public/plans (currentTerms
  filters `published_at <= now`); the page keeps sample-2026-11-15.
- Staff vs anonymous: the page calls only GET /api/public/plans with no x-actor header. A stored person does not change the page,
  and /home shows no public footer.
- Every section has a "Unconfirmed: no counsel" mark (6/6 Terms, 5/5 Privacy, 4/4 DPT), plus the intro, the Notice and the footer.
- Keyboard: four footer links are the only tab stops, in visual order, each with a visible focus ring. Enter on a footer link
  navigates, scroll resets to top, and there are no traps.
- 320, 375 (dark), 512 (1024 at 200 %) and 1024 px on /legal/terms, /pricing, /sign-up: no sideways scroll, and axe WCAG A/AA
  (2a/2aa/21aa/22aa) finds none. axe with all tags on /legal/terms also finds none. Dark mode reads cleanly. No page or console error.
- Footer link order and targets: Pricing, Terms of Service, Privacy Notice, Data Processing Terms. Each lands on its page.
- Legal text makes no hosting, security, export or deletion promise. "Cancel the plan from Plan and billing" matches the Owner
  rights in staff/contract.ts:25.

## Round 2 (diff 08280c26..91ec01da, copy rebuilt on :4613; the served bundle contains "not on this page yet")
Method: 22 mocked Terms url/version variants on /legal/terms (route mock of /api/public/plans), plus the real database state.
**F1 fixed: held.** Only `/legal/terms` with version `sample-2026-11-15` is shown as "the version you accept". Case
(/LEGAL/TERMS), trailing / and //, ?v=2 and #top all count as this page and are claimed correctly. Nothing else names a version as
this page's: //evil.example, /\evil.example, javascript:, http://, "legal/terms", " /legal/terms", a changed version at the same
url ("not on this page yet", in the real database too), the version in another case or with a trailing space, and
writtenFor at an https url ("published at its own address", link; the next sentence correctly says the text below is that version).
Unsafe urls get no link. A 400-character url plus a 300-character version: no sideways scroll. Sign-up and the three pages agree
on the real data. F3 fixed (aria-live="polite" present). F4 fixed (long version wraps). F8 fixed by code (signup-page.tsx:108).
**R2-1 Minor: the "elsewhere" link can point back to this same page.** The match is a string compare (legal-page.tsx:23), so a
recorded `/legal/x/../terms`, `/legal/%74erms` or (in production) `https://<own host>/legal/terms` gives "The current version …
is published at its own address" linking to /legal/terms itself. For `http://localhost:4613/legal/terms` it says "at another
address" though that is this page. It never claims wrongly, so this is only confusing. Resolving with `new URL(url, location.origin)`
and comparing the pathname with the origin would close it.
**R2-2 Minor: nothing ties writtenFor to the words.** Round 2 itself changed sentences in all three documents and kept
`writtenFor: "sample-2026-11-15"` (legal-text.ts). Harmless now, because the round-1 wording never shipped, but no check (for
example a hash of the text per writtenFor) stops a later edit from changing the words under an already-accepted version name.
**R2-3 Minor: a version recorded for one kind at another kind's url.** If the Terms row records `/legal/privacy`, /legal/terms
links to the Privacy page as Terms' "own address". This is a data error the page cannot know about; listed only.
Reasons accepted as stated (not re-raised): F2 (frame.tsx belongs to IR-3), F5 (IR-9), F6 (raised for the Lead), F7 (existing).
Round 2 verdict: no Blocker, no Major. Breaker: Approve 91ec01dab323d87209603771f448e3e3f38ed2d4
