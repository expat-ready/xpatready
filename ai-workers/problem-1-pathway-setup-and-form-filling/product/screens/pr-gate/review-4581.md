Reviewer: Approve 05db4a19ca491a61301b5a9127ad74b9e596a7c3

Independent Opus reviewer (fresh context, read-only), PR #4581 tools/pr-gate.sh (founder A561).

Round 1 on 2ea815138: Changes. I1 body-file check could publish files outside the repo or untracked (prefix without trailing slash, symlinks, untracked secrets); I2 GraphQL errors return HTTP 200 so a failed ready exited 0. Nits: head sha unvalidated, null comment bodies, curl ~/.curlrc and token on argv, head race, unlabel 404, missing self-test cases.

Round 2 (diff only 2ea815138..05db4a19c): Approve. I1 fixed (realpath, "$top/" prefix, git ls-files --error-unmatch; sibling folder, outside symlink and untracked file refused). I2 fixed (jq -e on errors == null and isDraft == false; curl failure caught by pipefail). Head sha regex, (.body // ""), token off the command line done. bash -n clean; self-test 12/12. Approve matcher sound (41-char, trailing text, uppercase, wrong head, short sha, not-at-line-start refused; CRLF accepted).

Nit (non-blocking): unlabel, line 84: a network-level curl failure exits with curl's own code before the 200|404 check; add `|| code=000`.
