# Completion register build kit

`run.sh` rebuilds `../completion-register.md` and `../completion-register.csv` (founder ask 10 Dec 2026, row ids CR-nnn).
* `build.py` reads `qa/CAPABILITIES.md`, `BACKLOG.md` (line 1137 to the end), the cut list (`../cutlist-forecast-2026-12-10/rows.csv`), the P-967 re-sort (`../r1-resort-2026-12-09/resort.csv`), the production inputs checklist, the AG7109 build rows, the 17 Nov full-power plan, plus the hand-kept `asks.tsv` (open founder asks) and `decisions.tsv` (decisions that promise work and have no BACKLOG row), and PR evidence: merges on `origin/main` (git) and open PRs (GitHub API; `CR_OFFLINE=1` uses the 10 Dec 05:03 IST snapshot `open-prs-2026-12-10-0503.txt`).
* `write.py` numbers the rows and writes both files; `method.md` and `norow.md` are sections 5 and 6 word for word.
* **Ids are stable:** `write.py` keeps every id already in the committed CSV (matched on "Source IDs") and gives new rows the next free number; a row that drops out of the inputs is reported, so it is recorded as Dropped rather than lost.
* **Method limit (Lead 92, 10 Dec):** a BACKLOG row's status comes from product PR titles only (records and qa PRs are ignored). A row built in parts shows In flight while only a part or step A is seen. The register says the same in §1.
