#!/usr/bin/env bash
# npm test (DD-2a, P-947): the studio's suites through product/tools/run-suites.sh, under c8 (package.json "test"),
# which prints the line coverage % after the run. With no arguments it is the lane's run, --changed origin/main..HEAD
# (/next §4); any arguments go to run-suites.sh instead (npm test -- --only "check_engine.ts"; npm test -- --list), since
# --changed and --only do not combine. Exit code: run-suites.sh's. US$0.
[ $# -gt 0 ] || set -- --changed origin/main..HEAD
exec bash "$(dirname "$0")/../../../product/tools/run-suites.sh" "$@"
