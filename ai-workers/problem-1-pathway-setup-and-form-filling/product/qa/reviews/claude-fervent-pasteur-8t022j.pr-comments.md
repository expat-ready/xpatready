<!-- PIPE-C16-READER (branch claude/fervent-pasteur-8t022j): lines for the Lead or the Founder desk to post, each as its own PR comment, in this order. A lane's gh writes are refused, so these are staged here. -->

1. Review round 1 (on 2dbeec1b65e482dfdf35a32610019220d28119fb, the only code commit): a fresh Opus reviewer approved with 0 Important, 2 Nits and 0 Pre-existing. Self-test: exit 0, 128 ok. The Nits are answered here with no code change, so the approved commit stays the head's code:
   * Nit 1 (the status words are matched case-sensitively, unlike NOTLANE): this is deliberate. The desk writes status words in capitals. A case-insensitive match would strip ordinary words such as "Active forms" or "Done-list screens" from a lane title. "▶ Current Lead" would still count as a lane; if the desk ever writes mixed case, a one-line follow-up can strip the word only when a mark comes before it.
   * Nit 2 (`Desk\b` in NOTLANE ignores case, so lane titles that start with "desk" are excluded): no lane is named that way today. Lane titles start with an area or a row id (P-948). Kept.
   Every commit after 2dbeec1b65e482dfdf35a32610019220d28119fb is records only (product/qa/reviews/claude-fervent-pasteur-8t022j.*). Check that `git diff 2dbeec1b65e482dfdf35a32610019220d28119fb..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. Question for the tech lead: please adopt the PIPE-C16-READER row from the PR body into BACKLOG.md (P-949). The founder merges this PR (.claude/ path).
