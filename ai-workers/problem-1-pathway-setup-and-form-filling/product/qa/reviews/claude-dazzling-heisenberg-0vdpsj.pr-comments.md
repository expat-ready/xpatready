# PR #7102 — comments for the Lead (qa lane, CLOSE-BY-EVIDENCE-C)

* **Merged main once after #7006 (the tech lead's order, 14 Dec):** main d85cec838 merged into the branch; main's `qa/BUGS.md` and `BUGS-CLOSED.md` kept, only sweep C's changes added (all 24 rows were word for word the same on d85cec838).
* **Diff-only reviewer, round 1 (head 2d4bb07ec6): Changes requested.** Important: closing QA-425 dropped its open half (merging the near-twin library types). Fixed in dd0890b6c9: QA-425 stays open, narrowed to that merge, lane forms.
* **Counts now (the PR body says 6 closed; this replaces it):** 24 checked · **5 closed with proof** (QA-423, QA-424, QA-501, QA-503, QA-797) · **1 narrowed** (QA-425) · **18 still failing**.
* **Diff-only reviewer, round 2 (fresh context):** no Important; nits left as they are (QA-755 "not re-checked, needs the Mac" rather than "still happens"; QA-513 "still open" rather than "still happens").

Reviewer: Approve dd0890b6c9

* Label: please add `review: approved` (records only). A lane may not label (P-911).
