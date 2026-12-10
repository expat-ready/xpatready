Title: records: shape S1 batch 1 — Production look PL-1, PL-2, PL-4, PL-5, PL-8, PL-9, PL-10, PL-11 into BACKLOG Ready

Records only: `product/BACKLOG.md` (one new table of 8 Ready rows above "Next") and this body. No app code, no gate file, no RULES.md or DECISIONS.md edit; nothing moved or deleted. US$0. Shaping session S1 of the compressed plan v2 (P-991, P-992; scope S1 = Release 1 capability Must + Production look Must, split by Lead 94). The current Lead reads and labels this batch.

## What
8 rows from `design/compressed-plan-2026-12-10/moscow.csv` with status "Not shaped", Must, wave "W1 visible: demo", in CSV order: CR-346 PL-1, CR-347 PL-2, CR-349 PL-4, CR-350 PL-5, CR-352 PL-8, CR-353 PL-9, CR-354 PL-10, CR-355 PL-11. Each row has a duplicate check, a touch list, what it waits on, the focus line it sits under, a size, a testable Done when ending "Stop after 3 tries" (LR-121), its area, and its decisions quoted. The table sits above the third-track lines so `task-spec.py` and `focus-check.py` read these rows first; the old lines stay as history.

Duplicate check: searched BACKLOG*.md, `qa/BUGS.md`, `qa/CAPABILITIES.md`, `git log origin/main --grep <id>`, the open PR list (read once, 10 Dec ~07:xx IST), and the app code on origin/main c9d33d85; found PL-1 = #5893 (merged) and PL-2 = #5873 (merged), so both are shaped as qa-proof rows, not builds; none for the other six.

## Findings the Lead should know
* **PL-1 and PL-2 are built, not "Not shaped".** #5893 (case page: Overview 0.80 s, all calls 1.72 s on a cloud copy) and #5873 (`demo-golden.sh`, "Last reset" line, nightly check) are merged; neither has a qa verdict. The register's CR-346 and CR-347 status is out of date (register owner's fix, not done here).
* **PL-4 is mostly built** (PF-19b): Easy DKIM, MAIL FROM, DMARC p=none (Sample), unsubscribe headers, bounce alarm. Left: pin the 2048-bit DKIM key and the real-inbox proof, which needs a stage with a domain (STAGING-DOMAIN #6117, P-977).

## Question for the tech lead
1. **PL-8 part 2: where the public status page is hosted.** A page served by the app itself goes down with it. Options: (a) part 1 only for the demo (in-app `/status` over the health checks and maintenance mode, shaped here), and part 2 later as a static page on our own AWS account (S3 + CloudFront, already in the stack), updated by a scheduled probe; (b) a hosted status service (needs the STANDARDS §1 gate and P-587 "gold class"). **Recommendation: (a)**, because it adds no new vendor and part 1 already covers the demo's "maintenance shows within 2 min".
2. **Focus list:** PL-4 (R1.1 line), PL-8 (R1.113 line), and PL-5, PL-9, PL-10, PL-11 (the R1.80 compressed-plan anchor) are not on `focus-list.md`; `focus-check.py` refuses a brief for them until the Lead adds them (checked: "OFF THE FOCUS LIST: this brief is for PL-4"). PL-1 and PL-2 are on the Demo cut line.
3. PL-9 and PL-11 take their screen list from DEMO-SCRIPT (due Fri 11 Dec); until then, the research's 10 screens.

## Founder-step rows in scope S1 (not shaped, for the Lead)
CR-001 R1.1 (founder step; status "Founder step", not "Not shaped"). The other founder-touching parts in S1 (outside clocks) are named in their batches.

## Checks (each exit 0 on this head)
* `bash product/tools/check-docs.sh` → "docs OK", exit 0.
* `python3 -I product/tools/trace-requirements.py --check <origin/main's BACKLOG with its history/>` → "PASS every new shaped Release 1 row carries a Source that resolves", exit 0.
* `python3 -I product/tools/task-spec.py <row>` → exit 0 for all 8 rows.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJphKKZCFAiMWUditzD
