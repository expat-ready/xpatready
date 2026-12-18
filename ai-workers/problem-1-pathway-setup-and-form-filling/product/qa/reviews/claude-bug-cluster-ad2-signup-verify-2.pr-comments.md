# PR #7817 (CL-AD2): steps for the Lead (P-911)

Ready for review, please: the lane's ready call was refused by P-911, word for word: "Rule P-911 (lane REST): a `gh api` write must be one plain command … everything else (labels, ready, merge, gate lines) goes in the comments file for the Lead".

* Head f37427d86a. `reviewer-gate` is green ("Reviewed"): `Fresh reviewer: Approve 34d256972245f2d1d129607ec4a8a3723306b048` and `Reviewer: Approve 34d256972245f2d1d129607ec4a8a3723306b048` are on the PR. f37427d86a is a body-only records tail. Your `Lead read the diff: f37427d86a…` line is also on the PR.
* Readying starts the full CI run (P-371). The label `review: approved` is yours to decide; the brief gives the lane no label.
* **Do not merge between 09:30 and 12:00 IST on Sat 19 Dec: staging is in use.** If CI is green after 09:30, hold the label or the merge until 12:00.
