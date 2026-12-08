#!/usr/bin/env bash
# PIPE-MAIN-SMOKE (recovery b, 8 Dec): queue-blocked.py's main-red ACT line, on fake GitHub answers (QB_GH; no network).
#   red newest push run on main -> an ACT "main red" line (the Enforcer's C09 goes red: Lead + founder push);
#   green newest (an older red before it) -> no ACT, "not held"; none finished -> a note, not measured; cancelled skipped;
#   QB_SMOKE_BRANCH reads a main-smoke/ replay branch (the dry run). Usage: bash product/tools/check-main-smoke.sh
set -u
T="$(cd "$(dirname "$0")" && pwd)"; W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; pass=0; fail=0
ok() { if [ "$2" = 1 ]; then echo "PASS  $1"; pass=$((pass + 1)); else echo "FAIL  $1"; printf '%s\n' "$3" | sed 's/^/      /'; fail=$((fail + 1)); fi; }
cat > "$W/gh" <<'G'
#!/usr/bin/env bash
# fake gh: "api <path>" answers from $FX/smoke.json for pr-suites runs, empty lists and objects elsewhere
[ "$1" = api ] || { echo "o/r"; exit 0; }
case "$2" in
  *pr-suites.yml/runs*) cat "$FX/smoke.json";;
  *variables*) echo "HTTP 404: Not Found (HTTP 404)" >&2; exit 1;;
  *workflows/*/runs*) echo '{"workflow_runs":[]}';;
  *) echo '[]';;
esac
G
chmod +x "$W/gh"; export QB_GH="$W/gh" FX="$W" REVIEWERS="" QB_LEAD_LOGINS=x
run() { python3 -I "$T/queue-blocked.py" --repo o/r --now 2026-12-08T12:00:00Z 2>&1; }
r() { printf '{"id":%s,"status":"completed","conclusion":"%s","created_at":"%s","head_branch":"%s","head_sha":"%s","html_url":"u%s"}' "$@"; }
echo "{\"workflow_runs\":[$(r 1 failure 2026-12-08T05:00:00Z main 07e5123b104b5878 1)]}" > "$W/smoke.json"
o=$(run); ok "red newest push run on main: one ACT main red line, first" "$(head -1 <<<"$o" | grep -q '^ACT   main red: pr-suites on main 07e5123b104b failed (run 1' && echo 1)" "$o"
ok "red main: the summary line says held, not 'not held' (C09 never passes)" "$(grep -q '^checks queue held by checks (main red' <<<"$o" && ! grep -q 'not held' <<<"$o" && echo 1)" "$o"
echo "{\"workflow_runs\":[$(r 1 failure 2026-12-08T05:00:00Z main aaa 1),$(r 2 success 2026-12-08T11:00:00Z main bbbbbbbbbbbbbb 2)]}" > "$W/smoke.json"
o=$(run); ok "green after red: no ACT, not held" "$(! grep -q '^ACT' <<<"$o" && grep -q 'not held' <<<"$o" && grep -q 'main smoke: pr-suites on main bbbbbbbbbbbb success' <<<"$o" && echo 1)" "$o"
echo "{\"workflow_runs\":[$(r 1 failure 2026-12-08T05:00:00Z main aaa 1),$(r 2 cancelled 2026-12-08T11:00:00Z main bbb 2)]}" > "$W/smoke.json"
o=$(run); ok "a cancelled newer run does not hide the red" "$(grep -q '^ACT   main red' <<<"$o" && echo 1)" "$o"
echo '{"workflow_runs":[]}' > "$W/smoke.json"
o=$(run); ok "no finished run: a note, not measured, no ACT" "$(grep -q '^main smoke: no finished' <<<"$o" && ! grep -q '^ACT' <<<"$o" && echo 1)" "$o"
echo "{\"workflow_runs\":[$(r 3 failure 2026-12-08T05:00:00Z main-smoke/replay-5900 ccc 3)]}" > "$W/smoke.json"
o=$(run); ok "a replay branch's run is not main's (head_branch must match)" "$(! grep -q '^ACT' <<<"$o" && echo 1)" "$o"
o=$(QB_SMOKE_BRANCH=main-smoke/replay-5900 run); ok "QB_SMOKE_BRANCH (dry run) reads the replay branch: ACT" "$(grep -q '^ACT   main red: pr-suites on main-smoke/replay-5900' <<<"$o" && echo 1)" "$o"
printf 'nope' > "$W/smoke.json"
o=$(run); ok "unreadable runs: a warn line, never a silent pass" "$(grep -q 'main smoke runs unreadable' <<<"$o" && ! grep -q 'not held' <<<"$o" && echo 1)" "$o"
echo "$pass passed, $fail failed"; [ "$fail" = 0 ]
