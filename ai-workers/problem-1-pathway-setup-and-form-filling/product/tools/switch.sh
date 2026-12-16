#!/usr/bin/env bash
# OS-86 / LR-143 (founder A417, 27 Nov): the account-switch checklist, enforced. Rules and ledger: rules/account-switch.md.
#   switch.sh detect           SessionStart (session-start.sh): oauthAccount.accountUuid in ~/.claude.json against the last
#                              one seen (a sha256 prefix in SWITCH_DIR, outside the repository). Changed to an account
#                              not seen on this machine in the last 24 h: opens a switch and prints "ACCOUNT SWITCH
#                              DETECTED" and the checklist. Changed back to an account seen in the last 24 h (the small
#                              list SWITCH_DIR/seen, "hash epoch" a line, at most 8): no switch opens and an open one
#                              keeps its baseline (16 Dec: a flip back to a known account reset the gate at 12:04 IST).
#                              A switch still open with no baseline: a reminder. No file, no account id, first sight:
#                              silent. Exit 0 always.
#   switch.sh baseline <pct>   AS-4: the minute-0 meter (get_usage, typed by the Lead); fills "New meter at minute 0".
#   switch.sh gate             lane-preflight.sh --hook: exit 1 (refused, with why) while a switch is open with no
#                              baseline; else 0. No count refuses a start (founder, 16 Dec: the 4-in-15-min and
#                              12-in-2-h counts are removed, rules/caps.md); within 2 h of the baseline a passing start
#                              is still written down, only for the ledger's "Lanes started first 2 h" (a report: it
#                              counts what passed this gate, also a start a later check refuses). No switch open: 0,
#                              silent. The state is per machine: a fresh cloud container never opens a switch.
#   switch.sh close-prep <pct> AS-1, the old side (lead-watch at weekly >= 94%): writes the ledger row once (old meter) and
#                              checks STATE.md and RESUME-ON-NEW-ACCOUNT.md are committed and pushed. Exit 0 "close-prep:
#                              done", else 1 naming what is left (lead-watch prints it as an ACT). Under 94: "not yet", 0.
#   switch.sh close [<pct>]    AS-11: fills the burn (pct - baseline) and the lanes started, then closes the switch only
#                              when the newest ledger row has every column (the Lead writes "Work lost" and "Lesson").
#   switch.sh status           one line.
#   switch.sh --self-test      runs this tool against throwaway state (no machine state read or written); exit 1 on any FAIL.
# Env: SWITCH_DIR (default ~/.claude/xr-switch), CLAUDE_JSON (default ~/.claude.json), SWITCH_RULES (the rules file),
# NOW (epoch, tests). Test: bash switch.sh --self-test.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; PH="$(cd "$HERE/.." && pwd)"
D="${SWITCH_DIR:-$HOME/.claude/xr-switch}"; CJ="${CLAUDE_JSON:-$HOME/.claude.json}"; RF="${SWITCH_RULES:-$PH/rules/account-switch.md}"
now=${NOW:-$(date +%s)}; [ "${1:-}" = --self-test ] || mkdir -p "$D" 2>/dev/null
ist() { TZ=Asia/Kolkata date -d "@$1" '+%Y-%m-%d %H:%M' 2>/dev/null || TZ=Asia/Kolkata date -r "$1" '+%Y-%m-%d %H:%M'; }
pct_ok() { [[ "${1:-}" =~ ^[0-9]{1,3}$ ]] && [ "$((10#$1))" -le 100 ]; }
opened() { sed -n 's/^opened=//p' "$D/open" 2>/dev/null; }
base() { [ -s "$D/baseline" ] && cut -d' ' -f1,2 "$D/baseline"; }
checklist() { grep -E '^\| AS-[0-9]+ \|' "$RF" 2>/dev/null | awk -F'|' '{gsub(/^ +| +$/, "", $2); gsub(/^ +| +$/, "", $3); gsub(/^ +| +$/, "", $4); print "  " $2 " (" $3 "): " $4}'; }
# The ledger's newest row as fields 1..7 (python: markdown cells may hold "|" only escaped; ours never do).
row() { python3 -I - "$RF" "$@" <<'PY'
import sys
f, op = sys.argv[1], sys.argv[2:]
L = open(f, encoding="utf-8").read().split("\n")
i = max((k for k, l in enumerate(L) if l.startswith("| 20") and l.count("|") == 8), default=None)
if op[0] == "get":
    print("" if i is None else "\t".join(c.strip() for c in L[i].strip("|").split("|")))
elif op[0] == "add":
    j = max((k for k, l in enumerate(L) if l.startswith("|")), default=len(L) - 1)
    L.insert(j + 1, "| " + " | ".join(op[1:]) + " |"); open(f, "w", encoding="utf-8").write("\n".join(L))
elif op[0] == "set":   # set <column 1..7> <value>: only a cell that is "—" (never overwrite what is written)
    if i is None: sys.exit(1)
    c = [x.strip() for x in L[i].strip("|").split("|")]; n = int(op[1]) - 1
    if c[n] == "—": c[n] = op[2]
    L[i] = "| " + " | ".join(c) + " |"; open(f, "w", encoding="utf-8").write("\n".join(L))
PY
}
case "${1:-}" in
  detect)
    [ -s "$CJ" ] || exit 0
    u=$(jq -r '.oauthAccount.accountUuid // empty' "$CJ" 2>/dev/null); [ -n "$u" ] || exit 0
    h=$(printf '%s' "$u" | { sha256sum 2>/dev/null || shasum -a 256; } | cut -c1-16)
    last=$(cat "$D/account" 2>/dev/null)
    # The accounts seen here in the last 24 h ("hash epoch"; at most 8 lines). This account's line is renewed at every
    # session start; the account being left gets one if it has none (state written before this list existed).
    known=$(awk -v h="$h" -v t=$((now - 86400)) '$1 == h && $2 > t {f = 1} END {print f + 0}' "$D/seen" 2>/dev/null)
    { awk -v h="$h" -v t=$((now - 86400)) '$1 != h && $2 > t' "$D/seen" 2>/dev/null
      [ -n "$last" ] && [ "$last" != "$h" ] && ! grep -q "^$last " "$D/seen" 2>/dev/null && echo "$last $now"
      echo "$h $now"; } | tail -8 > "$D/seen.$$" && mv "$D/seen.$$" "$D/seen"   # own temp file: two sessions may start in one second
    if [ -z "$last" ]; then echo "$h" > "$D/account"; exit 0; fi
    if [ "$last" != "$h" ] && [ "${known:-0}" = 1 ]; then echo "$h" > "$D/account"   # a flip back to a known account: no new switch, nothing reset
    elif [ "$last" != "$h" ]; then
      echo "$h" > "$D/account"; printf 'opened=%s\n' "$now" > "$D/open"; rm -f "$D/baseline" "$D/starts" "$D/prepped"   # the next close-prep writes the next row
      echo "ACCOUNT SWITCH DETECTED ($(ist "$now") IST): this session runs on a different Claude account than the last one seen on this machine (OS-86, founder A417)."
      echo "Lane starts are refused until the minute-0 meter is recorded: get_usage, then bash product/tools/switch.sh baseline <weekly %> (AS-4)."
      echo "The checklist (product/rules/account-switch.md):"; checklist; exit 0
    fi
    if [ -s "$D/open" ] && [ ! -s "$D/baseline" ]; then
      echo "ACCOUNT SWITCH OPEN since $(ist "$(opened)") IST with no baseline: get_usage, then bash product/tools/switch.sh baseline <weekly %> (AS-4); lane starts are refused until then."; fi
    exit 0;;
  baseline)
    pct_ok "${2:-}" || { echo "usage: switch.sh baseline <weekly % 0-100>" >&2; exit 2; }
    [ -s "$D/open" ] || { echo "switch: no account switch is open; nothing recorded"; exit 1; }
    echo "$((10#$2)) $now" > "$D/baseline"; : > "$D/starts"
    [ -n "$(row get)" ] && [ "$(row get | cut -f3)" = "—" ] || row add "$(ist "$(opened)")" "not recorded" — — — — —
    row set 3 "$((10#$2))% ($(TZ=Asia/Kolkata date -d "@$now" +%H:%M 2>/dev/null || TZ=Asia/Kolkata date -r "$now" +%H:%M))"
    w=""; [ "$((10#$2))" -gt 5 ] && w=" Above 5%: stop and ask the founder whether this account was used this week (AS-4)."
    echo "switch: baseline ${2}% recorded at $(ist "$now") IST; lane starts allowed.$w"; exit 0;;
  gate)
    [ -s "$D/open" ] || exit 0
    if [ ! -s "$D/baseline" ]; then
      echo "Lane start refused (OS-86, founder A417): an account switch is open since $(ist "$(opened)") IST and the minute-0 meter is not recorded. Run get_usage, then bash product/tools/switch.sh baseline <weekly %> (AS-4)."; exit 1; fi
    bt=$(cut -d' ' -f2 "$D/baseline"); [ $((now - bt)) -ge 7200 ] && exit 0
    echo "$now" >> "$D/starts"; exit 0;;   # for the ledger only: no count refuses a start (founder, 16 Dec; rules/caps.md)
  close-prep)
    pct_ok "${2:-}" || { echo "usage: switch.sh close-prep <weekly % 0-100>" >&2; exit 2; }
    [ "$((10#$2))" -ge 94 ] || { echo "close-prep: not yet (${2}% weekly; AS-1 starts at 94%)"; exit 0; }
    left=""
    if [ ! -s "$D/prepped" ] || [ $((now - $(cat "$D/prepped"))) -gt 518400 ]; then   # one row per week's switch
      row add "$(ist "$now") (prep)" "$((10#$2))% ($(ist "$now" | cut -c12-))" — — — — —; echo "$now" > "$D/prepped"
      echo "close-prep: ledger row written in $(basename "$RF") (old meter ${2}%); commit it with the records"; fi
    R=$(git -C "$PH" rev-parse --show-toplevel 2>/dev/null)
    for f in STATE.md RESUME-ON-NEW-ACCOUNT.md; do
      [ -n "$(git -C "$R" status --porcelain -- "$PH/$f" 2>/dev/null)" ] && left="$left $f has uncommitted changes;"; done
    if ahead=$(git -C "$R" rev-list --count @{u}..HEAD 2>/dev/null); then [ "$ahead" = 0 ] || left="$left this branch has ${ahead} commit(s) not pushed;"
    else left="$left this branch has no upstream (push it with -u);"; fi
    if [ -n "$left" ]; then echo "close-prep: not done:$left then tell every lane to push and leave a hand-over comment (AS-1)"; exit 1; fi
    echo "close-prep: done (${2}% weekly): STATE and RESUME pushed, ledger row written; lanes: finish the step, push, hand-over comment (AS-1); then AS-2 at \"switching now\""; exit 0;;
  close)
    [ -s "$D/open" ] || { echo "switch: no account switch is open"; exit 0; }
    [ -s "$D/baseline" ] || { echo "switch: not closed: no baseline (AS-4)"; exit 1; }
    read -r bp bt < "$D/baseline"
    if pct_ok "${2:-}"; then row set 4 "$((10#$2 - bp)) points (${bp}% → ${2}%)"; fi
    [ $((now - bt)) -ge 7200 ] && row set 5 "$(wc -l < "$D/starts" | tr -d ' ')"
    r=$(row get); miss=""
    i=0; for name in "Switch" "Old meter at close-prep" "New meter at minute 0" "Burn first 2 h" "Lanes started first 2 h" "Work lost" "Lesson"; do
      i=$((i + 1)); v=$(printf '%s' "$r" | cut -f$i); [ -n "$v" ] && [ "$v" != "—" ] || miss="$miss \"$name\";"; done
    [ -z "$miss" ] || { echo "switch: not closed: the ledger row in $(basename "$RF") has no$miss (AS-11; the Lead writes Work lost and Lesson; burn needs: switch.sh close <weekly % now>, lanes: 2 h after the baseline)"; exit 1; }
    rm -f "$D/open" "$D/baseline" "$D/starts"; echo "switch: switch closed; commit the ledger row with the records"; exit 0;;
  status)
    if [ -s "$D/open" ]; then echo "switch: open since $(ist "$(opened)") IST; baseline $(base || echo none); starts $(wc -l < "$D/starts" 2>/dev/null | tr -d ' ' || echo 0)"
    else echo "switch: none open"; fi; exit 0;;
  --self-test)
    T=$(mktemp -d "${TMPDIR:-/tmp}/switch-selftest.XXXXXXXX") || exit 1; trap 'rm -rf "$T"' EXIT
    pass=0; fail=0; t0=1800000000
    ok() { if [ "$2" = 1 ]; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1 — ${3:-}"; fi; }
    acct() { printf '{"oauthAccount":{"accountUuid":"%s"}}\n' "$1" > "$T/claude.json"; }
    fresh() { rm -rf "$T/state"; mkdir -p "$T/state"
      printf '%s\n' '| Step | Who | What | Done when |' '|---|---|---|---|' '| AS-4 | New Lead | get_usage, then baseline | recorded |' '' \
        '| Switch (IST) | Old meter at close-prep | New meter at minute 0 | Burn first 2 h | Lanes started first 2 h | Work lost | Lesson |' \
        '|---|---|---|---|---|---|---|' > "$T/rules.md"; }
    sw() { n=$1; shift; SWITCH_DIR="$T/state" CLAUDE_JSON="$T/claude.json" SWITCH_RULES="$T/rules.md" NOW=$((t0 + n)) bash "$0" "$@" 2>&1; }
    has() { case "$1" in *"$2"*) echo 1;; *) echo 0;; esac; }
    # 1. first sight is silent; the same account again is silent; a new account opens a switch and the gate refuses
    fresh; acct A; o=$(sw 0 detect); ok "first sight: silent" "$([ -z "$o" ] && echo 1 || echo 0)" "$o"
    o=$(sw 60 detect); ok "same account: silent" "$([ -z "$o" ] && echo 1 || echo 0)" "$o"
    acct B; o=$(sw 120 detect); ok "new account: a switch opens with the checklist" "$([ "$(has "$o" "ACCOUNT SWITCH DETECTED")" = 1 ] && [ "$(has "$o" "AS-4")" = 1 ] && echo 1 || echo 0)" "$o"
    o=$(sw 130 gate); r=$?; ok "open switch, no baseline: the gate refuses" "$([ $r = 1 ] && [ "$(has "$o" "minute-0 meter is not recorded")" = 1 ] && echo 1 || echo 0)" "exit $r: $o"
    o=$(sw 135 detect); ok "open switch, no baseline: the reminder" "$(has "$o" "ACCOUNT SWITCH OPEN")" "$o"
    # 2. the minute-0 meter: above 5% asks the founder; at 5% it does not; no start cap is named
    o=$(sw 140 baseline 6); r=$?; ok "baseline 6%: recorded, above 5% asks the founder" "$([ $r = 0 ] && [ "$(has "$o" "Above 5%: stop and ask the founder")" = 1 ] && echo 1 || echo 0)" "exit $r: $o"
    ok "baseline: names no start count" "$([ "$(has "$o" "at most")" = 0 ] && echo 1 || echo 0)" "$o"
    ok "baseline: the ledger row holds the minute-0 meter" "$(grep -c '^| 20.*| 6% (' "$T/rules.md")" "$(tail -1 "$T/rules.md")"
    # 3. A -> B -> A (16 Dec, 12:04 IST): a flip back to an account seen in the last 24 h opens nothing and resets nothing
    acct A; o=$(sw 200 detect); ok "A→B→A: the flip back to A is silent" "$([ -z "$o" ] && echo 1 || echo 0)" "$o"
    ok "A→B→A: the baseline is kept" "$([ "$(cut -d' ' -f1 "$T/state/baseline" 2>/dev/null)" = 6 ] && echo 1 || echo 0)" "baseline file gone or changed"
    o=$(sw 210 gate); r=$?; ok "A→B→A: the gate still passes" "$([ $r = 0 ] && echo 1 || echo 0)" "exit $r: $o"
    acct B; o=$(sw 220 detect); ok "A→B→A→B: the flip to B again is silent, baseline kept" "$([ -z "$o" ] && [ -s "$T/state/baseline" ] && echo 1 || echo 0)" "$o"
    acct C; o=$(sw 230 detect); ok "an account never seen (C) still opens a switch" "$(has "$o" "ACCOUNT SWITCH DETECTED")" "$o"
    # 4. the 24 h window: an account last seen over 24 h ago opens a switch again
    fresh; acct A; sw 0 detect >/dev/null; acct B; sw 100 detect >/dev/null; sw 110 baseline 1 >/dev/null
    acct A; o=$(sw $((100 + 86400 + 60)) detect); ok "A unseen for over 24 h: a switch opens" "$(has "$o" "ACCOUNT SWITCH DETECTED")" "$o"
    ok "the seen list stays small" "$([ "$(wc -l < "$T/state/seen" | tr -d ' ')" -le 8 ] && echo 1 || echo 0)" "$(wc -l < "$T/state/seen") lines"
    # 5. state written before the seen list existed (only "account"): the account being left is taken as seen
    fresh; echo "$(printf '%s' A | { sha256sum 2>/dev/null || shasum -a 256; } | cut -c1-16)" > "$T/state/account"
    acct B; o=$(sw 0 detect); ok "old state, A→B: a switch opens" "$(has "$o" "ACCOUNT SWITCH DETECTED")" "$o"
    sw 10 baseline 2 >/dev/null; acct A; o=$(sw 20 detect); ok "old state, then back to A: silent, baseline kept" "$([ -z "$o" ] && [ -s "$T/state/baseline" ] && echo 1 || echo 0)" "$o"
    # 6. no start count: 20 starts in one minute all pass (was: refused at the 5th in 15 min and at the 13th in 2 h)
    fresh; acct A; sw 0 detect >/dev/null; acct B; sw 10 detect >/dev/null; sw 20 baseline 3 >/dev/null
    bad=0; for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do sw $((30 + i)) gate >/dev/null || bad=$((bad + 1)); done
    ok "20 starts in a minute after the baseline: none refused" "$([ $bad = 0 ] && echo 1 || echo 0)" "$bad refused"
    o=$(sw 60 status); ok "status reports the starts (report only)" "$(has "$o" "starts 20")" "$o"
    # 7. no switch open: the gate is silent; close-prep under 94% is "not yet"; close fills the ledger and needs the Lead's cells
    o=$(sw $((20 + 7300)) close 9); r=$?; ok "close: refused until Work lost and Lesson are written" "$([ $r = 1 ] && [ "$(has "$o" '"Work lost"')" = 1 ] && [ "$(has "$o" "Lanes started")" = 0 ] && echo 1 || echo 0)" "exit $r: $o"
    ok "close: burn and lanes started are in the row" "$(grep -c '6 points (3% → 9%) | 20 |' "$T/rules.md")" "$(tail -1 "$T/rules.md")"
    fresh; o=$(sw 0 gate); r=$?; ok "no switch open: the gate passes, silent" "$([ $r = 0 ] && [ -z "$o" ] && echo 1 || echo 0)" "exit $r: $o"
    o=$(sw 0 close-prep 93); r=$?; ok "close-prep at 93%: not yet" "$([ $r = 0 ] && [ "$(has "$o" "not yet")" = 1 ] && echo 1 || echo 0)" "exit $r: $o"
    o=$(sw 0 close-prep 94); ok "close-prep at 94%: the ledger row is written" "$(has "$o" "ledger row written")" "$o"
    echo "$pass passed, $fail failed"; [ "$fail" -eq 0 ]; exit $?;;
  *) echo "usage: switch.sh detect|baseline <pct>|gate|close-prep <pct>|close [<pct>]|status|--self-test" >&2; exit 2;;
esac
