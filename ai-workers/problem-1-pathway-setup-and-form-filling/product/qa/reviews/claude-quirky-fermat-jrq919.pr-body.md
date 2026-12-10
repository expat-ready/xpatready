Title: records: shape S5 batch 4

**Records only (BACKLOG.md and this body).** Shaping session S5 (compressed plan v2, P-992): batch 4 of 4, the last. Batches 1-3 merged (#6258, #6264, #6304). With this batch every S5 row is Ready, or listed below as a question or a founder step.

| Row | Area | Size | Sits under | Waits on |
|---|---|---|---|---|
| ADOPT-29 "Getting set up" link | screens | S | R1.80, Demo cut line (IR-4) | ADOPT-05 |
| ADOPT-32 invoices by age | screens (read only) | S | R1.80 anchor (FO-7) | — |
| ADOPT-33 firm-wide signature list | runtime + screens | M | R1.54 | — |
| ADOPT-35 portal consents (read only) | screens | M | R1.28, R1.62 | ADOPT-02; question 2 |
| C6.6-PROOF (CR-278) C6.6's own pack | runtime (acceptance pack) | S | C6.6 / R1.80 anchor | — |
| ADOBE-2b (CR-342) next Adobe proof, timed | evidence (Mac) | S | R1.80 | ADOBE-2a merged |
| FORMS-80b (CR-343) effort forecast | evidence (records) | S | R1.80 | ADOBE-2a, ADOBE-2b |
| TRK-8D-52a (CR-344) Mac demo as offline backup | evidence (Mac) | S | R1.107 | — |

Duplicate check: searched BACKLOG.md, qa/BUGS.md, open PRs, main's code at 4bea6294, the completion register; none.

**S5 scope accounted for (32 rows):** ADOPT Should 28: 27 Ready across batches 1-4 (ADOPT-02 as ADOPT-02C + ADOPT-02), ADOPT-36 a question (below). Pathway Configurator studio Should 4: C6.6-PROOF, ADOBE-2b (ADOBE-2 stays the parent, one edition per PR), FORMS-80b, TRK-8D-52a.

**Proposed focus lines for the Lead** (focus-list.md not edited here):
`| R1.80 | ADOPT-29, ADOPT-32, C6.6-PROOF, ADOBE-2b, FORMS-80b | <Lead> | S5 batch 4 (Should, W3; ADOPT-29 beside the Demo cut's IR-4) |`
`| R1.54, R1.28, R1.107 | ADOPT-33, ADOPT-35, TRK-8D-52a | <Lead> | S5 batch 4 (Should) |`

**Questions for the tech lead**
1. **ADOPT-36 (virtual scrolling of the import report) looks met already:** the import report is paged by the server (`page`, `pageSize`, `total` in the import contract), so a long import never loads every row. Recommendation: drop ADOPT-36 as met (no row); if a page size over ~200 rows is wanted later, a row then.
2. **ADOPT-35: may a client withdraw a consent themselves in the portal?** Recommendation: not in R1; the portal shows consents read-only with "To change a consent, message your firm", and staff record the withdrawal as today (R1.28). Unconfirmed: no counsel.
3. Still open from earlier batches: ADOPT-02 vs CP1-* (#6258); ADOPT-12 vs PF-19c part 2, ADOPT-14 one-session rule, ADOPT-10 baton (#6264). Recommendations are in those PR bodies.

**Founder steps (not shaped; for the Lead to put one at a time):**
* FORMS-80's four questions (`design/forms-80-2026-12-08.md` §6): (a) accept P1 as the 10 forms in §4; (b) IMM 0008, 0008 DEP and 5562 Online by default on PNP / Express Entry?; (c) is citizenship in scope?; (d) can we get a firm's real case mix to replace IRCC's volume? ADOBE-2b uses P1's order meanwhile.
* ADOPT-16's WebKit CI step (`.github/`, founder merges, P-986), named in #6264.

check-docs: `bash product/tools/check-docs.sh` exit 0 ("docs OK").

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrRZbY6UNkL72ibsja
