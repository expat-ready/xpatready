# LR-155 rules-enforce-ci (audit row 90 (c); P-251, Lead 19 on #4281, 29 Nov): a PR naming a held part's HOLD- ID is
# refused (held-check.py, run by pr-rules); each row switches one part off, so check-held-check.sh must fail.
TESTS="$TESTS check-held-check.sh"
MUT="$MUT"'
LR155H refuse|product/tools/held-check.py|s/^    return 1$/    return 0/|check-held-check.sh
LR155H case|product/tools/held-check.py|s/, text, re.I)}/, text)}/|check-held-check.sh
LR155H word|product/tools/held-check.py|s/r"\\bHOLD-\[0-9\]+\\b"/r"HOLD-[0-9]+"/|check-held-check.sh
LR155H dup|product/tools/held-check.py|s/if m.group(1) in held:/if False:/|check-held-check.sh
LR155H closed|product/tools/held-check.py|s/^        return 2$/        return 0/|check-held-check.sh
LR155H wired|../../.github/workflows/pr-rules.yml|s/python3 -I "$T\/held-check.py"$/true/|check-held-check.sh'
