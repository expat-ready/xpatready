#!/usr/bin/env bash
# LR-155 slice (audit 27 Nov, top 15 no. 2; P-611a): hook-wiring.py fails a tool whose header declares a hook that nothing
# runs, unless hook-unwired.tsv gives the reason with a rule ID; and fails a stale line there. Planted copies, US$0, no network.
#   bash product/tools/check-hook-wiring.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
C="$TOOLS/hook-wiring.py"; REPO="$(cd "$TOOLS/../../../.." && pwd)"
T=$(mktemp -d "${TMPDIR:-/tmp}/hw.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "${T:?}"' EXIT
out=$(python3 -I "$C" 2>&1); r=$?
ok "this repository holds: every declared hook is wired or listed with a reason" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
D="$T/r/$PRODREL/tools"; mkdir -p "$D" "$T/r/.claude"
printf '{"hooks":{"Stop":[{"hooks":[{"command":"bash x/stop-x.sh"}]}]}}\n' > "$T/r/.claude/settings.json"
printf '#!/bin/bash\n# Stop hook: the wired one; runs helper-x.sh\nbash helper-x.sh\n' > "$D/stop-x.sh"
printf '#!/bin/bash\n# Stop hook part, called by stop-x.sh\n' > "$D/helper-x.sh"
printf '#!/bin/bash\n# A plain script, no hook\n' > "$D/plain-x.sh"
printf '#!/bin/bash\n# PreToolUse hook test file: tests are skipped\n' > "$D/check-x.sh"
run() { out=$(ROOT="$T/r" python3 -I "$C" 2>&1); r=$?; }
run; ok "a planted copy whose hooks are wired directly or through a wired tool passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
printf '#!/usr/bin/env python3\n"""PreToolUse hook on Edit: the new guard."""\n' > "$D/new-guard.py"; run
ok "break it: a new PreToolUse hook nothing runs fails, naming the tool, the rule and the fix" \
  "$([ $r = 1 ] && grep -q '^Rule P-611a: new-guard.py declares a hook .*Fix: wire it in .claude/settings.json' <<<"$out" && echo 1)" "exit $r: $out"
printf '#!/bin/bash\n# Hook (PreToolUse, Bash): another form\n' > "$D/other-guard.sh"; run
ok "the 'Hook (PreToolUse' header form is read too" "$(grep -q 'other-guard.sh declares a hook' <<<"$out" && echo 1)" "$out"
rm "$D/other-guard.sh"
printf 'new-guard.py\tbuilt, waits for the founder (P-387)\n' > "$D/hook-unwired.tsv"; run
ok "a listed tool with a reason and rule ID passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
printf 'new-guard.py\twaits for someone\n' > "$D/hook-unwired.tsv"; run
ok "a listed reason with no rule ID fails" "$([ $r = 1 ] && grep -q 'line 1 gives new-guard.py a reason with no rule or row ID' <<<"$out" && echo 1)" "exit $r: $out"
printf 'new-guard.py\n' > "$D/hook-unwired.tsv"; run
ok "a line without its reason fails" "$([ $r = 1 ] && grep -q 'line 1 needs two tab-separated fields' <<<"$out" && echo 1)" "exit $r: $out"
printf 'new-guard.py\tP-387\nhelper-x.sh\tP-387\ngone-x.sh\tP-387\nplain-x.sh\tP-387\n' > "$D/hook-unwired.tsv"; run
ok "stale lines fail: a wired tool, a missing tool, a tool that declares no hook" \
  "$([ $r = 1 ] && grep -q 'lists helper-x.sh, but it is wired now' <<<"$out" && grep -q 'lists gone-x.sh, which is not in' <<<"$out" && grep -q 'lists plain-x.sh, whose header declares no hook' <<<"$out" && echo 1)" "exit $r: $out"
printf '' > "$D/hook-unwired.tsv"; sed -i 's#stop-x.sh"#stop-x.sh; python3 new-guard.py"#' "$T/r/.claude/settings.json"; run
ok "once wired in settings.json, it passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
printf '#!/bin/bash\n# no hook here\n' > "$D/stop-x.sh"; sed -i 's#; python3 new-guard.py##' "$T/r/.claude/settings.json"
printf '#!/bin/bash\n# a script nothing runs\nbash helper-x.sh\n' > "$D/caller-x.sh"; run   # #4351: the real tree no longer lists a tool that proves this
ok "a tool called only by an unwired tool is unwired (no wiring through a script nothing runs)" \
  "$([ $r = 1 ] && grep -q 'helper-x.sh declares a hook' <<<"$out" && echo 1)" "exit $r: $out"
rm "$D/caller-x.sh"
printf '#!/bin/bash\n# Stop hook: wired\n# helper-c.sh is only named in this comment\nbash check-y.sh\n' > "$D/stop-x.sh"
sed -i 's#"bash x/stop-x.sh"#"bash x/stop-x.sh"#' "$T/r/.claude/settings.json"
printf '#!/bin/bash\n# Stop hook part named only in a comment\n' > "$D/helper-c.sh"
printf '#!/bin/bash\n# a check run by the hook\nbash helper-y.sh\n' > "$D/check-y.sh"
printf '#!/bin/bash\n# Stop hook part run by check-y.sh\n' > "$D/helper-y.sh"
printf '#!/bin/bash\n# (stop-x.sh is wired)\n' > "$D/x-stop-x.sh.bak.sh"; rm -f "$D/hook-unwired.tsv"; run
ok "a name only in a wired tool's comment is no call: it stays unwired" "$([ $r = 1 ] && grep -q 'helper-c.sh declares a hook' <<<"$out" && echo 1)" "exit $r: $out"
ok "a check-* tool a wired tool runs is a caller: what it runs is wired" "$(grep -q 'helper-y.sh declares' <<<"$out" || echo 1)" "$out"
rm "$D/helper-c.sh"
printf '#!/bin/bash\n# Stop hook: named as part of a longer name only\n' > "$D/x.sh"; printf '#!/bin/bash\nbash prefix-x.sh\n' >> "$D/stop-x.sh"; run
ok "a name inside a longer name is no call (prefix-x.sh does not call x.sh)" "$(grep -q '^Rule P-611a: x.sh declares a hook' <<<"$out" && echo 1)" "$out"
rm "$D/x.sh"
{ printf '#!/bin/bash\n'; for i in 2 3 4 5 6 7 8 9 10; do printf '# line %s\n' $i; done; printf '# Stop hook on line 11\n'; } > "$D/late-x.sh"
{ printf '#!/bin/bash\n'; for i in 2 3 4 5 6 7 8 9; do printf '# line %s\n' $i; done; printf '# Stop hook on line 10\n'; } > "$D/edge-x.sh"; run
ok "the header is the first 10 lines: line 10 declares, line 11 does not" "$(grep -q 'edge-x.sh declares a hook' <<<"$out" && ! grep -q 'late-x.sh' <<<"$out" && echo 1)" "$out"
rm "$D/late-x.sh" "$D/edge-x.sh" "$D/x-stop-x.sh.bak.sh"
rm "$T/r/.claude/settings.json"; run
ok "no settings.json: fails closed, exit 2" "$([ $r = 2 ] && grep -q 'fails closed' <<<"$out" && echo 1)" "exit $r: $out"
ok "pr-rules runs hook-wiring.py on every PR, records too" \
  "$(f="$REPO/.github/workflows/pr-rules.yml"; grep -qF 'run: python3 -I "$T/hook-wiring.py"' "$f" && ! grep -B2 -F 'hook-wiring.py"' "$f" | grep -q "records != 'yes'" && echo 1)"
finish
