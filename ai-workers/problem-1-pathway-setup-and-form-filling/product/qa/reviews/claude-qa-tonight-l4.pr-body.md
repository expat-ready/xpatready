**qa after-merge, tonight's batch (for the tech lead, Lead 4, 15 Dec 22:5x IST).** Records and replayable checks only. Tested on origin/main **a52601eb** (#7239's merge, the newest), each check twice: the app checks each time on a fresh isolated copy, and the pure checks (no server) without one. US$0, never :4400.

Scope, the rows each merge claims to close or prove:
* #7017 (narrow widths): QA-813 (layout part), QA-282, QA-846, QA-872; QA-1115 was a question (stays open).
* #7018 (wording): QA-169, QA-870, QA-890, QA-809; QA-1116 and QA-393 in part (stay open).
* #7251 SE-3 (R1.80, R1.82): `check_se3_four_cases.ts`.
* #7258 (film-path): QA-1300 to QA-1315 (QA-1311 withdrawn). `tests/qa/check_qa_film_path_1215.cjs` covers 8 of them: QA-1300, 1301, 1302, 1304, 1305, 1306, 1307, 1314. The others were found by hand and have no fix merged.
* #7247 (GJ14): QA-1210, QA-1211.
* #7210: QA-1127 + 3 (QA-388, QA-445, QA-446, the rows its changed tests guard).
* #7254 (DKIM): `deploy/cdk` tests (`npm test`; the synth was read this afternoon on b3d8c6f56d, not again tonight).
* #7239 (staging content staff): the tool's own local tests only.
* #7267 (F-10) and #7272 (QA-1302): only once merged=true by the API.

**Result** (`product/qa/reports/2026-12-15-after-merge-l4-tonight.md`):
* **Closed by evidence (twice each):** QA-846 and QA-872 (#7017); QA-169, QA-870, QA-890 and QA-809 (#7018). Rows are in `BUGS-CLOSED.md` with their full original text and the copy and GitHub run ids. Open rows: **236 → 230**.
* **Kept open, each with a fix proposal:**
  * QA-813: the date part, `trust/party.tsx:39`.
  * QA-282: the file-address part.
  * QA-1115, QA-1116, QA-393: not claimed fixed, or fixed only in part.
* **Re-proved still failing:** the film-path rows QA-1300, 1301, 1302 (Major), 1304, 1305, 1306, 1307 and 1314. `check_qa_film_path_1215.cjs` fails 0/19 twice.
* **Not tested:** #7267 and #7272, which were not merged (merged=false).
* **Re-proved closed:** QA-1127, QA-388, QA-445, QA-446, QA-1210, QA-1211.
* **Proved:** SE-3 (16/16), PL-4 (cdk 298/298), and #7239's tool tests (38/38, plus `cmp` exit 0).
* **New bugs:** none.
* **Replayable check fixed:** `tests/qa/check_qa_film_path_1215.cjs` now uses the studio's Playwright and launch options; a bare `require("playwright")` found no browser in a cloud copy.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKKApT7aEWCwSXNG7C4
