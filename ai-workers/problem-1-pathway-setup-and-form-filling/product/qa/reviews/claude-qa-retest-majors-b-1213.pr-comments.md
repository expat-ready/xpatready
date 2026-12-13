# For the tech lead: #6778 (qa capability retest Majors B, 13 Dec)

* **Label request:** `review: approved` on #6778 (records only: `qa/BUGS.md`, `qa/BUGS-CLOSED.md`, a report, the PR body; no app code, tools or workflows). The lane's label call was refused, quoted word for word (P-892):
  > PreToolUse:Bash hook error: Rule P-911 (lane REST): a `gh api` write must be one plain command (no ; && || | ` $( > < or newline). Fix: lanes may only open their own draft PR (…) or comment (…); everything else (labels, ready, merge, gate lines) goes in the comments file for the Lead (product/qa/reviews/<branch>.pr-comments.md).
* **Question for the tech lead 1:** QA-931 has 4 of 5 first-try records after its fix (#6687): close on the 5th without another qa round (any lane quoting the job), or keep it for qa?
* **Question for the tech lead 2:** QA-181 (now Minor): should a fresh lane session continue another session's branch that is under 24 h old (today: `claude/qa-capability-r15-1213`)?
* **New Major for the screens lane:** QA-1091, `check_c69_page_browser.cjs:77` focus after Run case check (retry-only passes 7 and 8 Dec).
