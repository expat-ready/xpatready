# LR-155 slice (follow-up of #4285, #4321, #4328): the hooks this lane wired run from .claude/settings.json, and their tests
# fail when an entry is unwired. Each row edits settings.json (check-guards.sh reads a .json target with jsonparse): the
# file name an entry runs no longer exists (the hook exits 0), or a matcher no longer covers a tool.
MUT="$MUT"'
LR155J ist|../../.claude/settings.json|s/ist-time-guard\.py;/ist-time-guard-off.py;/|check-hooks-wired.sh
LR155J ist matcher|../../.claude/settings.json|0,/"\^(Edit.Write.MultiEdit)\$"/s//"^(Edit)$"/|check-hooks-wired.sh
LR155J push bash|../../.claude/settings.json|0,/queued-push-guard\.sh;/s//queued-push-guard-off.sh;/|check-hooks-wired.sh
LR155J push mcp|../../.claude/settings.json|/"\^mcp__github__(push_files/,/queued-push-guard/s/queued-push-guard\.sh;/queued-push-guard-off.sh;/|check-hooks-wired.sh
LR155J mcp matcher|../../.claude/settings.json|s/push_files.create_or_update_file/push_files/|check-hooks-wired.sh
LR155J startcap|../../.claude/settings.json|s/start-cap-guard\.py;/start-cap-guard-off.py;/|check-start-cap-guard.sh'
