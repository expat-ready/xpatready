**qa after-merge, tonight's batch (for the tech lead, Lead 4, 15 Dec 22:5x IST).** Records and replayable checks only. Tested on origin/main **a52601eb** (#7239's merge, the newest), each check twice, each run on a fresh isolated copy, US$0, never :4400.

Scope, the rows each merge claims to close or prove:
* #7017 (narrow widths): QA-813 (layout part), QA-282, QA-846, QA-872; QA-1115 was a question (stays open).
* #7018 (wording): QA-169, QA-870, QA-890, QA-809; QA-1116 and QA-393 in part (stay open).
* #7251 SE-3 (R1.80, R1.82): `check_se3_four_cases.ts`.
* #7258 (film-path): QA-1300 to QA-1315 (QA-1311 withdrawn), re-proved by `tests/qa/check_qa_film_path_1215.cjs`.
* #7247 (GJ14): QA-1210, QA-1211.
* #7210: QA-1127 + 3 (QA-388, QA-445, QA-446, the rows its changed tests guard).
* #7254 (DKIM): `deploy/cdk` tests and synth.
* #7239 (staging content staff): the tool's own local tests only.
* #7267 (F-10) and #7272 (QA-1302): only once merged=true by the API.

Status: in progress. Results, the report and the hand-over follow in later commits and in the PR's "Hand-over:" comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKKApT7aEWCwSXNG7C4
