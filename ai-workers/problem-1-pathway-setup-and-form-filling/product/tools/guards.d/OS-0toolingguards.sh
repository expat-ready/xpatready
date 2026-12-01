# Lead 19 (29 Nov, #4285): tooling-checks.sh lints a changed check-guards.sh but does not run it (guards.yml's 8 parts do;
# here it outran TOOLING_TEST_TIMEOUT=600). The row puts the run back, so check-tooling-checks.sh must fail.
TESTS="$TESTS check-tooling-checks.sh"
MUT="$MUT"'
TCG skip|product/tools/tooling-checks.sh|s/awk -v g="test $TOOLS\/check-guards.sh" .$0 != g \&\& !seen\[$0\]++./awk "!seen[\\$0]++"/|check-tooling-checks.sh'
