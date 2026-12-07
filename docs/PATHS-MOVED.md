# Paths moved (repository clean-up, 2026-11)

Records keep their facts (P-188): an old record names a path as it was. This table says where each path went, stage by stage (`ai-workers/problem-1-pathway-setup-and-form-filling/product/design/repo-cleanup-plan-2026-11-17.md`). A removed path is still in git history at tag `history/pre-cleanup-2026-11`: `git show history/pre-cleanup-2026-11:<old path>`.

| Stage | Old path | Now | Merged |
|---|---|---|---|
| 1 | `ai-workers/illustrations/`, `checks/`, `requirements/`, `research/`, `commercial/`, `problem-2-ai-across-case-and-business/` | removed (tag) | |
| 1 | `ai-workers/NEXT.md`, `PROGRESS.md`, `README.md`, `START-HERE.md`, `assumptions.md`, `terminology-register.md` | removed (tag) | |
| 1 | `ai-workers/tools/` (all but `prompt-log.sh`, `freshness.sh` and `s3-working/`) | removed (tag); `s3-working/` kept: `prototype/tests/p2_acceptance.py` imports `s3_data.py` from it | |
| 1 | `delivery-reset-2026-10-21/`, `playbook/`, `requirements-planning/`, `fresh-start-prompt.md` | removed (tag) | |
| 1 | `ai-workers/problem-1-pathway-setup-and-form-filling/devin-review/` | removed (tag) | |
| 1 | `ai-workers/decisions.md` (October AIW-D rows) | kept; moves with the docs in stage 6 | |
| 3 | `…/product/scout/` (brief, charters, findings SC-1 to SC-5, all "Sent to Lead"; 33 reports), `…/product/lanes/scout.md` | removed; the lane was retired 29 Oct (P-146). Every file is at tag `history/pre-cleanup-2026-11` and in main's history before this stage (`git show 7f07ae66f:<old path>`) | |
| 3 | `…/prototype/studio/tests/scout/` (7 hand-run October walks, in no suite) | removed; at `7f07ae66f` (the tag holds an older copy of the six scripts) | |
| 3 | `…/prototype/p3/releases/c1-v1/`, `c1-v2/` (releases superseded by `c1-v3`; c1-v3's `supersedes` hash names c1-v2) | removed; at tag `history/pre-cleanup-2026-11` and `7f07ae66f`. `c1-v3` stays: the demo and four tests read it | |
| 3 | `…/product/history/lab-2026-12-06/` (25 of its 26 files are byte copies of files at tag `history/lab-2026-12`) | **kept**: the lab's home since 6 Dec; `.github/workflows/ci.yml`, `pr-rules.yml`, `.mergify.yml`, `REVIEW.md` and the glossary point into it. Retiring it means editing those gate files (founder-merged): the Lead's call | |
