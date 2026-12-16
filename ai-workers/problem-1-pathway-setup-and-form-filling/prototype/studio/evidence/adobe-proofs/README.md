# Forms evidence index: Adobe proofs, one form edition each (P-535 L2, ADOBE-2)

Sample facts only (made up; never submit). A form edition counts as covered only after its own Adobe run passes on a copy the app filled; no edition rides on another's run. Writer: every proof here is on our writer's copy (the app's own fill step). P-535 L2's "a copy their writer made" (the team's engine) was stopped with the integration (P-569; `product/rules/merged-and-retired-2026-11-16.md` IDX-3); if the integration resumes, each edition needs its own run on the team writer's copy before it counts under L2. PDFs and screenshots stay in the private notes (AGENTS rule 1); each file names where.

| # | Form | Edition | Kind | Adobe run | Result | Evidence |
|---|---|---|---|---|---|---|
| 1 | IMM 5257 | 09-2023 | dynamic, 5 barcodes | 19 Nov 2026, Acrobat 26.002.22031 | Validate passed on the first press; 5/5 barcodes, 186/186 positions; 75/75 read back | `../c7-2-adobe-validate/result.json` (R1.80) |
| 2 | IMM 5476 | 11-2021 | static, no barcode, no Validate button | 10 Dec 2026, Acrobat 26.003.22110 | the DOB date check passed on its value (the 3 signature-date checks hold empty boxes, for pen); Save worked with no message; no other validation script in the file; 23/23 read back; saved bytes identical; counted by Lead 95 (#6261) | `imm5476-11-2021.json` (ADOBE-2a) |

Next in pathway order (design/forms-80-2026-12-08.md section 4, P1): IMM 5475, IMM 5409, IMM 5257 SCH1, IMM 5645, IMM 5707, IMM 1295, IMM 1294, IMM 5646; then P2. A Validate failure becomes a forms bug row, never a fix in the proof's PR.
