# IR-14 Coverage page: review round 1 (reviewer, 7 Dec 2026)

Commit reviewed: `88f561f5828b6379d8e5c9ec823438a70d1e4ce3` (branch `claude/screens-ir14-coverage`, base cea92632c). Isolated copy :4614
(`xr_studio_screens_ir14`), signed out and as user-A, 1440 / 1024 / 512 (1024 at 200 %) / 400 / 375 px. Live AI off, US$0.

**2 Important, 3 Nit, 1 Pre-existing.** Journey score (reviewer, the one score for this check): **7.5/10, not a pass**
(`journey-test-reviewer-2026-12-07.md`). Verdict: **Ship after fixes** (REVIEW.md: Changes).

## Findings
1. **Important: wrong release number shown** (bug class: wrong identifier / words drift). `api/src/coverage.ts:53` sends
   `config_release.version` (the per-combination row number) and `web/src/modules/coverage/coverage-page.tsx:131` prints it
   as "Release N". Everywhere else "Release N" is the pack release (P-23, one release for everything; PRODUCT.md §4 "Release 3";
   `contracts/runtime.ts:402 releaseLabel` = `packVersion.version ?? version`; `/api/combinations` `release:` field, `studio.ts:451`).
   On :4614 the page shows Visitor visa "Release 2" while the case area and Releases call the same row Release 7
   (db: vv.single v2 = pack 7; sp.outside v2 = pack 6; fs.spouse v1 = pack 5). The check passes because it compares with
   `cfg.body.release.version` (`tests/check_ir14_coverage_browser.ts:47,69`), the same row number. Fix: select
   `packVersion: { select: { version: true } }` and send `releaseLabel(r)`; make the check compare with the pack release
   from the configuration API (e.g. `GET /api/combinations` `releases[].release`), so it fails on today's code.
2. **Important: form tables not reachable by keyboard when they scroll** (bug class: WCAG 2.1.1 keyboard, test blind spot).
   `coverage-page.tsx:134` `<div className="mt-3 overflow-x-auto">` holds a `min-w-[40rem]` table with no focusable content.
   axe, serious `scrollable-region-focusable` on all 5 cards at 375, 400 and 512 px (512 = 1024 px at 200 % zoom, STANDARDS'
   zoom bar). The check runs axe only at 1440 (`check_ir14…:114`), where nothing scrolls, so it cannot see this. Fix:
   `tabIndex={0} role="region" aria-label={`Forms in ${path}`}` on the scroller (plus a visible focus ring), and run axe again
   after the 375 px resize in the check.
3. **Nit: Edition text runs into "Needed"** (bug class: fixed-width overflow). `coverage-page.tsx:137,144`: `w-44` column +
   `whitespace-nowrap`; at 1440 "IMM 5257 SCH1 (09-2023)" touches "Always" (Visitor visa card). Fix: allow wrap or widen
   the column.
4. **Nit: product name spelled "Expat Ready"** (bug class: words drift, rule 105b). `coverage-page.tsx:159` tab title and
   `:169` heading; PRODUCT.md §4 (P-926) is "ExpatReady", the header logo already says so. Fix: `APP_NAME`.
5. **Nit: test and comments claim more than they prove** (bug class: test shares logic). (a) `check_ir14…:45-47` re-derives the
   category path and editions with the same algorithm as `coverage.ts:45-50`, so an error there is shared; the "Needed" and
   kind columns are not compared at all. (b) CV3 "Sample exactly when the API calls demo" holds only in the demo workspace:
   the API's `demo` is `isDemoWorkspace() && isDemoSnapshot` (`studio.ts:1257`), the page uses `isDemoSnapshot` alone
   (`coverage.ts:47`), so outside the demo every Structure-made (ILLUSTRATIVE) row is Sample on the page and "real" in the API.
   Over-labelling is the safe side for P-170, so only the PR wording and the test name need to say so. (c) `coverage.ts:38`
   "the test reads it too" is false (the test does not import `coverageOf`).
6. **Pre-existing: "Expat Ready" in public tab titles** (`modules/platform/signup/pricing-page.tsx:18`, `signup-page.tsx:37`,
   `verify-page.tsx:36`, `invited-page.tsx:96`, `pages/sign-in.tsx:20`). Later row.

## The four points asked
* **(a) Open read.** No leak found: response has no ids, people, firm, case, sha or author (checked live: 10 kB, 35 ms). It does
  carry the internal combination key and each line's `quote`, which the page never shows (values like "IMM 0008: added from
  the library"); harmless, dropping `quote` would keep the open read to what is displayed. A Bearer (link) session gets 403
  (ConfigReadGuard), which the page never sends.
* **(b) One live release via `RELEASED`.** Right. Only two writers create releases: `studio.ts:1221-1223` (supersedes the last,
  then creates RELEASED) and the demo loader `demo.ts:215` (v1 only). DB on :4614: exactly one RELEASED per combination, the
  newest version, which is what `config?mode=published` reads (`studio.ts:501`, newest by version). CV1's one-row check would
  catch a second RELEASED row if a later writer broke this.
* **(c) P-170 honesty.** Honest: every form shows Sample, the notice explains it once and tells the reader to check canada.ca;
  nothing is guessed or read from the library. `cited` is always null today (`coverage.ts:51`), so "every uncited form carries
  Sample" proves only the constant; fine until question 1's follow-up row. Agree with question 1's recommendation.
* **(d) Independence of the test.** It reads `/api/releases` and `/config?mode=published`, not the coverage read, so it is
  independent of the HTTP code under test, but see 1 (same wrong number on both sides) and 5a (same derivation). Retiring through
  SQL is test set-up, not a demo step, so not a P-33 (capability or scaffolding) finding.

## D1–D20 (independent reviewer, browser and script; 1–5)
D1 4 row's elements present; release number wrong (1) · D2 3 wrong release number on a public page (1) · D3 5 reads the release
only · D4 N/A read-only · D5 5 reload, back, error and empty states hold · D6 4 release date shown; no "checked" date per form
(question 1) · D7 N/A no AI · D8 4 "Coverage" where-line, h1, pathway groups · D9 3 only a Pricing link; no way in from the app
(question 2) · D10 4 plain; "Expat Ready" (4) · D11 5 loading, error in words, empty · D12 4 team cards and pills; overflow (3) ·
D13 3 axe clean at 1440/1024, serious at ≤512 (2) · D14 4 same frame and components as Pricing · D15 5 327 ms first view, one
request · D16 3 checks exist but miss 1 and 2 · D17 simulated only · D18 4 Sample marked everywhere, origin line · D19 3 public
read works; firm side reachable only by typing the address · D20 simulated only.

## BIC-01–BIC-20 (EXPERIENCE.md §6)
N/A: not a case-side screen and the concept does not opt in.

## Graph (P-86)
`graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0. `/public/coverage` and `/coverage` are named by `check_ir14_coverage_browser.ts`;
no element without a capability.

## Questions for the tech lead (left-out work, P-582)
* `GET /api/public/coverage` is not on `tools/safety/route-walk-reviewed.txt`; the LR-161 route walk will warn on it (report
  only). The list changes through the Lead's read: add "signed-out GET /api/public/coverage # the public coverage page".
* Q1 (form source in the snapshot) and Q2 (entry links from IR-12/IR-13) as the PR says. Q3: best-in-class examples not
  verified from primary sources here.

## Not checked
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); a non-demo workspace.

**Verdict: Block** until 1 and 2 are fixed (REVIEW.md tag: Changes, clear fixes).

Reviewer: Changes 88f561f5828b6379d8e5c9ec823438a70d1e4ce3

## Round 2 (diff only: `git diff 88f561f582..cd5c696caf`; head `cd5c696cafce87ea3def0384665b30015bda1148`)

**0 Important, 1 Nit, 0 Pre-existing** (new in this diff). Journey score updated: **8.5/10, pass** (correct data 1,
accessibility and screen sizes 1; visual quality ½ for the Nit below; next step ½ and error recovery ½ unchanged).
`check_ir14_coverage_browser.ts 4614 xr_studio_screens_ir14`: 53/53 on this head (reviewer run). Note: while I walked, the
copy's data was being changed by someone else (hostile names, two client types: the breaker's data, I assume); the screenshots
below are of that data.

* **Important 1 (release number): fixed, root cause.** `api/src/coverage-rows.ts:61` uses `releaseLabel` with the joined
  pack (`coverage.ts:96`); the open read answers Release 5/4/6/7/3, matching the database's packs (Visitor visa: Release 7).
  The check now takes the label from `GET /api/combinations/:id` `releases[]` (`check_ir14…:48`), not from the row number, so
  it fails on the round-1 code.
* **Important 2 (keyboard on scrolling tables): fixed, root cause.** `coverage-page.tsx:48` is a focusable, named region with
  a focus ring. My axe run: no violations at 1440, 1024, 512, 400 and 375; the check now runs axe at 375 and Tabs to a table.
* **Nit 3 (Edition into Needed): fixed** at 1440 (`w-52`, wraps). **Nit 4 (name): fixed** (`APP_NAME`). **Nit 5: answered**:
  path, group, release and Needed now come from the configuration API; editions from `config?mode=published` (the only place
  a release keeps them); CV3 now asserts demo ⇒ Sample, matching the safe-side reading. Accepted.
* Breaker F3 (whole snapshots): the new SQL read (`coverage.ts:87-97`) is parameterised, keeps the workspace, RELEASED and
  not-retired filters, and returns only the parts `coverageOf`/`isDemoSnapshot` read (the open read no longer carries `quote`).
  Hostile names from the breaker's data render as text (React escaping), no script ran.
* **Nit R2-1: titles break mid-word at 375 px** (bug class: fixed-width squeeze, made by this diff). Widening Edition to
  `w-52` (`coverage-page.tsx:51`) inside the unchanged `min-w-[40rem]` table leaves the Title column 64 px at 375, and the
  new `[overflow-wrap:anywhere]` (`:57`) splits words ("Repres / entativ / e"); measured: Form 144, Title 64, Edition 208.
  Fix: raise the table's `min-w` (about 48rem) or give Title a minimum width. Not blocking: it stays readable and scrolls.

Questions for the tech lead stay as in round 1 (route-walk list line for `GET /api/public/coverage`; Q1, Q2). After this
round: Approve.

Reviewer: Approve cd5c696cafce87ea3def0384665b30015bda1148
