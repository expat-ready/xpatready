# P-869 (2) (founder, 30 Nov; LR-155): rules-prose-check.py fails a PR that lowers the count of machine-enforced RULES.md
# rows (not prose, no part or owed, names CI, a hook or GitHub). Each row switches one part off, so check-rules-prose.sh
# must fail.
MUT="$MUT"'
LR155C drop|product/tools/rules-prose-check.py|s/^    if not bad and len(m1) >= len(m0):/    if not bad:/|check-rules-prose.sh
LR155C part|product/tools/rules-prose-check.py|s/ and not PART.search(cell) and / and /|check-rules-prose.sh
LR155C names|product/tools/rules-prose-check.py|s/ and bool(MACHINE.search(cell))/ and True/|check-rules-prose.sh
LR155C removed|product/tools/rules-prose-check.py|s/ if r in after else f"{r} (row removed)"/ if r in after else r/|check-rules-prose.sh'
