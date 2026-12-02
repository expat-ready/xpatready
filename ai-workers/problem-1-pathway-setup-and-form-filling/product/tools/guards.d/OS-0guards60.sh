# Lead 20 (29 Nov, on #4305): the guards part limit is 60 min until F2 (#4301); check-guard-parts.sh holds it, so a part
# limit put back to 45 without F2's follow-up makes it fail.
MUT="$MUT"'
G60 limit|../../.github/workflows/guards.yml|s/timeout-minutes: 60   # Lead 20/timeout-minutes: 45   # Lead 20/|check-guard-parts.sh'
