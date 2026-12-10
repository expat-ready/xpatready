Title: records: shape S5 batch 2

**Records only (BACKLOG.md and this body).** Shaping session S5 (compressed plan v2, P-992): batch 2 of 5, ADOPT rows in CSV order after the shell rows. Batch 1 merged as #6258. Rows sit in the "S5 shaping" section, in the same table.

| Row | Area | Size | Sits under | Waits on |
|---|---|---|---|---|
| ADOPT-07 find results page | screens | M | R1.102 | — |
| ADOPT-08 calendar month view | screens | M | R1.39 | — |
| ADOPT-09 Home team load + stages | screens | M | R1.79 | — |
| ADOPT-10 client document meter | screens | S (re-sized from M) | R1.101 | baton with CP1-STILLNEEDED |
| ADOPT-11 portal bottom bar | screens | S | R1.62 | ADOPT-02 |
| ADOPT-12 template must-keep, versions, compare | screens + runtime | M | R1.46 | the Lead's answer on the duplicate |
| ADOPT-14 signed in now | screens | S (re-sized from M) | R1.5 | — |
| ADOPT-16 WebKit smoke | screens (tests) | S | R1.80 anchor | — |

Duplicate check: searched BACKLOG.md, qa/BUGS.md, open PRs (0 open naming ADOPT), main's code at d08e39ee, the completion register; none except the two below.

**Proposed focus lines for the Lead** (focus-list.md not edited here):
`| R1.102, R1.39, R1.79, R1.101, R1.62, R1.46, R1.5 | ADOPT-07, ADOPT-08, ADOPT-09, ADOPT-10, ADOPT-11, ADOPT-12, ADOPT-14 | <Lead> | S5 batch 2 (Should, W3) |`
`| R1.80 | ADOPT-16 | <Lead> | S5 batch 2: WebKit smoke (Should, W3) |`

**Questions for the tech lead**
1. *(carried from #6258, still open)* ADOPT-02 portal tabs vs the CP1-* rows: recommendation, ADOPT-02 is only the tabbed shell over our proven flows; CP1-* rows add the content.
2. **ADOPT-12 duplicates part of PF-19c part 2.** The firm-templates API's own header lists "must-keep, history, reset and compare" as not built (PF-19c part 2). Recommendation: ADOPT-12 is that work for firm templates; PF-19c part 2 keeps only drafts, French (after launch, P-960 (5)) and "Send me a test". ADOPT-12 is marked as waiting on this answer.
3. **ADOPT-14: our product keeps one session per person** (a new sign-in ends the older one), so CR-879's "my devices" list would always hold one line. Recommendation: the narrower row as written (my current sign-in on My account; "Signed in now" on the Team page; no schema).
4. **ADOPT-10 and CP1-STILLNEEDED edit the same client link page** (`runtime/link-page.tsx`). Recommendation: keep both, never run at once (baton); whichever starts first, the other rebases.

**Founder steps (not shaped; for the Lead):**
* ADOPT-16's CI step that installs WebKit and runs the smoke check with it is a `.github/` gate-file change: our reviewer's Approve plus the founder's merge (P-986). One small PR after ADOPT-16 lands.

check-docs: `bash product/tools/check-docs.sh` exit 0 ("docs OK").

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrRZbY6UNkL72ibsja
