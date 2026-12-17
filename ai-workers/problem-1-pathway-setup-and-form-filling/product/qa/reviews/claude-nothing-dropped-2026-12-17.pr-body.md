Title: qa: nothing-dropped audit 17 Dec — every founder decision P-1000..P-1075 and every FILM-1-READY line traced; 3 red, register status gaps

## What and why
The founder asked on 17 Dec (~17:0x IST): "make sure we are not silently dropping anything". This is an independent, read-only audit, not the Lead's. One new file: `product/qa/audits/nothing-dropped-2026-12-17.md`. DECISIONS, STATE, BACKLOG and the register are untouched. The Lead makes the fixes.

Coverage: all 76 decision rows P-1000..P-1075 (P-1071..P-1075 read from branch `lead/2026-12-17-l9-b5b` at a110948574), all 30 FILM-1-READY lines, founder asks A615..A638 and the 10-11 Dec rows P-988..P-999 where they matter. Checked against main b2b78f4d31, the register rebuilt on b5b (CR-001..CR-1292), 34 open PRs and 1,200 closed PRs back to 10 Dec.

## Findings in brief
* **Red: in no record, or carried in name only (3).** P-1017 (agents' own GitHub account) has no row, PR or drop. P-1015 (a "[Major QA-NNN]" title tag sets urgent) and P-1011 (2) (drop the "R1." title clause): #6908 and #7009 were closed on 16 Dec "carried into MERGIFY-QUEUE-SET", but that row's text does not include either.
* **Status contradicts evidence.** The register shows Done on a title match for SEC-3, UI-SHELL-POLISH (only the concept merged), FILM-STAGING-SIGNIN and CI-SPEED-3 (#2756 from November). It shows "Not shaped" for QA-1240-FIX and QA-1241-FIX (merged and closed by qa), CAPS-REVIEW (merged) and PRICING-APPLY ("ready"). R1.98 reads Works, but LMIA-VERIFY found 21 of 23 P-992 Must LMIA rows missing (R198-REOPEN has no lane).
* **Parked without an owner or a live date.** About 60 rows carry the placeholder "shape by 14 Dec 11:00". The founder's first priority, CP1-PORTAL-SIGN #6838, has been idle since 16 Dec. NARRATION-VOICE-OPTIONS (Film 1 line 8) has no lane. FILM-1-READY lines 12, 16, 17, 25 and 29 have no work row.
* **Records not on main.** P-1046..P-1070 are only in #7582. P-1071..P-1075 and Film line 30 are only on b5b, which has no PR. The register on main is still the 10 Dec build.

## Test
Records only. Every claim names its file:line, PR number or register ID. No app code, no gate file.

## Not done (by the brief)
No label, no ready, no approve; no edits to DECISIONS, STATE, BACKLOG or the register.
