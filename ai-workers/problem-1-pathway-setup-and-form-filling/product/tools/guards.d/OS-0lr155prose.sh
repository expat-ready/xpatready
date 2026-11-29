# LR-155 slice (memory-enforcement audit row 84, P-611a; lab lane rules-enforce, 29 Nov): a register row new in a PR
# (RULES.md or a rules/ side file) names its enforcer or "prose (<why>)" (rules-prose-check.py, run by pr-rules); each row
# switches one part off, so check-rules-prose-check.sh fails.
TESTS="$TESTS check-rules-prose-check.sh"
MUT="$MUT"'
LR155R refuse|product/tools/rules-prose-check.py|s/    return 1 if bad else 0/    return 0/|check-rules-prose-check.sh
LR155R new|product/tools/rules-prose-check.py|s/            if i in old or i.startswith/            if i.startswith/|check-rules-prose-check.sh
LR155R bare|product/tools/rules-prose-check.py|s/(\\s\*\\(\\s\*\\))?", c\[2\]/", c[2]/|check-rules-prose-check.sh
LR155R closed|product/tools/rules-prose-check.py|s/a PR that moves RULES.md needs the tech lead.s read.")/a PR that moves RULES.md needs the tech lead.s read."); return 0/|check-rules-prose-check.sh
LR155R sideold|product/tools/rules-prose-check.py|s/            old .= set(rows(git("show"/            old = old or set(rows(git("show"/|check-rules-prose-check.sh
LR155R sidenew|product/tools/rules-prose-check.py|s/    head_files = \[RULES\] + sorted/    head_files = [RULES] or sorted/|check-rules-prose-check.sh
LR155R index|product/tools/rules-prose-check.py|s/ or i.startswith("IDX-") or POINTER.search(c\[1\])//|check-rules-prose-check.sh
LR155R wired|../../.github/workflows/pr-rules.yml|s/run: python3 -I "$T\/rules-prose-check.py" --base HEAD^1/run: true/|check-rules-prose-check.sh'
