#!/usr/bin/env bash
[ "${GITHUB_ACTIONS:-}" = true ] && [ "${XR_BUILDER_RUNNER:-}" = 1 ] && exit 0  # LAB-AUT-6: Mac-only hook, off on the claude-builder.yml runner
# No lane starts without room (founder, 6 Nov ~03:00 IST; that night B99 failed to start twice, at 4.7 and 3.7 GB free;
# a new lane copy needs about 5.4 GB). Checks the Mac before a session starts there: free disk at least 7 GB, 1-minute
# load at most 16, fewer than 4 running test copies (studio/tools/test-copies.sh). Prints each reading; exit 1 with the
# reasons when any fails. Limits: PREFLIGHT_MIN_GB, PREFLIGHT_MAX_LOAD, COPY_CAP.
#   bash product/tools/lane-preflight.sh          a person or the Lead, before start_session
#   bash product/tools/lane-preflight.sh --hook   PreToolUse hook on start_session (.claude/settings.json): a session
#                                                 started on this machine is refused with the reason; a cloud one passes;
#                                                 any brief failing brief-check.sh --brief is refused (G-4 (3), (7))
#                                                 (it also needs "Item: R1.x" in an open wave, waves.py allow, B204)
#                                                 and a builder brief naming an R1 item or row that is not on
#                                                 product/focus-list.md is refused (ENF-733; focus-check.py), and a
#                                                 "Touches:" file an open PR already changes is refused (E10; touch-overlap.py),
#                                                 and after an account switch the start waits for the baseline (switch.sh gate),
#                                                 and a lab start over 2 running lab lanes is refused (P-863; lab-cap.py)
#                                                 and a 6th build start is refused (P-1093; build-lane-cap.py)
# Test: check-lane-preflight.sh; the focus list: check-focus-list.sh; the touch list: check-touch-overlap.sh.
DIR="$(cd "$(dirname "$0")" && pwd)"; min=${PREFLIGHT_MIN_GB:-7}; maxload=${PREFLIGHT_MAX_LOAD:-16}; cap=${COPY_CAP:-4}
if [ "${1:-}" = --hook ]; then
  in=$(cat); target=$(echo "$in" | jq -r '.tool_input.target // .tool_input.location // empty' 2>/dev/null)
  # P-1093 (founder "Yes, finish-first", 18 Dec; P-1090 by tool): at most 5 build lanes. A build brief (/next screens|forms|
  # runtime, Kind: build) is refused while 5 build lanes run, counted from the desk's sessions-live.json (fresh within
  # 20 min, else refused "refresh first"); P-214, review, qa and evidence briefs are exempt (build-lane-cap.py: exit 0
  # allowed, 3 refused). First, so its refusal does not depend on the brief's other lines. Lead 15's read: the exemptions
  # are decided before the file is read; when the lanes cannot be counted or the script crashes, only a build start is
  # refused, one plain reason; a Lead, P-214, qa, review or evidence start goes on with a WARNING (stderr and the hook's
  # systemMessage). Test: check-build-lane-cap.sh.
  brief=$(echo "$in" | jq -r '.tool_input.prompt // .tool_input.message // .tool_input.brief // empty')
  bc=$(printf '%s\n' "$brief" | python3 -I "$DIR/build-lane-cap.py" hook 2>&1); bcx=$?; warn=""
  bdeny() { jq -n --arg r "$1" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'; exit 0; }
  case $bcx in
    0) warn=$bc ;;
    3) bdeny "${bc:-Rule P-1093: build start refused.}" ;;
    *) # it crashed before it could judge (a syntax error, a bad BUILD_CAP, no python3). Lead 15's read: refuse only a
      # build start; a Lead, P-214, qa, review or evidence start and any non-build start go on with a WARNING.
      # build-lane-cap.py's rules, word edges [A-Za-z0-9_], a Kind:/Tag: value matched whole (review round 2, I1, I2).
      first=$(printf '%s\n' "$brief" | awk 'NF {print; exit}')
      nb='[^A-Za-z0-9_]'; ex='(review|qa|evidence|main-red|P-214)'
      if ! printf '%s\n' "$brief" | grep -qiE "/next[[:space:]]+(screens|forms|runtime)($nb|\$)|^[[:space:]*>-]*Kind[*]*:[*]*[[:space:]*]*build($nb|\$)" \
        || printf '%s\n' "$first" | grep -qE "(^|$nb)P-214($nb|\$)" \
        || printf '%s\n' "$first" | grep -qiE "^[[:space:]*>#\`-]*(/qa|/next[[:space:]]+evidence)($nb|\$)" \
        || printf '%s\n' "$brief" | grep -qiE "^[[:space:]*>-]*Kind[*]*:[*]*[[:space:]\`*]*$ex[[:space:]\`*]*\$" \
        || printf '%s\n' "$brief" | grep -qiE "^[[:space:]*>-]*Tags?[*]*:[*]*(.*[,;])?[[:space:]\`*]*$ex[[:space:]\`*]*([,;].*)?\$" \
        || { ! printf '%s\n' "$first" | grep -qiE "/next[[:space:]]+(screens|forms|runtime)($nb|\$)" \
             && { printf '%s\n' "$first" | grep -qiE "^[[:space:]*>#\`-]*(/lead|/desk|Resume as Lead)($nb|\$)" \
                  || printf '%s\n' "$brief" | grep -qiE "^[[:space:]*>-]*Kind[*]*:[*]*[[:space:]\`*]*lead[[:space:]\`*]*\$"; }; }; then
        warn="WARNING (P-1093): build-lane cap NOT checked: build-lane-cap.py could not run (exit $bcx: $(printf '%s' "$bc" | tail -1 | cut -c1-120)). Allowed: not a build start, or a Lead, P-214, qa, review or evidence start (fail open)."
      else
        bdeny "Rule P-1093: build start refused: build-lane-cap.py could not run (exit $bcx: $(printf '%s' "$bc" | tail -1 | cut -c1-160)), so nothing was checked."
      fi ;;
  esac
  [ -n "$warn" ] && echo "$warn" >&2
  # G-4 (3), (7) (P-608, P-526): every lane brief, here or in the cloud, names model and effort, "Done when", "Duplicate check:".
  miss=$(echo "$in" | jq -r '.tool_input.prompt // .tool_input.message // .tool_input.brief // empty' | bash "$DIR/brief-check.sh" --brief) \
    || { jq -n --arg r "Rule P-611: lane brief refused (P-608, G-4; Item and waves: B204, P-745): $miss Fix: complete the brief with what is missing above and start again." '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'; exit 0; }
  # P-863 (founder A461, 29 Nov): the lab runs on at most 2 lanes beside product; a lab start (Item: none (tooling) or an
  # LR row) over the cap is refused; E6 (Lead 19, P-866): any start but a Lead's while 12 lane PRs are open is refused;
  # an unreadable PR list refuses too (lab-cap.py, fails closed). Test: check-lab-cap.sh.
  cap=$(echo "$in" | jq -r '.tool_input.prompt // .tool_input.message // .tool_input.brief // empty' | python3 -I "$DIR/lab-cap.py" 2>&1) \
    || { jq -n --arg r "Rule P-863: lane start refused (the 2-lane lab cap, or the 12-PR WIP cap, E6): ${cap:-lab-cap.py could not run, so nothing was checked.} Fix: let open PRs merge (or a lab lane end) first, then start again." '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'; exit 0; }
  # ENF-733 (P-733 (1), P-734 (2)): a builder brief names only R1 items and rows on product/focus-list.md (focus-check.py).
  off=$(echo "$in" | jq -r '.tool_input.prompt // .tool_input.message // .tool_input.brief // empty' | python3 -I "$DIR/focus-check.py") \
    || { jq -n --arg r "Rule P-734: lane brief refused (P-733, ENF-733): ${off:-focus-check.py could not run, so nothing was checked.} Fix: name only R1 items and rows on product/focus-list.md, or ask the tech lead to add the row." '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'; exit 0; }
  # E10 (P-576, P-526b, P-438b): a "Touches:" file already changed by an open PR is refused, here or in the cloud (touch-overlap.py).
  hot=$(echo "$in" | jq -r '.tool_input.prompt // .tool_input.message // .tool_input.brief // empty' | python3 -I "$DIR/touch-overlap.py" 2>&1) \
    || { jq -n --arg r "Rule P-576: lane brief refused (E10): ${hot:-touch-overlap.py could not run, so nothing was checked.} Fix: start after the overlapping PR merges, or pick a row that touches other files." '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'; exit 0; }
  # OS-86 / LR-143 (founder A417): after an account switch, no start until the minute-0 meter is recorded, then at most
  # 4 starts in 15 min and 12 in the first 2 h (switch.sh gate; local and cloud starts from the Lead's Mac; a fresh cloud
  # container has no switch state, so it never refuses there). Test: check-switch.sh.
  sg=$(bash "$DIR/switch.sh" gate 2>&1) \
    || { jq -n --arg r "$sg" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:("Rule OS-86: the account switch gate refuses this start. " + $r + " Fix: do the step the line above names (bash product/tools/switch.sh), then start again.")}}'; exit 0; }
  case "$(echo "$in" | jq -r '.tool_name // empty')" in *create_session) target=cloud;; esac
  # P-863: an allowed lab start is recorded, so the lane counts against the cap before its first PR (lab-cap.py record).
  record() { echo "$in" | jq -r '.tool_input.prompt // .tool_input.message // .tool_input.brief // empty' | python3 -I "$DIR/lab-cap.py" record >/dev/null 2>&1; }
  allow() { record; [ -n "$warn" ] && jq -n --arg m "$warn" '{systemMessage:$m}'; exit 0; }
  [ "$target" = cloud ] && allow
  out=$(bash "$0"); [ $? = 0 ] && allow
  jq -n --arg r "$out" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:("Rule P-348e: no lane starts without room (founder, 6 Nov). " + $r + " Fix: free disk or stop test copies first, or start the lane in the cloud.")}}'
  exit 0
fi
kb=$(df -Pk / 2>/dev/null | awk 'NR == 2 {print $4}'); gb=$(awk -v k="${kb:-0}" 'BEGIN {printf "%.1f", k / 1048576}')
load=$(sysctl -n vm.loadavg 2>/dev/null | tr -d '{}' | awk '{print $1}'); [ -n "$load" ] || load=$(awk '{print $1}' /proc/loadavg 2>/dev/null)
[ -n "$load" ] || load=$(uptime 2>/dev/null | sed -E 's/.*load averages?: *//' | awk '{gsub(",","",$1); print $1}')  # sandbox blocks sysctl (9 Nov)
copies=$(bash "$DIR/../../prototype/studio/tools/test-copies.sh" --count)
echo "preflight: disk ${gb} GB free (need ${min}) · load ${load:-?} (max ${maxload}) · test copies ${copies} (cap ${cap})"
bad=""
awk -v g="$gb" -v m="$min" 'BEGIN {exit !(g < m)}' && bad="$bad disk ${gb} GB free, under ${min} GB;"
[ -z "$load" ] && bad="$bad load unreadable;"
[ -n "$load" ] && awk -v l="$load" -v m="$maxload" 'BEGIN {exit !(l > m)}' && bad="$bad 1-minute load ${load}, over ${maxload};"
[ "$copies" -ge "$cap" ] && bad="$bad ${copies} test copies running, cap ${cap} (ports: $(bash "$DIR/../../prototype/studio/tools/test-copies.sh" | paste -sd ' ' -));"
[ -z "$bad" ] && { echo "preflight: room to start a lane"; exit 0; }
echo "REFUSED:${bad%;}."; exit 1
