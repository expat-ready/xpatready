# A468 (founder 29 Nov; file named OS-0a468.sh: check-guards-d.sh reads only OS-<digits>...): no Lead turn ends while a
# cloud lane waits for the Lead with no typed answer in its page since its last message (lane-wait-guard.py, run by
# stop-check.sh). Each row switches one part off, so check-lane-wait-guard.sh must fail.
TESTS="$TESTS check-lane-wait-guard.sh"
MUT="$MUT"'
A468 answered|product/tools/lane-wait-guard.py|s/if not k or answered(acts, k, since) or/if not k or/|check-lane-wait-guard.sh'
