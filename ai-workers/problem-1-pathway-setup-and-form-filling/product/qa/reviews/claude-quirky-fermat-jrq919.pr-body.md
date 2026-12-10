Title: records: shape S5 batch 1

**Records only (BACKLOG.md and this body).** Shaping session S5 of the compressed plan v2 (P-992, #6238): Best of the team (ADOPT, 28 Should rows) + Pathway Configurator studio (4 Should rows). Batch 1 of 5: the shell rows first (plan §3 order 5), then CSV order.

**Rows made Ready** (new section "S5 shaping: Best of the team (ADOPT) and Pathway Configurator studio rows", just above "Third track"):

| Row | Area | Size | Sits under | Waits on |
|---|---|---|---|---|
| ADOPT-05 nav shell | screens | M | R1.80 anchor | — |
| ADOPT-13 settings hub | screens | S (re-sized from M) | R1.92 | ADOPT-05 |
| ADOPT-28 step frame | screens | S (re-sized from M) | R1.35, R1.29 | — |
| ADOPT-02C portal concept | screens (concept) | S | R1.62 | — |
| ADOPT-02 portal tabs | screens | L | R1.62 | ADOPT-02C |
| ADOPT-03 error boundary | screens | S | R1.80 anchor | — |
| ADOPT-04 code split | screens | S | R1.80 anchor | ADOPT-03 |
| ADOPT-06 list kit | screens | M | R1.95 | — |

Each row: duplicate check (P-526), touch list, R1 item, size, testable Done when with "stop after 3 tries" (LR-121), area, decisions quoted (P-992, the founder's 10 Dec "every angle" ask, P-984, P-223 (4), P-526, LR-121, STANDARDS §1, P-504). ADOPT-02 is split into a concept row (02C) and a build row because it adds new screen parts (P-223 (4)).

Duplicate check: searched BACKLOG.md, qa/BUGS.md, open PRs (search "ADOPT": 0 open), main's web code at c9d33d85, the completion register; none, except ADOPT-02 / CP1-* (below).

**Proposed focus lines for the Lead** (focus-list.md is the Lead's; not edited here):
`| R1.80 | ADOPT-05, ADOPT-03, ADOPT-04 | <Lead> | S5 batch 1: shell rows (Should, W3) |`
`| R1.92, R1.35, R1.29, R1.62, R1.95 | ADOPT-13, ADOPT-28, ADOPT-02C, ADOPT-02, ADOPT-06 | <Lead> | S5 batch 1 (Should, W3) |`

**Question for the tech lead (1):** ADOPT-02 (portal tabs) overlaps the CP1-* requirement rows (CR-647 to CR-651: Still needed list, rail, activity, case-view safety; other shapers' scope, Not shaped). Recommendation: ADOPT-02 stays only the tabbed shell over our proven link flows (no new client door, no new content); the CP1-* rows add content and proof inside it. If you prefer, fold ADOPT-02 into the CP1 shaper's batch instead.

**Founder steps:** none in this batch.

check-docs: `bash product/tools/check-docs.sh` exit 0 ("docs OK").

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrRZbY6UNkL72ibsja
