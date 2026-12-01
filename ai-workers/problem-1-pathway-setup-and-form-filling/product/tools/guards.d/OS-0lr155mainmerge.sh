# LR-155 rules-enforce-ci (audit row 32 (c); P-270, P-436 (1), 29 Nov): a merge of main git makes cleanly is named
# (main-merges.py via main-merges-ci.sh, run by pr-rules as a warning); each row switches one part off, so
# check-main-merges.sh must fail.
TESTS="$TESTS check-main-merges.sh"
MUT="$MUT"'
LR155M refuse|product/tools/main-merges.py|s/^    return 1$/    return 0/|check-main-merges.sh
LR155M clean|product/tools/main-merges.py|s/if r.returncode == 0 and tree:/if r.returncode == 9:/|check-main-merges.sh
LR155M treeless|product/tools/main-merges.py|s/elif r.returncode != 1 or not tree:/elif r.returncode > 1:/|check-main-merges.sh
LR155M reason|product/tools/main-merges.py|s/Main merged:\\\*\*\[^\\S\\n\]\*\\S/Main merged:/|check-main-merges.sh
LR155M closed|product/tools/main-merges.py|s/^        return 2$/        return 0/|check-main-merges.sh
LR155M ownmain|product/tools/main-merges.py|s/if git(repo, "merge-base", "--is-ancestor", p2, base).returncode != 0:/if False:/|check-main-merges.sh
LR155M wired|../../.github/workflows/pr-rules.yml|s/out=$(timeout 90 bash "$T\/main-merges-ci.sh")/out=$(true)/|check-main-merges.sh
LR155M lines|product/tools/main-merges.py|s/\*\*Main merged:\\\*\*\[^\\S\\n\]\*\\S/**Main merged:\\**\\s*\\S/|check-main-merges.sh
LR155M status|product/tools/main-merges-ci.sh|s/in ahead/in behind/|check-main-merges.sh
LR155M annot|../../.github/workflows/pr-rules.yml|s/::warning title=P-270 main merged with no conflict::$(grep -oE .commit \[0-9a-f\]{9}. <<<"$out" .*)merges/::warning title=P-270 main merged with no conflict::merges/|check-main-merges.sh
LR155M retry|product/tools/main-merges-ci.sh|s/^ghr() { gh api "$@" .*/ghr() { gh api "$@"; }/|check-main-merges.sh
LR155M cap|product/tools/main-merges-ci.sh|s/^\[ "$n" -lt 250 \] .*$/:/|check-main-merges.sh'
