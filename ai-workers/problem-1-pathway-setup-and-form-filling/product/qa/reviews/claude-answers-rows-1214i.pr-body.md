records: P-1019–P-1023 (QA-371 yes, QA-438 block, #6867 auto-merge, SE-4 staging passwords by agents, opener App checks) and rows QA371-LAST-STAGE-KEYS, QA438-STUDY-PERMIT-GATE

Answers Lead, for Lead 7. The founder's answers were typed to Founder desk 5 at 05:4x IST on 14 Dec.

## Explainer
What changed:
* Three DECISIONS rows:
  * P-1019: the last stage records its own key details.
  * P-1020: Start next stage is blocked until the study permit is recorded as submitted, refusing with "Record the study permit as submitted first".
  * P-1021: the 21:44 IST auto-merge on #6867 was the founder's own, and auto-merge stays off until P-1017.
* Two runtime BACKLOG rows. Both touch `case-stages.ts` and `stages.tsx`, so QA438 waits on QA371.

Also P-1022: SE-4's staging passwords are generated and kept by the agents in `xr/staging/SMOKE_STAFF_TOTP` (#6901's challenge question). And P-1023: the qa PR opener App has Checks: Read and write.

Why: the founder answered QA-371, QA-438, SE-4's password question and the Checks grant.

What could break: nothing. This is the records text only. RULES.md is folded to P-1021 (IDX-66), and the old page is kept in `history/RULES-2026-12-14-0550-answers-lead.md` (the docs check allows at most 3 rows of lag).

Note: the founder cited "C6.17 BR-6". In B139's concept the key-detail rule is BR-3 (BR-6 is documents). P-1019 records both, and the cite isn't changed silently.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
