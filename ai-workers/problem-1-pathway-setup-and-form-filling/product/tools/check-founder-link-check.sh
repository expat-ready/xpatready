#!/usr/bin/env bash
# LR-155 slice (audit 27 Nov, top 15 no. 12 (b); P-478): founder-link-check.py names each bare #NNNN with no full link
# in a message, and stop-check.sh part (8) blocks the Lead's turn on it once; lanes are never checked. Throwaway copy
# with a fake lane.sh, US$0, no network.   bash product/tools/check-founder-link-check.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
C="$TOOLS/founder-link-check.py"; U=https://github.com/expat-ready/xpatready
t() { out=$(printf '%s' "$1" | python3 -I "$C" 2>&1); r=$?; }
t "Merged #4277 and #4279 today."; ok "break it: bare numbers are named, each once, exit 1" "$([ $r = 1 ] && [ "$out" = $'4277\n4279' ] && echo 1)" "exit $r: $out"
t "Merged #4277 ($U/pull/4277) and $U/issues/4280 (#4280)."; ok "a number with its full pull or issues link passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
t "Merged $U/pull/4277; also #4277 and #4277."; ok "a number linked once anywhere in the message passes everywhere" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
t "Ran \`gh pr view 4100 #4100\` and:
\`\`\`
#4101 in a log
\`\`\`"; ok "inline code and fenced blocks are skipped" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
t "Colour #123abc, item #12, anchor page#4277, entity &#8212;"; ok "hex colours, short numbers, anchors and entities are no references" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
t "See github.com/expat-ready/xpatready/pull/4277 for #4277"; ok "a link without https:// is not a full link" "$([ $r = 1 ] && [ "$out" = 4277 ] && echo 1)" "exit $r: $out"
# stop-check part (8): the Lead's copy only.
T=$(mktemp -d "${TMPDIR:-/tmp}/flc.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "${T:?}"' EXIT
D="$T/c/$PRODREL/tools"; mkdir -p "$D"; git init -q "$T/c"; cp "$TOOLS/stop-check.sh" "$C" "$D/"
printf '#!/bin/bash\necho "$FAKE_LANE"\n' > "$D/lane.sh"; printf '#!/bin/bash\nexit 0\n' > "$D/check-docs.sh"
git -C "$T/c" -c user.email=t@t -c user.name=t -c commit.gpgsign=false add -A && git -C "$T/c" -c user.email=t@t -c user.name=t -c commit.gpgsign=false commit -qm base && git -C "$T/c" update-ref refs/remotes/origin/main HEAD
stop() { out=$(jq -n --arg d "$T/c" --arg m "$2" '{cwd:$d,last_assistant_message:$m}' | FAKE_LANE="$1" bash "$D/stop-check.sh" 2>/dev/null); blocked=$(jq -r '.decision // "none"' <<< "$out" 2>/dev/null); blocked=${blocked:-none}; }
stop lead "Done: #4277 merged, #4279 queued."
ok "break it: the Lead's message with bare numbers is refused, naming the rule, the numbers and the fix" \
  "$([ "$blocked" = block ] && jq -r .reason <<< "$out" | grep -q "^- Rule P-478: this message to the founder names #4277, #4279 without its full link.*Fix: write each as $U/pull/<n>" && echo 1)" "$out"
stop lead "Done: $U/pull/4277 merged."; ok "the Lead's message with full links passes" "$([ "$blocked" = none ] && echo 1)" "$out"
stop screens "Done: #4277 merged."; ok "a lane's message is not checked (it goes to the Lead, not the founder)" "$([ "$blocked" = none ] && echo 1)" "$out"
out=$(jq -n --arg d "$T/c" '{cwd:$d,last_assistant_message:"#4277",stop_hook_active:true}' | FAKE_LANE=lead bash "$D/stop-check.sh" 2>/dev/null)
ok "the second stop goes through (stop_hook_active)" "$([ -z "$out" ] && echo 1)" "$out"
finish
