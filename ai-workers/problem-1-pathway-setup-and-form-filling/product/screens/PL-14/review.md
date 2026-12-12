# PL-14 review: "By the numbers" strip on the public /trust page (Item R1.80, release 1 at 80%)

Reviewer: fresh Opus context, round 1, exact head `9eeca6eeb725ad68131e644f8cf88c5da4745fab` (branch `claude/sharp-darwin-6si3se`, against origin/main `009bc09c23`). Root `REVIEW.md` governs.

**1 Important, 1 Nit, 0 Pre-existing**

Verdict (screen skill): **Ship after fixes**. Not a risky PR: public route only, no money, permissions, schema, migration or CI change (P-823: the Lead reads it after merge).

## What I ran (isolated copy `rev_pl14` on :4626, live AI off, US$0, stopped after)
* `npx tsx tests/check_pl14_proof_numbers_browser.ts 4626 xr_studio_rev_pl14`: **18/18, exit 0** (5 programs, 20 form editions, 7 cited fee lines; the planted sixth program gave 6 on the read and the strip, then went back; the markdown tool printed the same three numbers; axe clean at 1440 and 375).
* My own Playwright walk (scratch script, not committed): axe (every tag) on the strip finds no violation and no "incomplete" at 375, 1024 and 1440; heading order h1 Trust > h2 By the numbers > the h2 cards; 200% zoom at 1024 (512 css px) has no sideways scroll; a keyboard user reaches "See what is covered" with a visible 2 px outline and Enter opens /coverage; Back shows 5, 20, 7 again; a 500 answer shows the error sentence and its link (axe clean); the loading skeleton is axe clean; an answer with no `editions` field (an older server) falls to the error sentence and shows no wrong number; /trust then /coverage makes **one** `/api/public/coverage` request (global `staleTime` 2 s, `web/src/lib/api.ts:63`), so "one read, not two" holds. Read time 34-48 ms (7.6 kB).
* Fee count by hand from `samples/fee-table.json`: the four published combinations name 8 distinct lines; `biometrics` is a summary quote, so 7 count. `pr_adult` (also a summary) is not on a published combination. The 7 match the strip.

## Done when, line by line
| Done-when line | Proved by | Holds |
|---|---|---|
| strip's three numbers equal the release read on the same copy | PN1 pass, plus the page.route fail case (+40 shows on the strip) | Yes |
| markdown tool prints the same three numbers | PN2 pass, closed-port exit 1 | Yes |
| planted release with one more program raises the number, no code change | PN3 (SQL plant on an unpublished combination, 5 → 6 → 5) | Yes |
| no number typed in the strip's source | PN4 TypeScript-AST scan, fails on a planted "12 programs" and a planted literal | Yes |
| axe clean at 375 and 1440 | PN6 | Yes |
The PR's mutation (citation filter loosened to "has any source" fails PN5) is a real fail case for the P-170 count.

## Findings

**1. Important · bug class: misleading Sample wording (P-170, AGENTS rule 4: values not from official sources are labelled Sample).**
`web/src/modules/platform/trust/proof-numbers.tsx:32` says "Form editions marked Sample on the Coverage page are not yet backed by an official source", which tells a public reader that only some of the 20 editions are Sample. In fact every form is Sample: `api/src/coverage-rows.ts:91` sets `cited: null, sample: true` on every form, so all 20 are uncited. The figure itself (`proof-numbers.tsx:27-28`, words from `proof-words.ts:5`) carries no Sample label, and it sits next to "7 fee lines with an official citation", so the strip reads as if the editions were cited too. The markdown tool is already honest ("form editions are Sample until each carries an official source", `tools/proof-numbers.ts:17`). The strip is the one that falls short.
*Fix:* drive the label from data rather than words. Either add `sample_editions` (editions whose form is `sample`) to `coverageOf` and show "Sample" on the figure while it is above 0, or word the figure "form editions covered (Sample: no official source yet)" while every form is `sample`. Then change the basis line to say plainly that the edition count is Sample. Add a PN case that fails when an all-Sample copy shows the figure without its Sample label.

**2. Nit · bug class: source wording.** `proof-numbers.tsx:32` and `tools/proof-numbers.ts:17` both say "Counted from the published configuration releases". The fee count does not come from a release: it comes from the fee table, filtered to combinations that have a live release (`coverage-rows.ts:29-33`, `release-update.ts:25`). *Fix:* "…from the published configuration releases (fee lines: the dated fee table of the published combinations)…".

## Concept, standards, code
* No `screens/PL-14/concept.md`. The row spec stands in for it. Every item in the row is present: the strip on /trust, the markdown line, IR-14's read reused (shared `coverageQuery`, same key, loader and zod shape; no second read), no "capabilities proven" number.
* Code: `officialCitation` correctly rejects http, look-alike hosts (`canada.ca.example.com`), a missing page, a non-IRCC quote and a bad date. `citedFeeLines` dedupes across the combination's own lines and its per-role lines, and guards the prototype with `hasOwnProperty`. The coverage SQL keeps only `RELEASED` releases of combinations that are not retired. No per-row requests, no authorisation surface (open read, no person, firm or case data).
* a11y: `<dl>` with `flex-col-reverse` shows the number on top while the DOM order stays term then value. Screen readers read "programs, 5", which keeps the meaning (WCAG 1.3.2 met). The loading block has `role="status"` and a label.
* Words (PRODUCT §3-§4): plain. Singular and plural come from `Intl.PluralRules`.

## Questions for the tech lead (left-out work, P-582)
1. **IR-8 BR-8 ("public page is static, calls no route, shows no live number").** This PR goes against the concept's wording. The test narrowing (`tests/check_ir8_trust_browser.ts:170-173`) is tight: only this exact path passes, and a planted `/api/platform/trust/live` still fails. I accept it as the least change the Done when needs. The concept line needs your one-line amendment.
2. **Fees are not in a release.** Counting the fee table's cited lines of published combinations is defensible: the count follows publishing, and every counted line passes a strict official-citation test. When fees move into a release (fee table's "Part 2"), `citedFeeLines` should read the snapshot. Needs a register row so this is not lost.

## Journey score
**8.5 / 10, pass** (no criterion at 0). Report: `screens/PL-14/journey-test-reviewer-2026-12-12.md`. The half points lost are trust and sources (finding 1), plain words (finding 2) and speed (LCP not measured).

## Not checked
A real screen reader. An intended user's unaided walk (D17 and D20 stay simulated only). D1-D20 and the BIC-01-20 table (EXPERIENCE §6 case-side screens): not applicable to a public strip with no case. `graph.mjs` not rerun (the PR reports G1-G5 at 0).

Reviewer: Changes 9eeca6eeb725ad68131e644f8cf88c5da4745fab

## Round 2 (diff only, P-277: `git diff 9eeca6eeb7..1ebd5605cfad0673e0125b19eef3749ee6596ae2`, review records left out)

**1 Important, 0 Nit, 0 Pre-existing** (new in this diff; the round-1 Important and Nit are fixed)

### What I ran (isolated copy `rev2_pl14` on :4636, live AI off, US$0, stopped after)
* `npx tsx tests/check_pl14_proof_numbers_browser.ts 4636 xr_studio_rev2_pl14`: **22/22, exit 0**. Read 5 programs, 20 editions, 20 Sample editions, 7 cited fee lines. The strip shows "Sample: 20 without an official source"; with `sample_editions: 0` planted the label goes away; a planted `programs: 1.5` shows the error line.
* My own Playwright measurement (scratch, not committed): I compared the right edge of the Sample pill with the right edge of its editions card at 640, 700, 768, 900, 1024 and 1440 px, and took screenshots.

### Round-1 findings
* **I1 (misleading Sample wording, P-170): fixed.** `coverage-rows.ts:100` counts `sample_editions` from each form's own `sample` flag. A Sample edition is counted if any release has it as Sample, which errs on the safe side. The strip shows the label only while the count is above 0 and takes the number from the read (`proof-numbers.tsx:30`). The tool prints the same label (`tools/proof-numbers.ts:14`). The basis line now says plainly what Sample means. Two new PN1 cases (label equals the read's count; label gone at 0) and a PN5 unit case cover it. These are the fail cases round 1 asked for.
* **Nit (source wording): fixed.** The strip's basis line (`proof-numbers.tsx:35`) and the tool's line (`tools/proof-numbers.ts:18`) now name the fee table, limited to the published combinations, as the source of the fee lines.

### New findings in this diff
**R2-1. Important · bug class: layout overlap at tablet widths (a bug the change adds; EXPERIENCE screen sizes).**
`web/src/modules/platform/trust/proof-numbers.tsx:30` puts the new Sample label in a `Pill`. The pill has `whitespace-nowrap` (`components/ui/controls.tsx:167`), so the 37-character label cannot wrap. It sits inside a card that is one third of the width (`sm:grid-cols-3`, line 25). From 640 to about 800 px the pill runs past its card. At 640 px it ends at x=450 while the card ends at x=412, and it covers the neighbouring card's words "fee lines with an official citation" (screenshot at 640). It also overflows at 700 (+18 px) and 768 (+1 px). 375, 900, 1024 and 1440 are fine. PN6 checks only 375 and 1440 and measures page-level sideways scroll, so it cannot catch this. *Symptom fix:* let this pill wrap (`className="whitespace-normal"` on the Pill), or put the label on its own line under the term. *Test:* add 768 and 640 to PN6, with a case that fails when `[data-proof-sample]`'s box goes past its `[data-proof]` card.

### Rest of the diff (no finding)
* `coverage-page.tsx:20-22`: the zod `Count` (whole number, zero or more) now also applies to `programs`, `editions`, `sample_editions` and `cited_fees` on /coverage. The server always sends integers, so /coverage is not affected. An older server that has no `sample_editions` gets the error line, as before with `editions`.
* `toLocaleString("en-CA")` and the PN4 scan: "en-CA" has no digit. The planted-literal case now asserts that its target text exists before planting, so it cannot pass trivially again (1ebd5605cf).
* `tools/proof-numbers.ts:14` prints `sample_editions` without checking it is a whole number. This is a local pitch tool reading our own server. Not raised.

### Journey score (round 2)
**8.5 / 10, pass.** Trust and sources +½ and plain words +½ (I1 and the Nit fixed). Accessibility and screen sizes −½ and visual quality −½ (R2-1 at 640-768). Report: `journey-test-reviewer-2026-12-12.md`, Round 2 section.

**Verdict: Block** (REVIEW.md §6.3: after round 2 an open Important is a Block, and the tech lead decides). To fix: R2-1. The fix is one class and one PN6 case. The tech lead may allow a round 3 for a diff-only check of it.

Reviewer: Block 1ebd5605cfad0673e0125b19eef3749ee6596ae2

## Fresh reviewer (whole head)
Fresh Opus context, no earlier round on this PR (REVIEW.md §6.3). Whole change `git diff 009bc09c23...322cd746425457d7c33a46a4aa0604c72b3d8416` against the row's spec (`task-spec.py PL-14`). I read the code and formed my own view first, then read rounds 1-2, the break report and the PR body. Not a risky PR (public route, P-823).

**1 Important, 2 Nit, 0 Pre-existing** (earlier findings: I1, the round-1 Nit and R2-1 are fixed; breaker F5, F6 and F8 are still Minor, and I don't raise them again)

### What I ran (isolated `fresh_pl14` on :4646, live AI off, US$0, stopped after)
* `npx tsx tests/check_pl14_proof_numbers_browser.ts 4646 xr_studio_fresh_pl14`: **30/30, exit 0**. Read and strip: 5 programs, 20 editions (Sample 20), 7 cited fee lines. The planted sixth program gave 6 and went back. The tool's line matched. Each figure stayed inside its card at 1440, 1024, 768, 640 and 375 px, axe clean at each.
* My own walk (scratch Playwright): screenshots of the strip at 375, 640, 768, 1024 and 1440 px. The R2-1 label wraps inside its card at 640 and 768, and the cards in a row are the same height. No sideways scroll at 512 css px (1024 at 200%). Keyboard: the coverage link is the first stop, and Enter opens /coverage. One request per open, no console error. I read `GET /api/public/coverage` directly: `releases 5, programs 5, sample_rows 5, editions 20, sample_editions 20, cited_fees 7`.
* Fee count by hand (`samples/fee-table.json`): the same 7 as round 1. `biometrics` and `pr_adult` are summaries, so they don't count. Every counted line is https `ircc.canada.ca`, page "IRCC fee list", IRCC's words, read 2026-11-02 to 11-10.

### Done when
The five lines hold, each proved by a PN case with a fail case (PN1 plant +40, PN2 closed port, PN3 SQL plant, PN4 AST scan with planted text and a planted literal, PN6 at five widths). It agrees with the round-1 table.

### Findings
**FR-1. Important · bug class: Sample claim unlabelled (P-170, official values only: AGENTS rule 4 names *programs* among immigration values; "anything else is labelled Sample").** This is the same class as I1, which was fixed only for editions. The I1 fix gave the editions figure its Sample label from `sample_editions` (`proof-numbers.tsx:30`, `tools/proof-numbers.ts:14`), but nothing marks the programs figure. On the configured sample every one of the 5 published releases is Sample content (`sample_rows: 5`, `isDemoSnapshot`: illustrative basis, checks or sources), and IR-14's own /coverage page puts "Sample" on each of those rows (`coverage-page.tsx:53`) with its warning notice (`:100`). The public strip shows "5 programs" bare, and its basis line (`proof-numbers.tsx:34-35`) qualifies only form editions and fee amounts. The pitch line prints `**5** programs` the same way. *Fix (root cause, from data like I1):* in `coverageOf` (`coverage-rows.ts:97-101`) add `sample_programs`, the distinct programs whose live release has `sample: true`. Show "Sample: N without an official source" on the programs figure while it is above 0, print the same in the tool, add programs to the basis sentence, and add `sample_programs` to the zod `Coverage` shape. *Test:* a PN1 case where the label equals the read's count (5 today), and its fail case: with `sample_programs: 0` planted, the label is gone.

**N1. Nit · bug class: stale PR claim.** `product/qa/reviews/claude-sharp-darwin-6si3se.pr-body.md` still quotes the round-1 basis line ("Counted from the published configuration releases…") and the old tool output (no Sample count), and "Checks on this head" says 18/18 with axe at 1440 and 375. The head prints the newer line and passes 30/30 at five widths. *Fix:* refresh the Explainer quote, the example line and the check counts to this head.

**N2. Nit · bug class: hover-only hint.** `proof-numbers.tsx:30`: the Pill's `title` ("Their releases do not carry each form's official source yet") is hover only, so keyboard and touch users never see it. The visible label already says what matters. *Fix:* drop the `title`, or keep it but don't rely on it.

### Rest of the diff (no finding)
* `officialCitation` and `citedFeeLines` are correct and guarded (own-key lookup, malformed shapes, look-alike hosts). The breaker probed them in depth and I agree. The counts are sets, so a duplicated release does not inflate them. Retired and non-RELEASED rows are excluded by IR-14's read.
* One read, not two: the `coverageQuery` is shared (same key and loader). The zod `Count` refuses impossible values and shows the error line. `toLocaleString("en-CA")`. PN4 scans the AST, not a regex.
* `check_ir8_trust_browser.ts:170-173`: BR-8 is narrowed to the exact path `/api/public/coverage`, and the planted fetch still fails. `calls.length = 0` before the overview page keeps PL-5's "no /api" check honest there.

### Questions for the tech lead (P-582)
1. IR-8 BR-8: I agree with round 1. The row's Done when requires a live read on /trust, so accept it and add the one-line concept amendment.
2. Fee lines from the fee table: accept, with a register row for when fees move into the release snapshot (filings.ts "Part 2").

### Journey score
**9 / 10, pass** (no 0). Trust and sources ½ (FR-1); speed ½ (LCP and CLS not measured under JOURNEY_STRICT). Report: `journey-test-reviewer-2026-12-12.md`, "Fresh reviewer" section.

Not checked: a real screen reader, an intended user's walk (D17 and D20 simulated only), `graph.mjs` (PR reports G1-G5 at 0). D1-D20 and BIC-01-20 are N/A for a public strip with no case.

**Verdict: Changes** (screen skill: Ship after fixes). Fix FR-1 (one count, one label, one PN1 pass and fail pair). The Nits are optional.

Fresh reviewer: Changes 322cd746425457d7c33a46a4aa0604c72b3d8416

## Round 3 (diff only, allowed by the tech lead's "Lead allows round 3:" line)
Diff only: `git diff 322cd746425457d7c33a46a4aa0604c72b3d8416..e843d113fcaaebd2c937ed7baa50a169ae459d11` (8 files, the fixes for FR-1, N1 and N2 plus records). Nothing outside it is raised. Not a risky PR (public route, P-823).

**0 Important, 0 Nit, 0 Pre-existing**

### What I ran (isolated `rev3_pl14` on :4656, live AI off, US$0, stopped after)
* `npx tsx tests/check_pl14_proof_numbers_browser.ts 4656 xr_studio_rev3_pl14` on HEAD e843d113fc: **31/31, exit 0**. Matches the builder's figure.
* `GET /api/public/coverage`: `programs 5, sample_programs 5, sample_rows 5, editions 20, sample_editions 20, cited_fees 7`.
* `npx tsx tools/proof-numbers.ts 4656`: `**5** programs (Sample: 5 without an official source) · **20** form editions covered (Sample: 20 without an official source) · **7** fee lines with an official citation (…)`, exit 0.

### Earlier findings
* **FR-1 (P-170, official values only): fixed, root cause.** `coverage-rows.ts:100-101` counts `sample_programs` from the data: the distinct programs (same key as `programs`) that have a Sample release, which errs on the safe side. The zod `Coverage` shape refuses a missing or impossible value (`coverage-page.tsx:22`). The strip shows the label from that count (`proof-numbers.tsx:14,29-33`) and the basis line now names programs (`:38`). The tool prints the same (`tools/proof-numbers.ts:14-15`). Tests: the pass case says the programs label equals the read's count and the read is above 0 (`check_pl14_proof_numbers_browser.ts:124`). It would fail without the label, since then `got` is 0. The fail case plants 0 for both counts and requires no `[data-proof-sample]` at all (`:125-126`). PN5 adds `sample_programs === 0` for a non-Sample release. PN6 still keeps every part of each figure inside its card at 5 widths, with the second label on programs.
* **N1 (stale PR body): fixed.** The PR body (`qa/reviews/claude-sharp-darwin-6si3se.pr-body.md`) now quotes the current basis line and tool output, says 31/31 on the final head, and lists the fresh-reviewer round.
* **N2 (hover-only hint): fixed.** The `title` is gone from the Pill (`proof-numbers.tsx:31`), and the visible label carries the meaning.

### New in the diff
No new finding. The cited fee lines figure is checked never to carry a Sample label (`check_pl14…:63`). The tool's `{programs, editions}[k]` lookup only ever sees the fixed `PROOF_KEYS`.

### Journey score
**9.5 / 10, pass** (no 0). Trust and sources goes back to 1 because FR-1 is fixed. Speed stays at ½ (LCP and CLS not measured under JOURNEY_STRICT). Report: `journey-test-reviewer-2026-12-12.md`. I did not add a section there: this round only wrote review.md, as instructed.

Not checked: a real screen reader, an intended user's walk.

**Verdict: Approve** (screen skill: Ship). No open Important.

Reviewer: Approve e843d113fcaaebd2c937ed7baa50a169ae459d11

## CI fix review (diff only: a65129355f..0a46aad0d5)

**0 Important, 0 Nit, 0 Pre-existing.** Fixes the CI `types` job failure (TS2345 at `tests/check_pl14_proof_numbers_browser.ts:87`). Root cause, not symptom: the source table is JSON read at run time, so its fields may hold any value. The parameter type now says that.

* **Change:** `api/src/coverage-rows.ts:57` widens `officialCitation`'s parameter from `Partial<FeeSource>` to `{ [K in keyof FeeSource]?: unknown }`. The field names are still tied to `FeeSource`, so a renamed field still fails the type check.
* **Behaviour unchanged and safe:** the body is unchanged (`:58-60`). A non-object or null returns false. `url`, `page`, `quote` and `read` are each read only through `text()` (`:45`), which gives `""` for anything that is not a string, so the result is a URL parse failure, an empty page or quote, or a failed date match, and every one of those returns false. `quote_kind` is compared exactly (`=== "IRCC's words"`). No field is read in any other way. The one other caller (`:74`) still passes a fee line's `source`.
* **Evidence I re-ran:** `node …/product/tools/typecheck.mjs` (NODE_OPTIONS=--max-old-space-size=12288) gives `PASS  no new type errors (15 known, 0 fixed)` (api 15 known, web 0). `npx tsx tests/check_pl14_proof_numbers_browser.ts 1 none` with no server: PN4 (3 lines) and PN5 (4 lines) all pass. Only "the check ran to the end" fails, because no database is running on :54329, as expected.

Nothing outside the diff was reviewed. Verdict: **Approve**.

Reviewer: Approve 0a46aad0d585838dcccc5d92849351f3566d86e5
