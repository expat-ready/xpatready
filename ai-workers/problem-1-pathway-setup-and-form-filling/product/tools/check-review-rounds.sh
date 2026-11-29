#!/usr/bin/env bash
# Test of review-rounds.py for the guards (its mutation rows need a bash test): runs test_review_rounds.py, which covers the
# round limit (P-293, P-783 (1)), the Lead's "Lead allows round N:" line and a fresh reviewer's decision (Lead 17,
# 29 Nov: "Fresh reviewer: <verdict> <sha>" starts a new count, so round 3+ never waits on the Lead). US$0, no network.
#   bash product/tools/check-review-rounds.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
out=$(python3 -I "$TOOLS/test_review_rounds.py" 2>&1); r=$?
ok "test_review_rounds.py: every case passes (the limit, the Lead's allowance, a fresh reviewer's decision)" "$([ $r = 0 ] && grep -q '^OK$' <<<"$out" && echo 1)" "exit $r: $(grep -E '^(FAIL|ERROR):' <<<"$out" | head -3)"
finish
