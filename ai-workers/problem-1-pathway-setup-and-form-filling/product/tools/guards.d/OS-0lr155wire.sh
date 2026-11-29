# LR-155 slice (memory-enforcement audit 27 Nov, top 15 no. 2: built but not running): settings.json runs queued-push-guard.sh
# (B193, P-619); check-hooks-wired.sh drives it through those entries (ist-time-guard.py waits for its plan-word fix). Rows that unwire
# settings.json need check-guards.sh to read a .json target, and any change to check-guards.sh makes ci's fast job run the
# whole suite past its 10-minute limit (#4285), so they wait for that fix. These rows switch off the guard's review fixes:
# REST reads (GraphQL is refused in cloud sessions), the quote mask, the head filter, so check-queued-push-guard.sh fails.
TESTS="$TESTS check-hooks-wired.sh"
MUT="$MUT"'
LR155W rest view|product/tools/queued-push-guard.sh|s#gh api "repos/{owner}/{repo}/pulls/\$n"#gh pr view "$n" --json number,labels#|check-queued-push-guard.sh
LR155W rest list|product/tools/queued-push-guard.sh|s#gh api "repos/{owner}/{repo}/pulls?head={owner}%3A\$enc\&state=open"#gh pr list --head "$b" --state open --json number,labels#|check-queued-push-guard.sh
LR155W newline|product/tools/queued-push-guard.sh|s/\\n\]", " ", m.group/]", " ", m.group/|check-queued-push-guard.sh
LR155W headref|product/tools/queued-push-guard.sh|s/select(.head.ref == \$b) . //|check-queued-push-guard.sh
LR155W encode|product/tools/queued-push-guard.sh|s/pulls?head={owner}%3A\$enc/pulls?head={owner}:$b/|check-queued-push-guard.sh'
