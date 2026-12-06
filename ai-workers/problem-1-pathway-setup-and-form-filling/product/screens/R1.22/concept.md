# R1.22 — Suspend, cancel, failed-payment hold, data download on exit: nothing left to design

**Track T (P-931), screens lane, design only. Opus 5.5, effort medium. Live AI off, US$0.**
**Duplicate check:** fresh `git fetch origin` at **06 Dec 21:54 IST**, origin/main **b8eb29a4120bc0b51158e4cbf965be10000cc3ac**; open PRs read (26, through `product/tools/gh.sh`): none touches PF-5, PF-5s, PF-11, PF-11s, PF-11x, the hold banner or R1.22; BACKLOG, `history/BACKLOG-done-*.md`, `qa/BUGS.md` searched for PF-5 part 2, PF-11 parts 1-3; none open.

## Verdict: nothing in R1.22's narrowed Done when (P-916) is unbuilt
The 5 Dec qa capability report (`qa/reports/2026-12-05-capability-R1.22-R1.105.md`, Partial, 1 of 4 clauses) named four missing parts. All four merged on 6 Dec:

| Clause (P-916 wording) | Part qa named missing | On main | Where |
|---|---|---|---|
| 1 Failed test payment → read-only hold **with a banner** | PF-5s-p3 (QA-886) | merged #5334 (`5496027dc6`) | `web/src/modules/platform/trial-banner.tsx`, `api/src/platform/billing/banner.ts`; `tests/check_pf5sp3_hold_banner_browser.ts` |
| 2 Cancel keeps use to the period end | — | confirmed 5 Dec | `check_pf5s2_billing_browser` 55/55 |
| 3 Owner of a firm on hold or cancelling downloads its **full** data | PF-11 part 2b (client money) | merged #5220 (`d514685600`) | `api/src/features/client-money-firm-export.ts` |
| 3 (case side) | PF-11x | merged #5328 (`dc288e17ba`) | `api/src/features/case-firm-export.ts`; `tests/check_pf11x_case_firm_export.ts` |
| 3 (on screen) | PF-11s | merged #5221 (`ebb0e4c0fc`) | `web/src/modules/platform/saas/export/{export-page,download-panel}.tsx` (panel used by `billing-page.tsx`); `tests/check_pf11s_export_browser.ts` |
| 4 Every change audited | waits on 1 and 3 | lines exist (hold, cancel, `platform.firm_export.ready`, export history Downloaded) | to be scored by qa |

"PF-5 p2" and "PF-11 parts 1-3" in P-931's line are the older names of exactly these parts: PF-5 (sign-up and hold) is done (`history/BACKLOG-done-2026-11-28.md`), PF-11 part 1 #3411, part 2a #3686, part 2b #5220; PF-11's "release after a locked account is closed" waits on PF-27's close and the 90-day close (PF-11c part 2, AUD-2c) are **R1.22-later** by P-916, so out of this item.

## So no screen concept, no build brief
No element is left to design or build for R1.22; inventing one would be gold-plating (screen-concept, "do not add scope"). The next step is qa's: **re-walk R1.22 (and R1.105, which shares j_105) on today's main** — brief in `qa-rewalk-brief.md` beside this file.

## Known gaps that are not R1.22 clauses (follow-ups, already rows)
* **PF-11x-f2** (BACKLOG): `SECRET_FIELD` also drops content hashes such as `validated_copy.facts_hash` from the download. A hash, not client data; the row exists, owner unassigned. qa should note it, not fail clause 3 on it (question 1).
* `j_105` W4's screen step label still reads "(missing: PF-11s …)"; qa relabels it at the re-walk (label only, the step itself should now pass).
* `unpaid → PAYMENT_HOLD` has no named test (only `paused`); qa suggestion of 5 Dec, still open.

## Questions for the founder (at most three, recommendation first)
1. **Does R1.22 clause 3 ("full data") wait for PF-11x-f2 (content hashes kept in the download)?** Recommended: **No** — the hash is derived, not the firm's data; keep PF-11x-f2 as its own small follow-up. Alternative: hold Works until it merges.
2. **R1.105's "closed at 90 days": follow P-916 to R1.105-later too?** Recommended: **Yes**, the same close (PF-11c part 2, AUD-2c) is already later for R1.22; qa asked the Lead on 5 Dec and it is unanswered. Alternative: keep R1.105 at Partial until AUD-2c's bucket exists.

## Definition of ready
Acceptance test named: `/qa capability R1.22 R1.105` per `qa-rewalk-brief.md` (j_105, check_pf11s_export_browser, check_pf5sp3_hold_banner_browser, check_pf11x_case_firm_export, check_pf11_firm_export, tests/qa/check_r122_hold_banner). Row text: unchanged (qa/CAPABILITIES.md R1.22 as narrowed by P-916). Decisions: P-916 answered; questions 1-2 above are scoring questions, not build blockers.
