# qa re-walk brief — R1.22 (and R1.105) after #5220, #5221, #5328, #5334

Run /qa capability R1.22 R1.105
Item: R1.22, R1.105
Model: Opus 5.5, effort: medium (P-930). Live AI off, fake rail, US$0. Isolated copies only, never :4400.

**Why now:** the four parts the 5 Dec score named missing (PF-11 part 2b #5220, PF-11s #5221, PF-11x #5328, PF-5s-p3 #5334) are all on main b8eb29a41 (06 Dec 21:54 IST). `screens/R1.22/concept.md` and its challenge found nothing left on screen; clause 3's runtime half has gaps (`challenge.md` B1, B2).

**Read first:** the R1.22 and R1.105 rows in `qa/CAPABILITIES.md`; `qa/reports/2026-12-05-capability-R1.22-R1.105.md` ("Re-walk plan"); P-916 (narrowed Done when); `screens/R1.22/concept.md`.

**Walk, on a fresh isolated copy of today's main, twice each:**
1. Clause 1: `tests/qa/check_r122_hold_banner.ts` (was 1/2) and `tests/check_pf5sp3_hold_banner_browser.ts`: sample-solo on PAYMENT_HOLD shows the banner on Home and Tasks; Home loads.
2. Clause 2: `check_pf5s2_billing_browser`, `check_pf16_billing_emails` (regression only).
3. Clause 3: `check_pf11_firm_export`, `check_pf11x_case_firm_export`, `check_pf11s_export_browser`; open the zip of a held firm with cases and money and list its folders (platform, front office, client money, cases, forms, documents); the hold page's Download your data panel shows the deletion date and downloads; an Admin sees history but no request button. **Also the cancelling path** (challenge M1): sample-solo Active and set to cancel shows the Download your data panel with no deletion date, the Owner requests and downloads, an Admin sees no button. **And what the zip leaves out** (M2): read its README.txt for every "not in this download" line and compare the schema's firm-scoped models with the exported sections plus each module's left-out list; clause 3 scores *not* while signed scans, fee receipts, filled forms or unplaced firm tables are missing, unless the founder rules them later (`concept.md` question 1).
4. Clause 4: the audit lines for hold, cancel, export request, ready and downloaded, read in `audit_event`.
5. R1.105: `tests/journeys/j_105.ts`; relabel W4's screen step ("(missing: PF-11s …)") and W5's missing-parts list (it still names the case side's sections), labels only and expect W5 to fail by design until the Lead answers the 5 Dec R1.105/P-916 question.

**Duplicate check:** read origin/main b8eb29a412 at 21:56 IST after a fresh fetch; open qa PRs read then: none on R1.22 or R1.105 (#5219 and #5044 are general after-merge sweeps); no qa branch holds a newer R1.22 score.

**Touches:** qa/reports/<date>-capability-R1.22-R1.105.md, qa/reports/<date>-qaR122/, qa/CAPABILITIES.md (rows R1.22, R1.105), qa/BUGS.md, tests/journeys/j_105.ts (W4 label only), tests/qa/check_r122_hold_banner.ts. No app code.

**Done when:** `qa/reports/<date>-capability-R1.22-R1.105.md` is pushed with each check's exit code and count (two runs each), the R1.22 and R1.105 rows in `qa/CAPABILITIES.md` carry the new score (Works only with every clause passing twice and gate A PASS), and any new bug is a `qa/BUGS.md` row. Stop after 3 tries on the same failing check: ask as "Question for the tech lead" with the log line.

**Not in scope:** PF-11x-f2 (content hashes in the download): note it, do not fail clause 3 on it unless the Lead rules otherwise; the 90-day close (R1.22-later, P-916).

**Do it yourself:** git, `product/tools/gh.sh` (GitHub API), `prototype/studio/tools/isolated.sh`, Playwright (pre-installed), bash. Never label, mark ready or merge.
