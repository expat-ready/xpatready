Title: records: AG-17 and CP-9 rows for Release 1 (P-954)

## What
Shaping lane AG17-CP9-SHAPE (records only, no app code; Opus 5.5 medium, P-788; live AI off, US$0). Founder ruling **P-954** (8 Dec, "In R1, as charter says"): AG-17 (employer / LMIA) and CP-9 (corporate portal) are in Release 1.

* `product/design/ag17-cp9-r1-rows-2026-12-08.md`: what was read, the gap below, every in-scope requirement ID mapped to a row, decisions taken from the requirements, two founder questions, waves, open-PR overlaps.
* `product/BACKLOG.md`: new section "AG-17 and CP-9 in Release 1 (P-954)" with 22 rows (AG17-C, -1, -2a, -2b, -3..-12, -EVm; CP9-C, -1..-6), each with plain words, requirement IDs, a duplicate check against `main`, a touch list, Done when (a named test that fails before and passes after), waits-on, migration and new-screen flags, and a size.

## Gap the Lead should know first
R1.98 is Works on its **narrowed** clauses (P-916: front office). The LMIA casework it stands on (CS-98r, CS-98a-e, CS-98s1-s2, CS-98s3a-c; `R1.98-later`) is **not on `main`**: CS-98a is open in #5845 and nothing under `api/src/case-delivery/corporate/` exists. Every AG17 row waits on its CS-98 row and none re-specifies it. CP9-1 and CP9-2 can start now.

## Size and order
26 lane-days (AG-17 18, CP-9 8), in four waves; critical path AG17-1 → AG17-2a → AG17-2b → AG17-4 (5.5 lane-days) after the CS-98 core. Three schema batons in three different area files (case-corporate, platform-client-identity, front-office-sales).

## Questions for the founder (via the tech lead)
1. Employer portal read-only in Release 1 as the charter's "CP-9 Employer view (read-only)" says (**recommended**), or employer self-service uploads per AG-17-21 (+~2 lane-days)?
2. Quick LMIA check: keep only the typed values on the prospect until the first LMIA file pre-fills from them (**recommended**; AG02-P102), or store nothing and drop AG-17-78's pre-fill?

## Immigration facts
canada.ca does not resolve from the cloud (`getaddrinfo ENOTFOUND www.canada.ca`, 8 Dec). No value is in these rows; they read CS-98r's tables, Sample until row AG17-EVm cites them on the Mac (P-170). Legal points: "Unconfirmed: no counsel".

## Review
A fresh Opus reviewer re-ran five rows' duplicate checks against `origin/main`; its verdict and the staged `Reviewer: Approve <head>` line are in the lane's report to the Lead.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowYTfAcVTAddrEXKvJ
