#!/usr/bin/env bash
# Test of the product brake (P-863, founder A461): product-brake.py is on when the median approve-to-merge of the last 6
# product merges is over 45 min (records, Mergify batches, lab titles and pipeline-only PRs are not product), posts the
# status product-brake (failure on, success off) on each open labelled PR, and fails closed when the data cannot be read.
# Planted merges; no network, US$0.
#   bash product/tools/check-product-brake.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/brake.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T" "$SWITCH_DIR"' EXIT
PB="$TOOLS/product-brake.py"; A=ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio
m() {  # number, minutes approve-to-merge, [title], [files json], [labels json], [head]
  jq -n --argjson n "$1" --argjson w "$2" --arg t "${3:-runtime: R1.9 — x}" --argjson f "${4:-[\"$A/api/src/x.ts\"]}" --argjson l "${5:-[]}" --arg h "${6:-claude/x-$1}" \
    '(("2026-11-29T00:00:00Z" | fromdateiso8601) + $n * 600) as $a   # a higher number is a newer approve
     | {number:$n,title:$t,files:$f,labels:$l,head:$h,approved_at:($a | todateiso8601),merged_at:($a + $w * 60 | todateiso8601)}'; }
data() { jq -s '{merged: ., open: [{number: 900, sha: "aaa"}, {number: 901, sha: "bbb"}]}' > "$T/d.json"; }
pb() { rm -f "$T/posts"; out=$(BRAKE_DATA="$T/d.json" BRAKE_POSTS="$T/posts" python3 -I "$PB" "$@" 2>&1); r=$?; }
for i in 1 2 3 4 5 6; do m $i 60; done | data
pb --status; ok "a planted slow product median (60 min) puts the brake on: exit 1, an ACT line" "$([ $r = 1 ] && grep -q '^ACT   product brake: on: median 60 min approve-to-merge over the last 6 product merges' <<<"$out" && echo 1)" "exit $r: $out"
ok "... and every open labelled PR gets product-brake failure, which holds a pipeline PR (.mergify.yml)" "$([ "$(jq -r 'select(.context == "product-brake" and .state == "failure") | .sha' "$T/posts" 2>/dev/null | sort | paste -sd ' ' -)" = "aaa bbb" ] && echo 1)" "$(cat "$T/posts" 2>/dev/null)"
for i in 1 2 3 4 5 6; do m $i 30; done | data
pb --status; ok "a fast median (30 min): off, exit 0, success posted" "$([ $r = 0 ] && grep -q '^product brake: off: median 30 min' <<<"$out" && [ "$(jq -r .state "$T/posts" | sort -u)" = success ] && echo 1)" "exit $r: $out"
for i in 1 2 3 4 5 6; do m $i 45; done | data
pb; ok "exactly 45 min is not over the limit: off" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
{ for i in 1 2 3 4 5 6; do m $i 30; done; m 7 300 "lead: records" "[\"$A/x.ts\"]" '["records"]'; m 8 300 "merge queue" "[\"$A/x.ts\"]" '[]' mergify/merge-queue/x
  m 9 300 "tooling: lab LR-104 — x" "[\"$A/x.ts\"]"; m 17 300 "runtime: tool only" '["ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/x.sh"]'; } | data
pb; ok "records, a Mergify batch, a lab title and a pipeline-only PR are not product merges (newer and slow, still off)" "$([ $r = 0 ] && grep -q 'median 30 min' <<<"$out" && ! grep -q '#7\|#8\|#9\|#17' <<<"$out" && echo 1)" "exit $r: $out"
{ for i in 1 2 3 4 5 6; do m $((i + 10)) 30; done; for i in 1 2 3; do m $i 60; done; } | data   # merged before the six newer ones
pb; ok "only the last 6 product merges count (three older slow ones, merged earlier, are out)" "$([ $r = 0 ] && grep -q 'over the last 6 ' <<<"$out" && echo 1)" "exit $r: $out"
{ m 1 10; m 2 20; m 3 80; m 4 90; } | data
pb; ok "four merges: the median of an even count is the middle two's mean (50 min): on" "$([ $r = 1 ] && grep -q 'median 50 min .* last 4 ' <<<"$out" && echo 1)" "exit $r: $out"
: | data; pb --status; ok "no product merge: off, success posted" "$([ $r = 0 ] && grep -q 'no product merge to measure' <<<"$out" && [ "$(jq -r .state "$T/posts" | sort -u)" = success ] && echo 1)" "exit $r: $out"
jq -n '{merged:[{number:1,title:"runtime: x",files:["a.ts"],labels:[],head:"h",approved_at:"2026-11-29T01:00:00Z"}],open:[{number:900,sha:"aaa"}]}' > "$T/d.json"
pb --status; ok "a merge with no merged_at is unreadable: exit 2, failure posted (fails closed)" "$([ $r = 2 ] && grep -q '^ACT   product brake: unreadable' <<<"$out" && [ "$(jq -r .state "$T/posts")" = failure ] && echo 1)" "exit $r: $out"
for i in 1 2 3 4 5 6; do m $i 30; done | data; : > "$T/empty.yml"
out=$(BRAKE_DATA="$T/d.json" BRAKE_MERGIFY="$T/empty.yml" python3 -I "$PB" 2>&1); r=$?
ok "no pipeline-path pattern in .mergify.yml: exit 2, never a silent off" "$([ $r = 2 ] && grep -q 'no product pipeline-path pattern' <<<"$out" && echo 1)" "exit $r: $out"
out=$(BRAKE_DATA="$T/missing.json" python3 -I "$PB" 2>&1); r=$?; ok "a missing data file: exit 2" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
out=$(python3 -I "$PB" --bad 2>&1); r=$?; ok "an unknown argument: usage, exit 2" "$([ $r = 2 ] && grep -q '^usage' <<<"$out" && echo 1)" "exit $r: $out"
BRAKE_MIN=70 pb; ok "BRAKE_MIN=70: a 30-min median is off" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
finish
