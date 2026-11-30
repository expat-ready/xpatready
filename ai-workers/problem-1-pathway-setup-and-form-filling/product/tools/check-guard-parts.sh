#!/usr/bin/env bash
# The guards run in parts (Lead 5, 23 Nov: 363 mutation rows no longer fit one 45-minute job; run 137634775496 was
# cancelled at the limit). check-guards.sh --mutate --part i/n runs part i of n (dealt by measured time since 29 Nov); guards.yml runs the parts as a matrix and one closing job named "guards" is green only when
# every part succeeded. This proves the parts cover every test and every row exactly once, for any n, and the wiring.
#   bash product/tools/check-guard-parts.sh            US$0, no network; --list runs nothing
set -u
. "$(dirname "$0")/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/gparts.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
G="$TOOLS/check-guards.sh"; W="$TOOLS/../../../../.github/workflows/guards.yml"
# What the parts must cover, read independently of --list: the TESTS line plus its two extra tests, and the MUT rows as
# bash builds them.
# OS-85: the rows (and extra tests) are in guards.d/*.sh, read here in name order (C locale), as check-guards.sh reads them.
eval "$(grep -h '^TESTS=' "$G" "$TOOLS"/guards.d/*.sh)"; want_t=$(printf 'TEST %s\n' $TESTS check-deps-line.sh check-pr-concurrency.sh | sort)
MUT=""; for gd in $(cd "$TOOLS/guards.d" && LC_ALL=C ls -- *.sh); do eval "$(grep -v '^[a-z]*parse() ' "$TOOLS/guards.d/$gd")"; done
want_r=$(printf '%s\n' "$MUT" | grep -c .)
bash "$G" --mutate --part 1/1 --list 2>&1 | grep -v '^LOAD ' > "$T/all"; r=${PIPESTATUS[0]}
ok "--list --part 1/1: every test once and every mutation row once ($want_r rows), exit 0, nothing run" "$([ $r = 0 ] && [ "$(grep '^TEST ' "$T/all" | sort)" = "$want_t" ] && [ "$(grep -c '^ROW ' "$T/all")" = "$want_r" ] && [ "$(grep -c '^ROW ' "$T/all")" = "$(grep '^ROW ' "$T/all" | cut -d' ' -f2 | sort -u | wc -l | tr -d ' ')" ] && echo 1)" "exit $r; $(grep -c '^ROW ' "$T/all") rows listed, $want_r wanted; $(head -3 "$T/all")"
for n in 2 3 4 5 7; do
  : > "$T/u"; for i in $(seq 1 $n); do bash "$G" --mutate --part "$i/$n" --list 2>&1 | grep -v '^LOAD ' >> "$T/u"; done
  ok "parts 1..$n together cover every test and every row exactly once" "$([ "$(sort "$T/u")" = "$(sort "$T/all")" ] && echo 1)" "$(diff <(sort "$T/all") <(sort "$T/u") | head -4)"
done
# Lead 16 (29 Nov, P-863): the parts are dealt by measured time, so on a full run every part is under 15 min (13.5 of
# items plus about 1.5 of set-up), and the plan asks for no more parts than that needs. Lead 3 (30 Nov): 344.7 min of rows
# over the 36-part cap was 9.6 a part (limit 10.0, #4380); lab L2 (b) raised the cap to 48 (guards-select.py MAX_PARTS), so
# each part is back near 8 min and the limit is 9.0.
plan=$(bash "$G" --mutate --plan); np=$(sed -n 's/^PARTS //p' <<< "$plan"); worst=0
for i in $(seq 1 "${np:-1}"); do m=$(bash "$G" --mutate --part "$i/$np" --list | sed -n 's/^LOAD \([0-9.]*\) min$/\1/p'); worst=$(python3 -c "print(max($worst, ${m:-99}))"); done
ok "a full run: $np parts, the longest $worst min of measured items (each under 9.0 estimated, so under 14 even at the 1.5x run 46243769580 showed; each part job may run 60 min)" "$(python3 -c "print(1 if 1 < ${np:-0} <= 48 and $worst < 9.0 else '')")" "$plan"
for bad in 0/4 5/4 x 3 1/0; do bash "$G" --mutate --part "$bad" --list > /dev/null 2>&1; r=$?
  ok "--part $bad is refused (exit 2), never a silent empty part" "$([ $r = 2 ] && echo 1)" "exit $r"; done
# guards.yml: the matrix, the closing job, the limit
w=$(python3 - "$W" <<'PY'
import sys, re, yaml
d = yaml.safe_load(open(sys.argv[1])); j = d.get("jobs") or {}; out = []
p, g = j.get("part") or {}, j.get("guards") or {}
parts = ((p.get("strategy") or {}).get("matrix") or {}).get("part")
if parts != "${{ fromJSON(needs.plan.outputs.parts) }}": out.append("matrix part is not the plan's list: %r" % parts)
if p.get("needs") not in ("plan", ["plan"]): out.append("part: does not need plan")
pl = j.get("plan") or {}
prun = " ".join(str(s.get("run", "")) for s in pl.get("steps") or [])
if "check-guards.sh\" --mutate $sel --plan" not in prun: out.append("plan: does not run check-guards.sh --mutate $sel --plan")
if not all(x in prun for x in ("check-guards", "guards-select", "guards-times", "guards-map", "guards\\.yml")): out.append("plan: the shell runner check does not name every runner file")
if (p.get("strategy") or {}).get("fail-fast") is not False: out.append("part: fail-fast is not false (a red part would cancel the others)")
if p.get("timeout-minutes") != 60: out.append("part: timeout-minutes is not 60 (Lead 20, until F2)")
run = " ".join(str(s.get("run", "")) for s in p.get("steps") or [])
if "check-guards.sh --mutate ${{ needs.plan.outputs.changed }} --part ${{ matrix.part }}/${{ needs.plan.outputs.n }}" not in run: out.append("part: no check-guards.sh --mutate <changed> --part ${{ matrix.part }}/<n>")
if g.get("name", "guards") != "guards": out.append("the closing job is not named guards")
if sorted(g.get("needs") or []) != ["part", "plan"]: out.append("guards: does not need plan and part")
if "always()" not in str(g.get("if", "")): out.append("guards: no always(), so a failed or cancelled part would leave it skipped (skipped reads as passing)")
gs = " ".join(str(s.get("run", "")) + str(s.get("env", "")) for s in g.get("steps") or [])
if "needs.part.result" not in gs or "needs.plan.result" not in gs or '[ "$PARTS" = success ]' not in gs or '[ "$PLAN" = success ]' not in gs: out.append("guards: does not require needs.plan.result and needs.part.result == success")
if 'p=$(seq -s, 1 "$n")' not in prun or 'echo "parts=[${p:-1}]"' not in prun: out.append("plan: the parts list is not 1..n")
if "schedule" not in (d.get(True) or d.get("on") or {}): out.append("no schedule: every part no longer runs on main each night (F2)")
if '[ "$GITHUB_EVENT_NAME" = pull_request ] || sel=' not in prun: out.append("plan: an event that is not a pull request (the nightly) does not run every part")
if "needs.plan.outputs.n != '0'" not in str(p.get("if", "")): out.append("part: runs even when the plan found no part")
if '[ "$N" = 0 ] && [ "$PARTS" = skipped ]' not in gs: out.append("guards: does not pass when the plan found no part")
if '"$RUNNER_TEMP/changed"; then sel=; fi' not in prun: out.append("plan: a runner change does not clear the selection (sel=)")
if 'command -v strace > /dev/null || sel=' not in prun: out.append("plan: no strace does not clear the selection (sel=)")
if any("uses" in s for s in g.get("steps") or []): out.append("guards: checks out or runs an action (it should only judge the parts)")
print("; ".join(out) or "ok")
PY
)
ok "guards.yml: a plan job (the runner check in shell, then --plan), a matrix of the plan's parts (no fail-fast, 60 min each until F2's follow-up) running --part i/n, and one closing job named guards, run always(), green only when plan and every part succeeded" "$([ "$w" = ok ] && echo 1)" "$w"
finish
