# LR-155 slice (memory-enforcement audit 27 Nov, top 15 no. 2: built but not running): settings.json runs ist-time-guard.py
# (P-302) and queued-push-guard.sh (B193, P-619). Each settings row unwires one entry (the file name it runs no longer
# exists, so the hook exits 0), so check-hooks-wired.sh must fail; the rest put the guard's GraphQL reads back (refused
# in cloud sessions, so the guard always failed open there), so check-queued-push-guard.sh must fail.
TESTS="$TESTS check-hooks-wired.sh"
MUT="$MUT"'
LR155W ist|../../.claude/settings.json|s/ist-time-guard\.py;/ist-time-guard-off.py;/|check-hooks-wired.sh
LR155W push bash|../../.claude/settings.json|0,/queued-push-guard\.sh;/s//queued-push-guard-off.sh;/|check-hooks-wired.sh
LR155W push mcp|../../.claude/settings.json|/"\^mcp__github__(push_files/,/queued-push-guard/s/queued-push-guard\.sh;/queued-push-guard-off.sh;/|check-hooks-wired.sh
LR155W edit matcher|../../.claude/settings.json|s/"\^(Edit.Write.MultiEdit)\$"/"^(Edit)$"/|check-hooks-wired.sh
LR155W mcp matcher|../../.claude/settings.json|s/push_files.create_or_update_file/push_files/|check-hooks-wired.sh
LR155W rest view|product/tools/queued-push-guard.sh|s#gh api "repos/{owner}/{repo}/pulls/\$n"#gh pr view "$n" --json number,labels#|check-queued-push-guard.sh
LR155W rest list|product/tools/queued-push-guard.sh|s#gh api "repos/{owner}/{repo}/pulls?head={owner}%3A\$enc\&state=open"#gh pr list --head "$b" --state open --json number,labels#|check-queued-push-guard.sh
LR155W newline|product/tools/queued-push-guard.sh|s/\\n\]", " ", m.group/]", " ", m.group/|check-queued-push-guard.sh
LR155W headref|product/tools/queued-push-guard.sh|s/select(.head.ref == \$b) . //|check-queued-push-guard.sh
LR155W encode|product/tools/queued-push-guard.sh|s/pulls?head={owner}%3A\$enc/pulls?head={owner}:$b/|check-queued-push-guard.sh'
