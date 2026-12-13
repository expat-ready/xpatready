<!-- Close-by-evidence sweep A (branch claude/jolly-johnson-ls7e0r, PR https://github.com/expat-ready/xpatready/pull/6898): lines staged for the founder at 09:00 IST, each as its own PR comment, in this order. Not posted by the lane (Answers Lead, for Lead 7, 14 Dec). -->

1. Merge of main, cb382f16724e0da9bf6f3c685989e9c397fef31f: #6898 was dequeued at 17:54 UTC 13 Dec ("conflict with base branch") because main's close-by-evidence sweep B and MINOR-BATCH-F1 had touched `qa/BUGS.md`. The merge keeps main's `qa/BUGS.md` whole (QA-1140 onward, sweep B's note, the MINOR-BATCH statuses) and leaves the 25 sweep A closures out of it. Main had edited none of the 25 rows, so the closed copies need no newer text. `qa/BUGS-CLOSED.md` merged cleanly (each of the 25 once). `product/tools/check-docs.sh`: exit 0. `git diff origin/main..cb382f16 --stat`: the four records files only. A tail read of the merge SHA was asked for on the PR.

2. Every commit after cb382f16 is this file only. Check that `git diff cb382f16724e0da9bf6f3c685989e9c397fef31f..<PR head> --stat` shows only it and that the tail read of cb382f16 found nothing. Then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>
