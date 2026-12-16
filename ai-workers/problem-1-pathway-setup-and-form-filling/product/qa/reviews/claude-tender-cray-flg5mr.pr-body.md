## qa milestone golden-journeys (R1.GJ): the nine Charter Appendix C journeys on main a11b22c34

**Verdict: 2 pass · 6 part · 1 fail** on main a11b22c34dd5615992b5ba9b49e0ecab8416a7a5. Live AI off, US$0, cloud qa copy, isolated copies only (never :4400). Records only: no app code.

| GJ | Journey | Result | Failing step · bug |
|---|---|---|---|
| 1 | Launch Canada | part | activate Canada not built (no country record) · QA-1067 Major |
| 2 | Sell and bill a firm | part | keyed Stripe walk j_91 red since 8 Dec · QA-1066 (open); the firm's tax number is missing from our invoice · QA-1068 Minor |
| 3 | Firm ready to work | part | open cases cannot be imported · QA-1069 Major (and R1.5 MFA Partial, QA-622/623) |
| 4 | Enquiry to paid engagement | pass | none (keyed BoldSign walk last green 7 Dec: worth a dispatch on main) |
| 5 | Family case to decision | part | staff cannot reject a document and ask again · QA-1070 Major; j_68 W8 judge drift · QA-1071 Minor |
| 6 | Money and trust | pass | none |
| 7 | Employer and LMIA | fail | recruitment bundle, signed offer, hand-off, employer summaries not built · QA-1072 Major |
| 8 | Privacy and rights | part | no human review of an automated result · QA-1073 Major |
| 9 | Change and recovery | part | a deactivated member still works cases · QA-622 Major (open since 21 Nov, still true) |

**Evidence:**
* 41 journey walks run with tests/journeys/walk.mjs, three at a time on isolated copies: 39 green. j_68 has 14 PASS and 1 FAIL. j_57 fails only because this copy has no Stripe test key; its keyed run on main is green.
* 6 acceptance packs through tools/gate-b.mjs, all exit 0: C5.1 49/49 on the six, C5.2, C9.5, C6.2, C6.4 and C8.2.
* 3 money checks, all exit 0: fo7b 108/0, fo7m 35/0, fo7c2b 53/0.
* The keyed Stripe and BoldSign runs were read from GitHub.

Every row of the scorecard names its walks with their counts and exit codes.

**Desk estimates checked:**
* GJ1 is part, not pass.
* GJ5 is part, not pass.
* GJ6 is pass, not part.
* The other six match the estimates.

**Language:** English only, by P-960 (5) and the founder's 11 Dec decision. The charter's "EN and FR" is noted as superseded.

**Files:**
* product/qa/golden-journeys-2026-12-11.md (new): one table, 9 rows.
* product/qa/BUGS.md: new rows QA-1067 to QA-1073.
* This body file, and the same text at product/qa/pr-body/tender-cray-flg5mr.md (the opener reads a qa PR's body there).

check-docs.sh exits 0.

**Questions for the tech lead:**
1. QA-1073 (human review of an automated result) has no backlog row. Which row owns it?
2. QA-1070: the cut-list marks AG9-REPLACE "covered, cite only", but no route or screen rejects a document. Should it be re-tagged as a build row?
3. GJ4's keyed e-signature evidence is from 7 Dec (walks-boldsign is dispatch-only). Should a dispatch on main run before Sat 12 Dec?

Not tested: French, a separate phone-width pass, staging (refused by the proxy), and the Stripe and BoldSign keys (read from GitHub instead). The walks are scripted person walks run headless; there was no headed hand walk on the cloud copy.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo3umguPzyAmK5nNZY
