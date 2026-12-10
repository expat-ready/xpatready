Title: records: shape S4 batch 3

**Records only (BACKLOG.md and this body).** Shaping session S4 of the compressed plan v2 (P-991, P-992, #6238): Should · Additional requirements, second 40 in `moscow.csv` order. Batch 3 of 5: CR-606 to CR-624. Branch from origin/main a01c9d99 (batch 1 merged as #6267; batch 2 on `claude/lucid-mayer-2lu1g9-b2`; each batch's section sits at its own place, no shared lines).

**Rows made Ready** (new section "S4 shaping, batch 3", above "R1.52 follow-ups"):

| Row | CR | Area | Size | Sits under (focus) | Waits on |
|---|---|---|---|---|---|
| SA4-TERMS-YEARLY yearly commitment in the terms | CR-606 | records + runtime (data-insert migration) | S | R1.100 ✓ | — |
| SA4-PLANS-SIDE plans side by side in sign-up and billing | CR-607 | screens | S | R1.89 ✓ | — |
| SA5-SEND-GUARDS empty and must-fill fields | CR-618 | runtime + screens | M (re-sized from S) | R1.45 (not listed) | — |
| SA5-AUTO-GUARDS locked messages, missing firm detail | CR-619 | runtime + screens | M | R1.36 ✓ | — |
| SA5-CASE-FIELDS case record fields, case number in subject | CR-620 | runtime | M | R1.45 (not listed) | — |
| SA5-OPEN-ITEMS copy-of-file starters | CR-621 | runtime | S | R1.85 ✓ | SA5-CASE-FIELDS (same file) |
| SA5-INTERAC Interac message line | CR-622 | runtime (money) | S | R1.56 ✓ | — |
| SA6-ATTACHED attached records follow their parent | CR-624 | runtime (permissions) | S | R1.6 (not listed) | — |

Each row has a duplicate check (P-526), touch list, R1 item, size, testable Done when ending "stop after 3 tries" (LR-121), area, quoted decisions and a hashed `Source:`.

**Founder-step rows in this batch:** none.

**Proposed focus lines for the Lead** (P-991, no force-fit): `| R1.45 | SA5-SEND-GUARDS, SA5-CASE-FIELDS | <Lead> | message guards and case fields (S4 b3) |`; `| R1.6 | SA6-ATTACHED | <Lead> | attached records follow their parent (S4 b3) |`.

**Questions for the tech lead** (with my recommendation; everything else is shaped):
1. **SA4-PLANS-SIDE and PL-3.** PL-3 built the public pricing page's per-plan list (`pricing-included.ts`). **Recommendation:** SA4-PLANS-SIDE adds only the sign-up change and the billing plan change, reusing PL-3's words (as shaped); no second plan list.
2. **SA4-TERMS-YEARLY publishes a new terms version**, so every firm's Owner re-accepts at the next sign-in (PF-5t's rule). **Recommendation:** accept that (it is what a terms change means); the wording is Sample, "Unconfirmed: no counsel".

**Duplicate check:** BACKLOG.md (PL-3 found, named), `qa/BUGS.md`, open PRs ("records: shape": other shapers' batches and my batches 1-2), main's code (per row). Partial overlaps named per row (`fillFields` refusing an absent field; tasks' Restricted parent).

**Checks:** `bash product/tools/check-docs.sh` exits 0 ("docs OK"). No gate file, app code, RULES.md or DECISIONS.md touched. US$0.

**Not labelled:** the current Lead labels it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqG3pisqBAmSy8aFr9
