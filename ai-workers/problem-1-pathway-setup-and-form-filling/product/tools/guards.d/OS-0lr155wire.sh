# LR-155 slice (memory-enforcement audit 27 Nov, top 15 no. 2: built but not running): settings.json runs ist-time-guard.py
# (P-302), wip-guard.py (P-622) and queued-push-guard.sh (B193, P-619). Each row unwires one entry (the file name it runs
# no longer exists, so the hook exits 0), so check-hooks-wired.sh must fail.
TESTS="$TESTS check-hooks-wired.sh"
MUT="$MUT"'
LR155W ist|../../.claude/settings.json|s/ist-time-guard\.py;/ist-time-guard-off.py;/|check-hooks-wired.sh
LR155W wip|../../.claude/settings.json|s/wip-guard\.py;/wip-guard-off.py;/|check-hooks-wired.sh
LR155W push bash|../../.claude/settings.json|0,/queued-push-guard\.sh;/s//queued-push-guard-off.sh;/|check-hooks-wired.sh
LR155W push mcp|../../.claude/settings.json|/"\^mcp__github__(push_files/,/queued-push-guard/s/queued-push-guard\.sh;/queued-push-guard-off.sh;/|check-hooks-wired.sh
LR155W edit matcher|../../.claude/settings.json|s/"\^(Edit.Write.MultiEdit)\$"/"^(Edit)$"/|check-hooks-wired.sh
LR155W mcp matcher|../../.claude/settings.json|s/push_files.create_or_update_file/push_files/|check-hooks-wired.sh'
