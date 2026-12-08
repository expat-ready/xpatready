#!/usr/bin/env bash
# The test of npm-audit-report.py (P-776; L-PIPE9 P7: --block makes it fail ci job gates). Planted npm audit answers in a
# throwaway folder; no network, US$0.   bash product/tools/check-npm-audit-report.sh
set -u
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/npm-audit.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }
trap 'rm -rf "$T"' EXIT
aud() {  # $1 file, then name:severity pairs
  local f=$1; shift; python3 -I - "$f" "$@" <<'PY'
import json, sys
v = {p.split(":")[0]: {"severity": p.split(":")[1]} for p in sys.argv[2:]}
c = {k: 0 for k in ("critical", "high", "moderate", "low", "info")}
for x in v.values(): c[x["severity"]] += 1
c["total"] = len(v)
json.dump({"auditReportVersion": 2, "vulnerabilities": v, "metadata": {"vulnerabilities": c}}, open(sys.argv[1], "w"))
PY
}
run() { python3 -I "$TOOLS/npm-audit-report.py" "$@" > "$T/out" 2>&1; echo $?; }
aud "$T/none.json"; aud "$T/old.json" a:low; aud "$T/new.json" a:low b:high; aud "$T/worse.json" a:critical
echo '{"error":{"code":"ENOTFOUND","summary":"registry down"}}' > "$T/err.json"
ok "N1 no findings, blocking: exit 0" "$([ "$(run --head "$T/none.json" --base "$T/none.json" --block)" = 0 ] && echo 1 || echo 0)" "$(cat "$T/out")"
ok "N2 a finding the base has too, blocking: exit 0 (a warning at most)" "$([ "$(run --head "$T/old.json" --base "$T/old.json" --block)" = 0 ] && echo 1 || echo 0)" "$(cat "$T/out")"
ok "N3 a new package with a finding, blocking: exit 1, named" "$([ "$(run --head "$T/new.json" --base "$T/old.json" --block)" = 1 ] && grep -q '::error.*b' "$T/out" && grep -q '^FAIL' "$T/out" && echo 1 || echo 0)" "$(cat "$T/out")"
ok "N4 a more severe finding on a package the base has, blocking: exit 1" "$([ "$(run --head "$T/worse.json" --base "$T/old.json" --block)" = 1 ] && echo 1 || echo 0)" "$(cat "$T/out")"
ok "N5 the same new finding without --block: exit 0, a warning" "$([ "$(run --head "$T/new.json" --base "$T/old.json")" = 0 ] && grep -q '::warning' "$T/out" && echo 1 || echo 0)" "$(cat "$T/out")"
ok "N6 no audit answer (registry error), blocking: exit 2, never 0 findings" "$([ "$(run --head "$T/err.json" --base "$T/none.json" --block)" = 2 ] && grep -q '::error' "$T/out" && echo 1 || echo 0)" "$(cat "$T/out")"
ok "N7 the base unreadable, blocking: exit 2 (fails closed)" "$([ "$(run --head "$T/none.json" --base "$T/err.json" --block)" = 2 ] && echo 1 || echo 0)" "$(cat "$T/out")"
ok "N8 --block without --base is refused" "$([ "$(run --head "$T/none.json" --block)" != 0 ] && echo 1 || echo 0)" "$(cat "$T/out")"
ok "N9 the summary file is written with the mode" "$(run --head "$T/new.json" --base "$T/old.json" --block --summary "$T/sum" >/dev/null; grep -q 'blocking' "$T/sum" && grep -q '| `b` | high |' "$T/sum" && echo 1 || echo 0)" "$(cat "$T/sum" 2>/dev/null)"
finish
