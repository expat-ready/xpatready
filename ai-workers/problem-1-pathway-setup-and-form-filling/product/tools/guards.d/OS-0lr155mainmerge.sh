# LR-155 rules-enforce-ci (audit row 32 (c); P-270, P-436 (1), 29 Nov): a merge of main git makes cleanly is named
# (main-merges.py via main-merges-ci.sh, run by pr-rules as a warning); each row switches one part off, so
# check-main-merges.sh must fail.
TESTS="$TESTS check-main-merges.sh"
MUT="$MUT"'
LR155M refuse|product/tools/main-merges.py|s/^    return 1$/    return 0/|check-main-merges.sh
LR155M clean|product/tools/main-merges.py|s/if r.returncode == 0 and tree:/if r.returncode == 9:/|check-main-merges.sh
LR155M treeless|product/tools/main-merges.py|s/elif r.returncode != 1 or not tree:/elif r.returncode > 1:/|check-main-merges.sh
LR155M reason|product/tools/main-merges.py|s/Main merged:\\\*\*\\s\*\\S/Main merged:/|check-main-merges.sh
LR155M closed|product/tools/main-merges.py|s/^        return 2$/        return 0/|check-main-merges.sh
LR155M ownmain|product/tools/main-merges.py|s/if git(repo, "merge-base", "--is-ancestor", p2, base).returncode != 0:/if False:/|check-main-merges.sh
LR155M wired|../../.github/workflows/pr-rules.yml|s/r=0; bash "$T\/main-merges-ci.sh" /r=0; true /|check-main-merges.sh'
