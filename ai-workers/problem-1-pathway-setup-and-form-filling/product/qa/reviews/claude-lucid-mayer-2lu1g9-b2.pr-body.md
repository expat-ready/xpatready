Title: records: shape S4 batch 2

**Records only (BACKLOG.md and this body).** Shaping session S4 of the compressed plan v2 (P-991, P-992, #6238): Should · Additional requirements, second 40 in `moscow.csv` order. Batch 2 of 5: CR-571 to CR-604. Branch from origin/main 6f525c37 (batch 1 is on `claude/lucid-mayer-2lu1g9`; no shared lines: batch 2's section sits above "Follow-ups of P-916").

**Rows made Ready** (new section "S4 shaping, batch 2"):

| Row | CR | Area | Size | Sits under (focus) | Waits on |
|---|---|---|---|---|---|
| SA1-COUNTRY country record | CR-571 | runtime + screens (migration) | M | R1.84 (not listed), R1.19 ✓ | — |
| SA1-PACK-AUDIT pack changes on the audit chain | CR-572 | runtime | S | R1.8 ✓ | — |
| SA1-REQUEST-DOC requested document on one case | CR-576 | runtime + screens (migration) | M (re-sized from S) | R1.63 / C6.4 (not listed) | — |
| SA1B-VALIDITY validity vs filing date and stay | CR-580 | runtime | S | R1.70 (not listed) | — |
| SA1B-CARRY six details carry as "please confirm" | CR-587 | runtime | S | R1.72 ✓, R1.106 ✓ | — |
| SA1B-OFFER employer offer on exempt WP filing | CR-594 | runtime + screens | M | R1.98 ✓ | CS-98a only if it touches `employer-link.ts` |
| SA2-OWNER-MFA platform reset of a firm Owner's two-step | CR-595 | runtime + screens | S | R1.117 ✓, R1.5 ✓ | — |
| SA4-TAXNUM firm tax numbers, invoice details | CR-604 | runtime + screens (migration, money) | M | R1.21 (not listed) | — |

Each row has a duplicate check (P-526), touch list, R1 item, size, testable Done when ending "stop after 3 tries" (LR-121), area, quoted decisions and a hashed `Source:`.

**Founder-step rows in this batch:** none.

**Proposed focus lines for the Lead** (P-991, no force-fit): `| R1.84 | SA1-COUNTRY | <Lead> | country record (S4 b2) |`; `| R1.63 | SA1-REQUEST-DOC | <Lead> | requested document on one case (S4 b2) |`; `| R1.70 | SA1B-VALIDITY | <Lead> | validity vs filing date (S4 b2) |`; `| R1.21 | SA4-TAXNUM | <Lead> | firm tax numbers and invoice details (S4 b2) |`.

**Questions for the tech lead** (with my recommendation; everything else is shaped):
1. **SA1B-CARRY's register name is wider than its requirement.** CR-587 says "Assessment answers carry from prospect to the new case"; the card SA-1B-202 (changed v2.5, AG03-D7) carries **only the six personal details** and keeps the assessment in the prospect module (SA1B-D87). **Recommendation:** shape to the card (done); the completion register's business name is corrected at the Lead's next register refresh.
2. **Official values.** SA1B-VALIDITY (IRCC's passport-versus-permit rule) and SA4-TAXNUM (the CRA's GST/HST and QST formats) need canada.ca citations. **Recommendation:** the builder cites them in `compliance-trace.md` (page, quote, date) as part of the row; until cited the check is labelled Sample. SA4-TAXNUM's invoice content is "Unconfirmed: no counsel".
3. **Three migrations in this batch** (SA1-COUNTRY platform, SA1-REQUEST-DOC case side, SA4-TAXNUM platform): each additive. **Recommendation:** SA1-COUNTRY and SA4-TAXNUM hold the platform baton one after the other (P-600: parallel only when both only add tables or columns to different tables, which they do: `plat_country` new, firm tax columns on the firm's billing profile).

**Duplicate check:** BACKLOG.md, `qa/BUGS.md`, open PRs ("records: shape": #6258, #6259, #6260, batch 1), main's code (per row). Partial overlaps named per row (in-firm two-step reset, CS-D7 flags, existing pack audit lines, R1.21b's own GST/HST line).

**Checks:** `bash product/tools/check-docs.sh` exits 0 ("docs OK"). No gate file, app code, RULES.md or DECISIONS.md touched. US$0.

**Not labelled:** the current Lead labels it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqG3pisqBAmSy8aFr9
