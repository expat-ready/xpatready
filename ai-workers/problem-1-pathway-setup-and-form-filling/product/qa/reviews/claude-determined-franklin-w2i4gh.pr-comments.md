# Lines for the tech lead to post on expat-ready/xpatready#6799 (P-911: the lane does not post gate lines)

Reviewer: Changes cb13f92e1fc52efefe22ee731dd2e5a1be703a6d

Reviewer: Block d36dbd5bf0230408a1dc72730a2c7cfa2b1fab7c

Question for the tech lead (REVIEW.md §6): round 2 was a Block on Important 1 (the seed acted on a person's first retainer from "Standard retainer"). Fixed on the next head: `ownRetainer` counts only the prospect's only retainer from the file's template at version 1 with exactly the file's fee rows; IR-2c's new fail step fails on d36dbd5 and passes now; PL-2 25/0. Please post `Lead allows round 3:` (the reviewer checks the diff since d36dbd5) or choose a fresh reviewer for the whole head (`Fresh reviewer: <verdict> <sha>`).

Round 3 (allowed by the tech lead, diff d36dbd5..9dfdb896, the same reviewer): Approve, 0 Important. The line for you to post (also the label guard's line):

Reviewer: Approve 9dfdb896786124aac03141126c65398398da7e7c

Note: the commit after 9dfdb896 records round 3 only (review.md, this file, the PR body under product/qa/reviews/); no app or test file changes. Whether that records commit needs the Approve line moved to the new head is the tech lead's call (label guard, P-318).

Batch #7122 fix (Lead 2's note, comment 7707398905): check_csk1_client's Lead 61 line now scopes its client.created count (none for a directly opened client; every one in the copy from a won prospect). Diff-only fresh review of 9e666f22..a32c8cde (the fix commit a32c8cde after the clean merge of main d52439fc): Approve, 0 Important, 3 Nit (a reset of this copy would orphan an earlier event and fail the line, it cannot pass wrongly; a duplicate client.created for one client is no longer caught, outside Lead 61; the ok label is long). The line for you to post:

Reviewer: Approve a32c8cde7f5c7c8cc6959646886c2025c8a78cfe

Note: the commit after a32c8cde records this review only (this file); no app or test file changes.
