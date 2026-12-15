Title: qa: MINOR-SWEEP-E1 batch 2 — QA-388, QA-864, QA-1161, QA-1162, QA-1164, QA-1180, QA-1181 closed with proof; 121 Minor rows read and left open (notes in the report)

Records only (no app code, no check changed). Only the 7 closed rows leave `qa/BUGS.md` (moved word for word); no open row is edited (Lead 3, 15 Dec). Lane: qa, cloud copy, isolated copies only, AI_LIVE off, US$0.

**Asked by:** the tech lead (Lead 3), through the Founder desk, 15 Dec: a records PR per batch; only rows closed leave `qa/BUGS.md` (moved word for word); rows that stay open are not edited, their notes and class tags are here and in the PR body. **Main:** code read and checks on 714c202ef; merged with faf4ac062 before the push (one studio file changed, `tests/check_ij3_no_actor_header.ts`, read by no row here). **Where:** cloud qa copy, isolated copies only (:4471-:4474), AI_LIVE off, US$0. Never :4400.

## Verdict
Open Minor rows above QA-292 that no open PR named or edited at the start (15 Dec ~02:30 UTC): **128, all code-read.** **7 closed with proof** (each row's own check run twice): QA-388, QA-864, QA-1161, QA-1162, QA-1164, QA-1180, QA-1181. Fewer than 25: no other eligible row is fixed on main.

Overlap with the parallel lanes, found before the push: MINOR-SWEEP-E3 (merged, 5a69ee5d37) closed QA-612, and MINOR-SWEEP-E2 (#7194, open) closes QA-304, 354, 370, 372 and 376. My runs proved the same six; they are left to those lanes and not closed here. Proofs, in case one is needed: QA-612 `check_qa612_expired_check.ts` 9/9 twice; QA-304 `check_minor_batch_s2.ts` 21/21 twice; QA-354 `check_minor_batch_s3.ts` 22/22 twice and `qa/check_qa354_coverage_words.ts` 1/1 twice; QA-370 the same s3 run and `qa/check_qa370_start_dialog_deadline.ts` 2/2 twice; QA-372 the same s3 run and `qa/check_qa372_start_forms_count.ts` 2/2 twice; QA-376 `qa/check_qa376_withdrawn_tooltip_keyboard.cjs` 2/2 twice (40 Tabs each) on the configured checkpoint.

## Closed (7)
Proof per row: `qa/BUGS-CLOSED.md` and `qa/reports/2026-12-15-capability-minor-sweep-e1-b2-closed-rows.md`.
| Row | Check (main 714c202ef, each twice) | Result |
|---|---|---|
| QA-388 | `tests/runtime/check_pl17_grouping.ts` (pure); `tests/check_pl17_grouping_browser.ts` (fresh copy each) | 32/32, 32/32; 22/22, 22/22 ("Part n of N" keeps N = 105) |
| QA-864 | `tests/check_pf22s_views_browser.ts` (fresh copy each, PLATFORM_IDENTITY=local) | 50/50, 50/50 (the QA-929 keyboard steps) |
| QA-1161, 1162, 1164, 1180, 1181 | `tests/check_s6_refusal_states_browser.ts` (fresh copy each, Sample firms) | 18/18, 18/18, every line naming the five rows PASS |

## Left open, rows QA-855 and up (27), with class tags (notes only; nothing moved on them: {'REAL': 21, 'COSMETIC-OFF-JOURNEY': 6})
* QA-868 · **REAL** — fix in code, not walked: `engine/runtime/readiness-figure.ts:107-109` leaves out submitted filings; close after one walk of a submitted case.
* QA-869 · **REAL** — still happens: `api/src/features/case-at-risk.ts:50-52` reads, compares and writes with no transaction or lock.
* QA-873 · **REAL** — still happens: `web/src/modules/system/banner-page.tsx:68-71` no "cancelled" words for a banner ended before it started.
* QA-874 · **COSMETIC-OFF-JOURNEY** — still happens: `web/src/pages/programs.tsx:148-151` Ctrl/Cmd+K listener has no hidden-tab guard.
* QA-880 · **REAL** — still happens: `api/src/front-office/signing/door.ts:103` says "This agreement has been signed." when only the client has signed; the other parts need a walk.
* QA-912 · **REAL** — still happens: `api/src/client-money/trust/reads.ts:39` and `trust/list.ts:62` add every payment row with no reversal taken off.
* QA-913 · **REAL** — still happens: `api/src/client-money/card/pay.ts:316-323` reads link ownership from the newest audit line; no pay-link column.
* QA-914 · **REAL** — still happens: `api/src/client-money/reports/exports.ts:158-160` writes the audit line before done.json, no dedupe.
* QA-915 · **REAL** — still happens: `api/src/front-office/booking/service.ts:724` reads the booker when the job runs.
* QA-923 · **REAL** — still happens: `markStarted` only at `web/src/modules/client-money/pay/pay-page.tsx:90`; `tests/qa/check_qa923_sign_pay_return_words.ts` still expects a fail.
* QA-1061 · **REAL** — still happens: `web/src/modules/platform/messages/messages-panel.tsx:37`, `:51`, `:57` unchanged.
* QA-1083 · **REAL** — not code: `product/design/demo-script-2026-12.md:40` scene 11 still says "the audit chain verified"; the tech lead rewords it.
* QA-1084 · **REAL** — not code: `demo-script-2026-12.md:36` scene 7; the tech lead decides between the script and the golden copy.
* QA-1113 · **COSMETIC-OFF-JOURNEY** — fix in code, not proved: `web/src/runtime/release-update.tsx:56` the button is now `size-6` (24 px) since PL22-K5-PLAIN; no check names QA-1113: one run of `tests/qa/ui-proven-1213/audit.cjs` on the case page closes it.
* QA-1114 · **REAL** — still happens: `web/src/runtime/cases.tsx:449` the persona name wins over the case's Sample name.
* QA-1128 · **REAL** — still happens: `web/src/modules/platform/help/help-page.tsx:28` one flat list, no grouping or search.
* QA-1130 · **COSMETIC-OFF-JOURNEY** — still happens: `public-trust-page.tsx:17` passes no `home`, so the logo is a `<span>` (`components/frame.tsx:129`).
* QA-1141 · **REAL** — still happens: `web/src/runtime/questionnaire.tsx:653-656` addRow moves no focus; Remove before Keep at `:722`.
* QA-1142 · **REAL** — still happens: only VV_VISIT_END_AFTER_START is seeded (`tests/runtime/setup_visitor_visa.ts:292`); no residence or education rule.
* QA-1145 · **REAL** — not code: reword C6.10 to match P-242, a records question for the tech lead; the app follows P-242.
* QA-1146 · **COSMETIC-OFF-JOURNEY** — still happens: `check_runtime_r1a.ts` unchanged and in no workflow; `check_runtime_r1c.cjs` changed 13 Dec but not shown green.
* QA-1160 · **REAL** — still happens: `merge-dialog.tsx:80` guard asks only after a field is touched; a backdrop click closes it; `tests/qa/check_qa1160_qa1164_m3_ui.cjs:32` still expects a fail.
* QA-1190 · **COSMETIC-OFF-JOURNEY** — still happens: `tools/demo-golden.sh:20` `curl -sS` prints curl's error; `:40` prints stage keys.
* QA-1251 · **REAL** — still happens: `web/src/modules/platform/import/contract.ts:102` says person/people and `:53` merge note shows for every target.
* QA-1264 · **REAL** — still happens: case search (`api/src/runtime.ts:1201`) does not match the old number; only the find box does.
* QA-1290 · **COSMETIC-OFF-JOURNEY** — still happens: `web/src/modules/platform/find/find-words.ts` unchanged since 12 Dec; probe only.
* QA-1291 · **REAL** — still happens: no double-click guard on Home's work links; replay `tests/qa/m3-ui-1214/probe-a4-dblclick.cjs` only.

## Left open, rows below QA-855 (88)
These sit in the ranges of the parallel lanes E2 (#7194, QA-298..QA-521) and E3 (merged, QA-523..QA-854), which carry their notes. My code read agreed on every one, with no new close: QA-298, QA-310, QA-313, QA-319, QA-320, QA-326, QA-331, QA-333, QA-334, QA-346, QA-351, QA-353, QA-357, QA-360, QA-365, QA-368, QA-369, QA-374, QA-377, QA-378, QA-380, QA-381, QA-382, QA-386, QA-387, QA-389, QA-407, QA-408, QA-409, QA-411, QA-412, QA-419, QA-420, QA-422, QA-425, QA-428, QA-429, QA-431, QA-432, QA-433, QA-434, QA-435, QA-436, QA-440, QA-443, QA-444, QA-447, QA-451, QA-475, QA-480, QA-500, QA-509, QA-512, QA-513, QA-521, QA-541, QA-571, QA-592, QA-603, QA-607, QA-609, QA-614, QA-615, QA-618, QA-623, QA-625, QA-626, QA-627, QA-656, QA-657, QA-695, QA-696, QA-697, QA-744, QA-755, QA-759, QA-775, QA-796, QA-798, QA-800, QA-810, QA-811, QA-812, QA-832, QA-840, QA-841, QA-845, QA-847. Rows that look fixed in code but have no check run (left open): QA-409 (labels; an axe walk), QA-447 W5 (`tests/qa/check_qa447_self_review_record.cjs`), QA-868 (a walk of a submitted case), QA-1113 (one run of `tests/qa/ui-proven-1213/audit.cjs`).

## Questions for the tech lead
1. Three sweeps (E1, E2, E3) ran over overlapping Minor rows today; six of my proofs duplicate theirs. Should the next batch take a range no other lane holds?
2. QA-420: the flake is fixed in its check; `product/tools/run-suites.sh:145` still quarantines `check_c613_filing_changes_browser.cjs`. Yours to lift.
3. QA-697: the number also labels PF-12b4's bypass audit in `tests/check_pf12b_bypass_audit.ts`; two findings share one id.

## Suggestions
* QA-433 and QA-284 share one cause (`web/src/runtime/filing-changes.tsx:74`); QA-408 and QA-310 share one (two release numbers). One row each fixes both. *Later*, *Capability*.

## Files
* `qa/BUGS.md`: 7 rows removed, nothing else changed.
* `qa/BUGS-CLOSED.md`: 7 rows with proof.
* `qa/reports/2026-12-15-capability-minor-sweep-e1-b2-closed-rows.md`: the 7 rows word for word, with proof.
* `qa/reports/2026-12-15-capability-minor-sweep-e1-b2.md`: the report.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKHpZ1r1TRERNr4adzk
