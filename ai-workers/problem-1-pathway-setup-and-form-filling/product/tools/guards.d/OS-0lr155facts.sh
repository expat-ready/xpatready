# LR-155 rules-enforce-ci (audit row 17 (c); AGENTS rule 8, P-188, 29 Nov): a removed STATE or RULES row is moved word for
# word (records-keep-facts.py, run by pr-rules); each row switches one part off, so check-records-keep-facts.sh must fail.
TESTS="$TESTS check-records-keep-facts.sh"
MUT="$MUT"'
LR155F refuse|product/tools/records-keep-facts.py|s/^    return 1$/    return 0/|check-records-keep-facts.sh
LR155F exact|product/tools/records-keep-facts.py|s/if not any(l.rstrip() == want for l in g.stdout.splitlines()):/if not g.stdout:/|check-records-keep-facts.sh
LR155F closed|product/tools/records-keep-facts.py|s/^        return 2$/        return 0/|check-records-keep-facts.sh
LR155F wired|../../.github/workflows/pr-rules.yml|s/python3 -I "$T\/records-keep-facts.py" --base HEAD^1 --head HEAD/true/|check-records-keep-facts.sh'
MUT="$MUT"'
LR155F deleted|product/tools/records-keep-facts.py|s/^                continue   # the whole file deleted/                pass   # the whole file deleted/|check-records-keep-facts.sh'
