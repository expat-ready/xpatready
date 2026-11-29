# LR-155 rules-enforce-ci (audit rows 83-84 (c); P-611a, 29 Nov): a new or newly prose RULES row names its LR/OS row or a
# judgement reason (rules-prose-check.py, run by pr-rules); each row switches one part off, so check-rules-prose.sh must fail.
TESTS="$TESTS check-rules-prose.sh"
MUT="$MUT"'
LR155P refuse|product/tools/rules-prose-check.py|s/^    return 1$/    return 0/|check-rules-prose.sh
LR155P reason|product/tools/rules-prose-check.py|s/judgement:\\s\*\[^\\s)\]/judgement:/|check-rules-prose.sh
LR155P removed|product/tools/rules-prose-check.py|s/if old is not None and old.lower().startswith("prose"):/if old is not None:/|check-rules-prose.sh
LR155P closed|product/tools/rules-prose-check.py|s/^        return 2$/        return 0/|check-rules-prose.sh
LR155P wired|../../.github/workflows/pr-rules.yml|s/python3 -I "$T\/rules-prose-check.py" --base HEAD^1 --head HEAD/true/|check-rules-prose.sh'
MUT="$MUT"'
LR155P oneside|product/tools/rules-prose-check.py|s/if (before is None) != (after is None):/if False:/|check-rules-prose.sh
LR155P header|product/tools/rules-prose-check.py|s/if inreg and m:/if m:/|check-rules-prose.sh
LR155P pipes|product/tools/rules-prose-check.py|s/(?<!\\\\)//|check-rules-prose.sh'
