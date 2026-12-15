# qa findings closed by MINOR-BATCH-R1 (PR #6878; moved word for word from `qa/BUGS.md`, AGENTS.md rule 8; closed rows go in the lane's own file under qa/reports, not into BUGS-CLOSED.md: the tech lead, 15 Dec)

This PR first closed 8 rows (13 Dec). After the merge of main on 15 Dec, six of them, QA-112, QA-114, QA-115, QA-116, QA-117 and QA-124, had already been closed on main by sweep E1. Their record is `qa/reports/2026-12-15-capability-minor-sweep-e1-closed-rows.md`, and this PR keeps main's text for them. Closed here: 2. QA-108 closes with this PR's code fix (`engine/import.ts`, guarded by `check_s7_load.ts` Step 6). QA-91 closes on the re-check below. The Lead's condition (16:47Z 13 Dec) stands: the next qa after-merge round confirms both and reopens either if it still happens.

## The open rows as they stood in `qa/BUGS.md` (main, 15 Dec)

| # | Type · Severity | Capability · Req./decision | Found · last seen | What happens (short) | Lane | Status |
|---|---|---|---|---|---|---|
| QA-108 | UX · Minor | C3.10 · P-63, PRODUCT §4 | a9fe60c0 | The Load sample summary says "164 canonical fields added, 0 canonical fields reused" and "form-native form field checks stay with the field map" … | runtime (S7 rewrites the loader) | Open |
| QA-91 | UX · Minor | C11.12 · P-110 (Stop, progress) | 170659bc (code reading … | Who can be › AI now runs both rounds inside one HTTP request (`people-ai.ts` propose: up to 2 rounds × 2 attempts × 300 s), with no progress, no Stop and no run card … | runtime | Open |

## How each was retested (the lane's re-check, 13 Dec)

| # | Type · Severity | Capability | Found | Closed on | How it was retested |
|---|---|---|---|---|---|
| QA-91 | UX · Minor | C11.12 · P-110 (Stop, progress) | 170659bc (code reading … | 13 Dec, runtime lane MINOR-BATCH-R1 re-check, main e57e8e959, isolated copies on :4471/:4472 | No longer happens on main: Who can be › AI now runs as a background run with the shared run card (4 steps, Stop, worst case). check_qa91_who_can_be_run 21/21 exit 0 and check_qa91_who_can_be_run_browser 10/10 exit 0 on a copy with the fake launcher (US$0). No code change |
| QA-108 | UX · Minor | C3.10 · P-63, PRODUCT §4 | a9fe60c0 | 13 Dec, runtime lane MINOR-BATCH-R1 re-check, main e57e8e959, isolated copies on :4471/:4472 | The menu's Load sample (the six) no longer says it: its answer has no "canonical" or "form-native". The older sample's count labels (engine/import.ts) still said "form-native form field checks"; they reach the suites' fixture and the Demo menu's "Start With an LMIA from its reviewed release" (its answer and audit line, api/src/demo.ts). Reworded at the one place that writes the label (MINOR-BATCH-R1). New step in check_s7_load: FAIL on main ("64 checks (form-native form field checks …)"), 24/24 exit 0 with the fix |
