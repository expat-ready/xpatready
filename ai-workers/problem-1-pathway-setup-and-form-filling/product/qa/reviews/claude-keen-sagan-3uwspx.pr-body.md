Title: evidence: DD-4 — readiness and data-room pack (PRR, C4, SBOM, DORA, privacy, SOC 2 TSC gaps, cost per firm)

Docs only (no app code, no tools/ or .github/ edits; live AI off; US$0). Evidence lane, for the current Lead; row DD-4 DATA-ROOM (fourth track, P-947), read on lead/2026-12-08 (57b8f1b327, da4122a51d) until records PR #5854 merges.

## What and why
A readiness and data-room pack an acquirer or investor can score, in `product/design/data-room-2026-12/` (index: `README.md`), standard formats only (P-502):
* `prr.md`: production-readiness review on Google SRE's Launch Coordination Checklist (Appendix E), ten headings: overall **Not ready** for the first real firm's data, 7 blockers named.
* `mvp-checklist-c-refresh.md`: MVP-CHECKLIST §C (C1–C33) status column brought from 14 Nov to main 471857333 (Done 0 → 10, In progress 3 → 14, Not started 22 → 9), each with qa evidence.
* `product-s1-refresh.md`: PRODUCT §1 rewritten from the October prototype text to Release 1 (106 of 110 Works).
* `c4-context.md`, `c4-container.md`: C4 levels 1 and 2 in Mermaid.
* `sbom/*.cdx.json` + `sbom-and-licence-scan.md`: CycloneDX 1.5 SBOMs (today's image: the app's full tree 888 + env/node 13, since dev packages are not pruned yet; app production 448; cloud estate code 27) and the licence scan: no strong copyleft taken; today's image carries MPL-2.0 (26) and EPL-2.0 (1) build tools until DD-3 prunes it; the production set is all permissive.
* `dora-snapshot.md`: DORA five through skill cto-review (our side only; bands not checked, so none claimed).
* `data-map.md`, `pia-draft.md`, `processor-agreement-template.md`, `breach-register.md`: PIPEDA and Quebec Law 25.
* `soc2-tsc-gap-list.md`: all 61 AICPA TSC criteria: met 25, partly met 22, gap 14, each to a row or evidence.
* `cost-per-firm.md`: about US$7–8 a firm a month at 100 firms (estimate, from `aws-staging-needs-2026-12-03.md` §4).

## Plan
1. Read the row, MVP-CHECKLIST §C, PRODUCT §1, cto-review, qa's register, the adapters list, the CDK and runbooks. 2. Run the tools (SBOM, licence count, measures.py). 3. Write one file per item with its source. 4. Fresh reviewer on the exact head.

## Done when
Done when: every item is a file under design/data-room-2026-12/ with its source; the SBOM and licence scan come from tools (commands named); the gap list maps each TSC criterion to a row or "met: <evidence>".
Test: `README.md` table lists all 14 items with file and source; `sbom-and-licence-scan.md` names `npm sbom --sbom-format cyclonedx --omit dev --package-lock-only` and the `python3` count command (re-run on the committed SBOM gives the same counts); `soc2-tsc-gap-list.md` has 61 criterion rows, each starting `met:`, `partly met:` or `gap →` (counted by a python3 one-liner: 61 = 25 + 22 + 14).
Stop after 3 tries.

## Checks and results
* SBOM: `npm sbom` (npm 10.9.9) exit 0 for both lockfiles; `json.load` reads both; bomFormat CycloneDX, specVersion 1.5.
* Licence count command re-run on the committed file: same counts as the page (MIT 380, Apache-2.0 41 …, NONE 3, resolved by hand to MIT).
* `tools/measures.py --days 7 --ref origin/main`: printed the five values used (window 1–8 Dec 04:50 IST).
* TSC rows: 61, met 25, partly met 22, gap 14.
* `run-suites.sh`, `graph.mjs`, `count-any.mjs`: not applicable (no code); results below once run.

## Duplicate check
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md ("data room", "SBOM", "CycloneDX", "PRR", "C4", "PIA", "SOC 2", "breach register", "cost per firm"), open PRs, main's `design/`; none (PL-5 owns the trust page's SOC 2 line: linked, not repeated; R1.86 is the firms' breach register: linked).

## Deviations (said, not silent)
* `npm sbom` refuses a root package without a `version`; it runs on a scratch copy of package.json and the lockfile with `0.0.0-dd4` added (the app is untouched; the command is in the page). A download of the CycloneDX CLI through npx was refused by the session's safety check, so npm's own exporter is used.
* MVP-CHECKLIST §C and PRODUCT §1 are the Lead's records: the refreshed text is in this folder, not written into those files (see Questions).
* Not in the SBOMs: the base image's Debian packages (image scan belongs with DD-3) and the Python fill helper (not in the image today).

## Review rounds
* Round 1 (fresh screen-reviewer on 98f3f16b97): Changes. Important: "nothing copyleft ships" was wrong, the image keeps dev packages (`Dockerfile` 17–18, 36): fixed, full-tree and env/node SBOMs added, wording corrected. Nit: SBOM command wrote into the app folder: fixed (writes to `sbom/`). Nit: CC6.4 "met" without AWS's report: now partly met (tally 25/22/14). Pre-existing: image ships dev packages: DD-3 owns it.

## On the demo
Nothing changes on :4400 (docs only). Read `product/design/data-room-2026-12/README.md` on GitHub; the C4 pages render as diagrams.

## Cost and context
US$0. Context share: about 35% of this session.

Docs read: none (no new library API).

## Questions
1. Copy `mvp-checklist-c-refresh.md`'s status column into `MVP-CHECKLIST.md` §C and `product-s1-refresh.md` into `PRODUCT.md` §1 at the next records pass? Recommendation: yes, both.
2. Add the four proposed rows GOV-1 to GOV-4 (policies, people, risk and continuity, vendors) from `soc2-tsc-gap-list.md` to the fourth track? Recommendation: GOV-1 and GOV-4 now (they are named in 7 of the 14 gaps and feed PL-5), GOV-2 and GOV-3 after the first firm.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotF2q3QJtptyCym36K
