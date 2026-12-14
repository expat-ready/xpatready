# PR #7107 (AG18-PEOPLE point (2)): lines and asks for the Lead (P-911)

Reviewer: Changes 539d57fc762b16fb1302cb8362882bbfae250328
Reviewer: Approve 39cb037c1d8132f3c9839bae1d50a69b9e577ca4

Round 2 (diff only since 539d57fc): the reviewer and the breaker both Approve 39cb037c, with 0 Important and 0 Major. The commits after it change only `product/screens/AG18-PEOPLE/` (the two reports), the PR body and this file. The final head's Approve line is posted on the PR after a diff-only confirmation that nothing else changed.

Question for the tech lead: this PR adds a migration (`20261214101500_cases__ag18_people_client`: two nullable columns on `case_client`, a check, a unique partial index and a plain partial index; additive, with a rollback). P-823 needs your "Lead read the diff: <head>" line before the ready opener can make the draft ready.

Question for the tech lead: questions (1)-(3) and the pre-existing item in the PR body: the batch-wide file-owner question as its own row; a new firm's officer refused by AG18-CASE's opening; repeated old numbers in one file; no database rule of one client per person.
