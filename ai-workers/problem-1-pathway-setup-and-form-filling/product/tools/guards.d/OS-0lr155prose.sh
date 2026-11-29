# LR-155 slice (memory-enforcement audit row 84, P-611a; lab lane rules-enforce, 29 Nov): a RULES.md row new in a PR names
# its enforcer or "prose (<why>)" (rules-prose-check.py, run by pr-rules); each row switches one part off, so
# check-rules-prose-check.sh fails.
TESTS="$TESTS check-rules-prose-check.sh"
MUT="$MUT"'
LR155R refuse|product/tools/rules-prose-check.py|s/    return 1 if bad else 0/    return 0/|check-rules-prose-check.sh
LR155R new|product/tools/rules-prose-check.py|s/ if i not in old and len(c)/ if len(c)/|check-rules-prose-check.sh
LR155R bare|product/tools/rules-prose-check.py|s/re.fullmatch(r"prose\\.?", c\[2\], re.I)/re.fullmatch(r"prose", c[2])/|check-rules-prose-check.sh
LR155R closed|product/tools/rules-prose-check.py|s/fetch-depth 2 or more).")/fetch-depth 2 or more)."); return 0/|check-rules-prose-check.sh
LR155R wired|../../.github/workflows/pr-rules.yml|s/run: python3 -I "$T\/rules-prose-check.py" --base HEAD^1/run: true/|check-rules-prose-check.sh'
