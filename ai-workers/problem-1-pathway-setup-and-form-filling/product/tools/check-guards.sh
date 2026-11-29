#!/usr/bin/env bash
# The eight guards of 6 Nov, B134's label sweep (7 Nov), B170a's engine test PDFs (L1, 11 Nov), D3's comment trigger (P-506, 12 Nov), rule triage (guard 14) and B194's queue gate (guard 15, 16 Nov), B206's runs waiting (guard 30, 20 Nov), ENF-758's queue blocked by checks (guard 37, 20 Nov, P-758), P-789 (2)'s app view rows and running jobs (guard 36, 22 Nov), ENF-763's founder-click guard (guard 31, 20 Nov, P-763), E14's index integrity (guard 33, 21 Nov, P-772), ENF-738's constraint section (guard 29, 20 Nov), CI-SPEED-3's queue depth (CS3, 21 Nov, A254), E2's report-only PR suites (guard 35, 21 Nov, P-772), B193 part 2's Lead hooks (18-23, 16 Nov), CK-1's conformance check (guard 24) and CK-2's heartbeat (guard 25, 17 Nov), ENF-733's focus list (guard 26) and workflow lock (guard 27, 19 Nov, P-734), B204's waves (guard 28, 20 Nov, P-745) with ENF-761's under-cap ACTs (761c) (founder, ~03:00 IST: "fix it so that it becomes a hard rule and it never messes up"), each
# with its test. --mutate also proves each test fails without its guard: in a throwaway copy of the tools, the guard is
# switched off by one edit and its test must go red. Run by .github/workflows/guards.yml. US$0, no network.
#   bash product/tools/check-guards.sh [--mutate [--part i/n] [--changed <file> | --changed-git] [--list | --plan]]
# --part i/n (Lead 5, 23 Nov: 363 rows no longer fit one 45-minute job): parts 1..n together run each test and each row
# exactly once (check-guard-parts.sh); guards.yml runs the parts as a matrix. Since Lead 16 (29 Nov, P-863) guards-select.py
# deals them by measured time (guards-times.tsv), and with --changed (a file of changed paths) or --changed-git (the PR's
# test merge, HEAD^1..HEAD) only the tests and mutation rows those files can affect run (guards-map.tsv: what each test
# opened under strace); an unmapped file or a change to this runner runs everything (fail closed). --list prints what the part would run
# (TEST <file>, ROW <index> <guard>), runs nothing; --plan prints the selection and how many parts it needs.
set -u
jsonparse() { python3 -I -c "import json,sys
try: json.load(open(sys.argv[1]))
except ValueError as e: sys.exit('invalid JSON: %s' % e)" "${@: -1}"; }   # "$sh -n FILE" for a .json mutation target (LR-155: .claude/settings.json rows, guards.d/OS-0lr155settings.sh)
mutate=0; part=1; parts=1; list=0; plan=0; changed=()
while [ $# -gt 0 ]; do
  case "$1" in
    --mutate) mutate=1; shift;;
    --list) list=1; shift;;
    --plan) plan=1; shift;;
    --changed) [ -n "${2:-}" ] || { echo "check-guards: --changed needs a file" >&2; exit 2; }; changed=(--changed "$2"); shift 2;;
    --changed-git) changed=(--changed-git); shift;;
    --part) case "${2:-}" in [1-9]*/[1-9]*) part=${2%/*}; parts=${2#*/};; *) echo "check-guards: --part needs i/n with 1 <= i <= n" >&2; exit 2;; esac
            case "$part$parts" in *[!0-9]*) echo "check-guards: --part needs i/n with 1 <= i <= n" >&2; exit 2;; esac
            [ "$part" -le "$parts" ] || { echo "check-guards: --part $2: i is over n" >&2; exit 2; }; shift 2;;
    *) echo "check-guards: unknown argument $1" >&2; exit 2;;
  esac
done
TOOLS="$(cd "$(dirname "$0")" && pwd)"; ROOTD="$(cd "$TOOLS/../../../.." && pwd)"; P=ai-workers/problem-1-pathway-setup-and-form-filling
TESTS="check-current-lead.sh check-items.sh check-handover.sh check-label-guard.sh check-lane-preflight.sh check-isolated-ttl.sh check-gh-fallback.sh check-state-page.sh check-lead-cron.sh check-lead-heartbeat.sh check-label-sweep.sh check-rules-lag.sh check-push-guard-fixtures.sh check-comment-run.sh check-outside-deps-watch.sh check-rule-triage.sh check-queue-gate.sh check-lead-watch-board.sh check-known-failures.sh check-queued-push-guard.sh check-lead-read-guard.sh check-gmail-start-check.sh check-lead-act-check.sh check-wip-guard.sh check-ist-time-guard.sh check-conformance-check.sh check-pipeline-heartbeat.sh check-mergify-scopes.sh check-focus-list.sh check-workflow-lock.sh check-waves.sh check-runs-waiting.sh check-founder-click-guard.sh check-proof-read-watch.sh check-idx-integrity.sh check-image-size.sh check-queue-depth.sh check-pr-suites-job.sh check-contributing.sh check-app-view.sh check-nightly-watch.sh check-resource-claim-guard.sh check-rule-register.sh check-decision-impact.sh check-lead-upkeep.sh check-flow-constraint.sh check-lead-gap.sh check-queue-blocked.sh check-owed-watch.sh check-lead-merge.sh check-lead-read-gate.sh check-guard-parts.sh test-spd-2.sh check-model-rule.sh check-comment-words.sh"
TESTS="$TESTS check-cleanup-checks.sh check-cleanup-pr.sh"   # E5 (P-674 to P-677): the clean-up safety net, #2597
TESTS="$TESTS check-rules-settled.sh"   # A348: rules before review
TESTS="$TESTS check-ready-gate.sh"   # ENF-782a readiness gate, #2738
TESTS="$TESTS check-lane-cleanup.sh"   # A348: lane clean-up list
TESTS="$TESTS check-branch-sweep.sh check-queue-red.sh"   # ENF-761 parts 5+3, #2473
TESTS="$TESTS check-checks-changed.sh"   # A351 C2: checks weakened or removed
TESTS="$TESTS check-stop-check.sh"   # P-756 tune 1 stop-check, #2444
TESTS="$TESTS check-capacity-watch.sh"   # A348: capacity
TESTS="$TESTS check-records-dir.sh"   # private split PS-1b: records-dir.sh, CURRENT-LEAD.md
TESTS="$TESTS check-own-migration-guard.sh"   # own-migration guard (#3254)
TESTS="$TESTS check-same-cause.sh"   # A351 B1: same cause twice
TESTS="$TESTS check-retry-watch.sh"   # A348: retry-only passes
TESTS="$TESTS check-merge-wake.sh"   # wake on merge
TESTS="$TESTS check-full-run-ask.sh"   # OS-06: full run on ask
TESTS="$TESTS check-startup-failures.sh"   # OS-52: runs that never started
TESTS="$TESTS check-founder-wait.sh"   # OS-18: the 🔴 founder line is an ACT each check
TESTS="$TESTS check-hang-report.sh"   # Lead 30, 24 Nov: what a hung suite waits on, no secret printed
TESTS="$TESTS check-lead-watch-speed.sh"   # Lead 26, 24 Nov: the check's reads start together, none lost
TESTS="$TESTS check-lead-watch-idle.sh"   # A334 fix 1: idle-lane alarm, night checklist, PR-only proof
TESTS="$TESTS check-qa-due.sh check-tools-on-main.sh check-comment-filter.sh"   # lab automation-measures: qa after merge, OS-11, OS-78 (a)
TESTS="$TESTS check-lead-age.sh"   # LR-156: the Lead copy on live main, records on a branch under 24 h
TESTS="$TESTS check-lane-read.sh check-lane-death.sh check-nudge-lane.sh"   # LR-154 app view enforced, LR-147 lane deaths, LR-146 nudge
TESTS="$TESTS check-switch.sh"   # OS-86 / LR-143: the account switch (founder A417)
TESTS="$TESTS check-proof-number.sh"   # A348: the proof number above merges
TESTS="$TESTS check-after-read-owed.sh check-migration-additive.sh"   # P-823: the Lead's after-reads owed; the migration allowlist
TESTS="$TESTS check-question-gate.sh"   # ENF-778a E-a: no Lead turn ends on an unanswered question
TESTS="$TESTS check-npm-audit-report.sh"   # P-776 npm audit
TESTS="$TESTS check-red-on-old.sh"   # A351 C1: red on the old code
# OS-85 (Lead 2, 26 Nov, "no hot spot"): the mutation rows (and any extra tests) live in one file per item,
# product/tools/guards.d/<name>.sh, sourced in name order (C locale): 000-base.sh holds every row up to OS-85, frozen; an
# item adds guards.d/OS-<n>.sh with MUT="$MUT"'<rows>' and, if it adds a test, TESTS="$TESTS <test>". No row is
# written in this file: check-guards-d.sh fails a PR that adds one here or a block to 000-base.sh.
MUT=""; ITEMS=$(mktemp "${TMPDIR:-/tmp}/guard-items.XXXXXXXX") || { echo "no temp file: nothing was checked"; exit 2; }
for gd in $(cd "$TOOLS/guards.d" 2>/dev/null && LC_ALL=C ls -- *.sh 2>/dev/null); do . "$TOOLS/guards.d/$gd"; done
# which guards.d file each row came from (a PR changing that file runs its rows): each file read alone, in the same order
SRCS=$(for gd in $(cd "$TOOLS/guards.d" 2>/dev/null && LC_ALL=C ls -- *.sh 2>/dev/null); do (MUT=""; . "$TOOLS/guards.d/$gd" > /dev/null 2>&1; printf '%s\n' "$MUT" | grep . | sed "s#.*#$gd#"); done)
[ "$(grep -c . <<< "$SRCS")" = "$(grep -c . <<< "$MUT")" ] || { echo "FAIL  the guards.d files read one by one do not add up to their rows together: nothing was checked"; rm -f "$ITEMS"; exit 2; }
[ -n "$MUT" ] || { echo "FAIL  no mutation rows read from $TOOLS/guards.d: nothing to mutate"; rm -f "$ITEMS"; exit 2; }
bad=0
ALLT=""; for t in $TESTS check-deps-line.sh check-pr-concurrency.sh; do ALLT="$ALLT $t"; done
if [ "$mutate" = 0 ]; then   # plain tests only: every one, no parts
  for t in $ALLT; do [ "$list" = 1 ] && { echo "TEST $t"; continue; }; bash "$TOOLS/$t" > "$ITEMS" 2>&1; r=$?; echo "$( [ $r = 0 ] && echo PASS || echo FAIL )  $t ($(tail -1 "$ITEMS"))"
    [ $r = 0 ] || { bad=1; grep '^FAIL' "$ITEMS" | sed 's/^/      /'; }; done
  rm -f "$ITEMS"; exit $bad
fi
{ printf 'TEST %s\n' $ALLT; k=-1; exec 3<<< "$SRCS"
  while IFS= read -r l; do [ -n "$l" ] || continue; k=$((k + 1)); IFS= read -r s <&3; echo "ROW $k $l|${s:-?}"; done <<< "$MUT"; exec 3<&-; } > "$ITEMS"
if [ "$plan" = 1 ]; then python3 -I "$TOOLS/guards-select.py" --items "$ITEMS" ${changed[@]+"${changed[@]}"} --plan; r=$?; rm -f "$ITEMS"; exit $r; fi
SEL=$(python3 -I "$TOOLS/guards-select.py" --items "$ITEMS" ${changed[@]+"${changed[@]}"} --part "$part/$parts") || { echo "FAIL  guards-select.py could not deal part $part/$parts: nothing was checked"; rm -f "$ITEMS"; exit 2; }
LOG="${TMPDIR:-/tmp}/guard-$$.log"
if [ "$list" = 1 ]; then sed -n '1s/.*about \([0-9.]*\) min.*/LOAD \1 min/p' <<< "$SEL"; else sed -n '1s/^# /--- /p' <<< "$SEL"; fi
# Each plain test runs under strace when it is there, and a test that opened a file its line in guards-map.tsv lacks
# fails ("stale": the selection could skip its rows), with the map lines to add; a test not in the map prints its lines.
TR="${TMPDIR:-/tmp}/guard-$$.trace"; tracer=(); command -v strace > /dev/null && tracer=(strace -f -qq -y -e trace=open,openat -e signal=none -o "$TR")
for t in $(sed -n 's/^TEST //p' <<< "$SEL"); do [ "$list" = 1 ] && { echo "TEST $t"; continue; }; (cd "$ROOTD" && ${tracer[@]+"${tracer[@]}"} bash "$TOOLS/$t") > "$LOG" 2>&1; r=$?; echo "$( [ $r = 0 ] && echo PASS || echo FAIL )  $t ($(tail -1 "$LOG"))"
  [ $r = 0 ] || { bad=1; grep '^FAIL' "$LOG" | sed 's/^/      /'; }
  [ ${#tracer[@]} = 0 ] && continue
  m=$(python3 -I "$TOOLS/guards-select.py" --check-trace "$t" "$TR"); r=$?
  if [ $r != 0 ]; then bad=1; echo "FAIL  $t opened files its guards-map.tsv lines lack (the selection could skip its rows): add these lines"; sed -n 's/^STALE /      /p' <<< "$m"
  elif grep -q '^NEW ' <<< "$m"; then echo "note  $t is not in guards-map.tsv yet (every row of it runs): add these lines"; sed -n 's/^NEW /      /p' <<< "$m"; fi
done
rm -f "$LOG" "$TR"
WANT=" $(sed -n 's/^ROW \([0-9]*\) .*/\1/p' <<< "$SEL" | tr '\n' ' ')"
[ "$list" = 1 ] || echo "--- each test without its guard (must FAIL)${parts:+ (part $part of $parts)}"
k=-1
while IFS='|' read -r g f edit t; do
  [ -n "$g$f" ] || continue
  k=$((k + 1)); case "$WANT" in *" $k "*) ;; *) continue;; esac
  [ "$list" = 1 ] && { echo "ROW $k $g"; continue; }
  M=$(mktemp -d "${TMPDIR:-/tmp}/guard.XXXXXXXX") && [ -d "$M" ] || { echo "no temp dir: nothing was checked"; exit 2; }; mkdir -p "$M/$P/product" "$M/$P/prototype/studio" "$M/.claude" "$M/.github/workflows" "$M/$P/product/qa"
  cp -R "$TOOLS" "$M/$P/product/"; cp -R "$ROOTD/$P/prototype/studio/tools" "$M/$P/prototype/studio/"
  cp "$ROOTD/$P/product/qa/CAPABILITIES.md" "$M/$P/product/qa/"; mkdir -p "$M/$P/product/design"; cp "$ROOTD/$P/product/design/waves.tsv" "$ROOTD/$P/product/design/waves.md" "$ROOTD/$P/product/design/night-checklist.json" "$ROOTD/$P/product/design/held-parts.txt" "$M/$P/product/design/"; cp "$ROOTD/$P/product/focus-list.md" "$M/$P/product/"; cp -R "$ROOTD/.claude/skills" "$ROOTD/.claude/settings.json" "$M/.claude/"; cp -R "$ROOTD/.claude/agents" "$M/.claude/"; cp "$ROOTD/CLAUDE.md" "$ROOTD/AGENTS.md" "$M/"; cp "$ROOTD/$P/product/WAY-OF-WORKING.md" "$M/$P/product/"   # M788: check-model-rule.sh reads these
  mkdir -p "$M/$P/product/screens"; cp -R "$ROOTD/$P/product/screens/B119" "$M/$P/product/screens/"   # OS-50: check-mergify-scopes runs B119's check-queue-rules.py
  cp "$ROOTD/.github/workflows/"*.yml "$M/.github/workflows/"; cp "$ROOTD/.mergify.yml" "$M/"; git -C "$M" init -q   # every workflow: check-label-guard parses two
  for x in $(cd "$ROOTD" && ls packages/xfa-engine/fixtures/synthetic/*.pdf packages/xfa-engine/src/__tests__/fixtures/*.pdf 2>/dev/null); do mkdir -p "$M/$(dirname "$x")"; cp "$ROOTD/$x" "$M/$x"; done   # guard 11 needs the real bytes
  before=$(cksum < "$M/$P/$f"); sed -i.bak "$edit" "$M/$P/$f"; rm -f "$M/$P/$f.bak"
  sh=bash; head -1 "$M/$P/$f" | grep -q zsh && sh=zsh; case "$f" in *.yml|*.txt) sh=true;; *.json) sh=jsonparse;; *.py) sh=pyparse;; *.js|*.mjs) sh=jsparse;; esac   # a .yml or .txt list is read by its test; a .py by ast (B192)
  if [ "$before" = "$(cksum < "$M/$P/$f")" ]; then echo "FAIL  guard $g: the edit '$edit' changed nothing in $f"; bad=1
  elif ! $sh -n "$M/$P/$f" 2>"$M/log"; then echo "FAIL  guard $g: the edit '$edit' breaks $f's syntax, so its test failing proves nothing ($(head -1 "$M/log"))"; bad=1
  elif bash "$M/$P/product/tools/$t" > "$M/log" 2>&1; then echo "FAIL  guard $g: $t still passes with the guard off"; bad=1
  else echo "PASS  guard $g off → $t fails ($(tail -1 "$M/log"); first: $(grep -m1 '^FAIL' "$M/log" | cut -c7-90))"; fi
  rm -rf "$M"
done <<< "$MUT"
rm -f "$ITEMS"
exit $bad
