Title: records: shape S5 batch 3

**Records only (BACKLOG.md and this body).** Shaping session S5 (compressed plan v2, P-992): batch 3 of 4, ADOPT rows in CSV order. Batches 1-2 merged (#6258, #6264). Rows sit in the "S5 shaping" section's table.

| Row | Area | Size | Sits under | Waits on |
|---|---|---|---|---|
| ADOPT-17 token contrast check | screens (tests) | S | R1.80 anchor (PL-11) | — |
| ADOPT-18 dev-only style guide | screens | M | R1.80 anchor (PL-10) | ADOPT-05 |
| ADOPT-19 shared no-access state | screens | M (re-sized from S: 12 files) | R1.80 anchor | baton on those 12 files |
| ADOPT-21 booking intake questions + daily limit | schema + runtime + screens | M | R1.37 | the Lead's read of the migration (P-601) |
| ADOPT-22 copy hours to other days | screens | S | R1.41 | — |
| ADOPT-24 sales funnel, time in stage, sources | runtime + screens | M (re-sized from L) | R1.79 | baton with AG17-11 on dashboards.ts |
| ADOPT-25 move-to-stage menu | screens | S | R1.30 | — |
| ADOPT-26 tasks due strip + bulk reschedule | screens | S | R1.75 | — |

Duplicate check: searched BACKLOG.md, qa/BUGS.md, open PRs (0 open naming ADOPT), main's code at bf60a890, the completion register; none.

**Proposed focus lines for the Lead** (focus-list.md not edited here):
`| R1.80 | ADOPT-17, ADOPT-18, ADOPT-19 | <Lead> | S5 batch 3: quality rows (Should, W3) |`
`| R1.37, R1.41, R1.79, R1.30, R1.75 | ADOPT-21, ADOPT-22, ADOPT-24, ADOPT-25, ADOPT-26 | <Lead> | S5 batch 3 (Should, W3) |`

**Questions for the tech lead:** none new. Still open from #6258/#6264: ADOPT-02 vs CP1-*; ADOPT-12 vs PF-19c part 2; ADOPT-14 one-session rule; ADOPT-10 baton with CP1-STILLNEEDED (recommendations there).

**Founder steps:** none in this batch.

check-docs: `bash product/tools/check-docs.sh` exit 0 ("docs OK") on the head. The first commit had one MISSING LINK (ADOPT-18 cited the UI kit's MODULE.md by a short path); the second commit gives its full path.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrRZbY6UNkL72ibsja
