#!/usr/bin/env bash
# tooling-checks.sh's own self-test, as a check-*.sh so check-guards.sh --mutate can prove its rows (guards.d/OS-0toolingguards.sh).
#   bash product/tools/check-tooling-checks.sh   Exit 0: all passed.
bash "$(dirname "$0")/tooling-checks.sh" --self-test
