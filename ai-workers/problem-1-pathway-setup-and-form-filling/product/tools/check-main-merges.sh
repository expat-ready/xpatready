#!/usr/bin/env bash
# LR-155 rules-enforce-ci (audit row 32, type (c); P-270, P-436 (1)): main-merges.py names a merge of main that git makes
# cleanly on its own (main is merged in only on a conflict) and prints "lands next" at three merges. Break-it cases first:
# each does the wrong thing and expects a refusal naming the rule. Throwaway git copy; US$0, no network.
#   bash product/tools/check-main-merges.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
C="$TOOLS/main-merges.py"
D=$(mktemp -d "${TMPDIR:-/tmp}/mm.XXXXXXXX"); trap 'rm -rf "${D:?}"' EXIT
g() { git -C "$D" "$@"; }
g init -q -b main && g config user.email t@t && g config user.name t && g config commit.gpgsign false
printf 'a\n' > "$D/a.txt"; printf 'b\n' > "$D/b.txt"; g add -A && g commit -qm base
g checkout -q -b pr; printf 'pr\n' > "$D/p.txt"; g add -A && g commit -qm "pr work"
g checkout -q main; printf 'main1\n' > "$D/m1.txt"; g add -A && g commit -qm "main 1"
g checkout -q pr; g merge -q --no-edit main                      # clean merge of main
CLEAN=$(g rev-parse HEAD)
g checkout -q main; printf 'main\n' > "$D/a.txt"; g commit -qam "main edits a"
g checkout -q pr; printf 'pr\n' > "$D/a.txt"; g commit -qam "pr edits a"
g merge -q --no-edit main >/dev/null 2>&1; printf 'both\n' > "$D/a.txt"; g add a.txt; g commit -qm "merge main (conflict resolved)"
CONFL=$(g rev-parse HEAD)
g checkout -q -b side main~2; printf 's\n' > "$D/s.txt"; g add -A && g commit -qm side
g checkout -q pr; g merge -q --no-edit side                       # a merge of another branch, not of main
g checkout -q main; printf 'main3\n' > "$D/m3.txt"; g add -A && g commit -qm "main 3"
BASE=$(g rev-parse main)
run() { python3 -I "$C" --repo "$D" "$@" 2>&1; }

out=$(run --local "$BASE" "$CONFL"); r=$?
ok "BREAK: a clean merge of main is named, with the rule and the fix" "$([ $r = 1 ] && grep -q "^Rule P-270: commit ${CLEAN:0:9} merges main with no conflict" <<<"$out" && grep -q 'Fix: do not merge main again unless GitHub shows a conflict' <<<"$out" && echo 1)" "exit $r: $out"
ok "... the merge that resolved a conflict is not named" "$(! grep -q "${CONFL:0:9}" <<<"$out" && echo 1)" "$out"
H=$(g rev-parse pr); out=$(run --local "$BASE" "$H"); r=$?
ok "a merge of another branch (not main) is not read" "$([ $r = 1 ] && [ "$(grep -c '^Rule P-270' <<<"$out")" = 1 ] && echo 1)" "exit $r: $out"
printf 'x\n\nMain merged: pr-suites went red after main changed the engine\n' > "$D/body"
out=$(run --local "$BASE" "$CONFL" --body "$D/body"); r=$?
ok "a body line \"Main merged: <why>\" accepts the clean merge" "$([ $r = 0 ] && grep -q 'accepted' <<<"$out" && echo 1)" "exit $r: $out"
printf 'Main merged:\n' > "$D/body0"; out=$(run --local "$BASE" "$CONFL" --body "$D/body0"); r=$?
ok "BREAK: an empty \"Main merged:\" line is no reason" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
printf 'x\nMain merged:   \n\nDone when: the check passes\nDuplicate check: none\n' > "$D/body1"; out=$(run --local "$BASE" "$CONFL" --body "$D/body1"); r=$?
ok "BREAK: an empty \"Main merged:\" line followed by other lines is no reason (the reason is read on its own line; review I1)" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
P1=$(g rev-parse "$CONFL^1"); P2=$(g rev-parse "$CONFL^2"); MB=$(g merge-base "$P1" "$P2")
out=$(printf '%s %s %s %s\n' "$CONFL" "$P1" "$P2" "$MB" | run); r=$?
ok "stdin lines (as pr-rules builds them): a conflicted merge passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
C1=$(g rev-parse "$CLEAN^1"); C2=$(g rev-parse "$CLEAN^2"); CMB=$(g merge-base "$C1" "$C2")
out=$(printf '%s %s %s %s\n' "$CLEAN" "$C1" "$C2" "$CMB" | run); r=$?
ok "BREAK: stdin lines: a clean merge is named" "$([ $r = 1 ] && grep -q "${CLEAN:0:9}" <<<"$out" && echo 1)" "exit $r: $out"
out=$(printf '%s %s %s %s\n%s %s %s %s\n%s %s %s %s\n' "$CONFL" "$P1" "$P2" "$MB" "$CONFL" "$P1" "$P2" "$MB" "$CONFL" "$P1" "$P2" "$MB" | run); r=$?
ok "three merges of main print the P-436 (1) lands-next line" "$([ $r = 0 ] && grep -q 'merged main 3 times: it lands next' <<<"$out" && echo 1)" "exit $r: $out"
out=$(printf 'not a sha line\n' | run); r=$?
ok "an unreadable input line fails closed, exit 2" "$([ $r = 2 ] && grep -q 'fails closed' <<<"$out" && echo 1)" "exit $r: $out"
out=$(printf '%s %s %s %s\n' "$CLEAN" "$C1" 0000000000000000000000000000000000000bad "$CMB" | run); r=$?
ok "a commit git does not have fails closed, exit 2, never a pass" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
GB="$D/gitstub"; mkdir -p "$GB"; REAL_GIT=$(command -v git)
printf '#!/usr/bin/env bash\n# merge-tree exits 1 with no tree (as some git versions do on a missing commit); every other call is real git\n[ "$3" = merge-tree ] && exit 1\nexec "%s" "$@"\n' "$REAL_GIT" > "$GB/git"; chmod +x "$GB/git"
out=$(printf '%s %s %s %s\n' "$CLEAN" "$C1" "$C2" "$CMB" | PATH="$GB:$PATH" python3 -I "$C" --repo "$D" 2>&1); r=$?
ok "merge-tree exit 1 with no tree printed is an error, exit 2, never a conflict (any git version)" "$([ $r = 2 ] && grep -q 'fails closed' <<<"$out" && echo 1)" "exit $r: $out"
out=$(printf '' | run); r=$?
ok "no merges of main passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
# The CI path (review I2): main-merges-ci.sh with a stub gh that answers from canned GitHub JSON through the real jq
# filters, and an origin that is a file:// copy of this repository (depth-1 partial fetch by sha, as on GitHub).
SB="$D/stub"; mkdir -p "$SB/bin"; git -C "$D" config uploadpack.allowFilter true; git -C "$D" config uploadpack.allowAnySHA1InWant true
cat > "$SB/bin/gh" <<'STUB'
#!/usr/bin/env bash
# stub gh: "api [--paginate] <path> --jq <filter>" → canned JSON from $SB/<key>.json filtered by jq; GH_FAIL=1 fails
[ "${GH_FAIL:-}" = 1 ] && { echo "stub: HTTP 502" >&2; exit 1; }
[ "${GH_FAIL_ONCE:-}" = 1 ] && [ ! -f "$SB/failed-once" ] && { : > "$SB/failed-once"; echo "stub: HTTP 502 once" >&2; exit 1; }
shift; [ "$1" = --paginate ] && shift; path=$1; shift; [ "$1" = --jq ] || exit 9; f=$2
case "$path" in */pulls/7) key=pr;; */pulls/7/commits*) key=commits;; */compare/*) key="cmp-$(printf '%s' "${path#*/compare/}" | sed 's/?.*//; s/\.\.\./_/')";; *) exit 9;; esac
[ -f "$SB/$key.json" ] || { echo "stub: no $key" >&2; exit 1; }
jq -r "$f" "$SB/$key.json"
STUB
chmod +x "$SB/bin/gh"
c1=$(g rev-parse "$CLEAN^1"); c2=$(g rev-parse "$CLEAN^2"); f1=$(g rev-parse "$CONFL^1"); f2=$(g rev-parse "$CONFL^2")
s1=$(g rev-parse "pr^1"); s2=$(g rev-parse "pr^2"); PRH=$(g rev-parse pr)
printf '[{"sha":"%s","parents":[{"sha":"%s"},{"sha":"%s"}]},{"sha":"%s","parents":[{"sha":"%s"},{"sha":"%s"}]},{"sha":"%s","parents":[{"sha":"%s"},{"sha":"%s"}]},{"sha":"%s","parents":[{"sha":"x"}]}]\n' \
  "$CLEAN" "$c1" "$c2" "$CONFL" "$f1" "$f2" "$PRH" "$s1" "$s2" "$c1" > "$SB/commits.json"
printf '{"commits": 6}\n' > "$SB/pr.json"
printf '{"status":"ahead"}\n' > "$SB/cmp-${c2}_main.json"; printf '{"status":"identical"}\n' > "$SB/cmp-${f2}_main.json"; printf '{"status":"diverged"}\n' > "$SB/cmp-${s2}_main.json"
printf '{"merge_base_commit":{"sha":"%s"}}\n' "$(g merge-base "$c1" "$c2")" > "$SB/cmp-${c2}_${c1}.json"
printf '{"merge_base_commit":{"sha":"%s"}}\n' "$(g merge-base "$f1" "$f2")" > "$SB/cmp-${f2}_${f1}.json"
ci() { local w; w=$(mktemp -d "$D/ci.XXXX"); git -C "$w" init -q; git -C "$w" remote add origin "file://$D"
  (cd "$w" && PATH="$SB/bin:$PATH" SB="$SB" GH_TOKEN=x REPO=o/r N=7 BASE_REF=main BODY="${1:-}" RUNNER_TEMP="$w" bash "$TOOLS/main-merges-ci.sh" 2>&1); }
out=$(ci); r=$?
ok "BREAK (CI path): the clean merge of main (compare: ahead) is named, read through the real jq filters and a fetch by sha" "$([ $r = 1 ] && grep -q "^Rule P-270: commit ${CLEAN:0:9}" <<<"$out" && [ "$(grep -c '^Rule P-270' <<<"$out")" = 1 ] && echo 1)" "exit $r: $out"
ok "... the conflicted merge (compare: identical) is read and not named; the diverged one (another branch) is skipped" "$(! grep -q "${CONFL:0:9}" <<<"$out" && ! grep -q "${PRH:0:9}" <<<"$out" && echo 1)" "$out"
printf '{"status":"behind"}\n' > "$SB/cmp-${c2}_main.json"; out=$(ci); r=$?
ok "(CI path) when compare says behind, the merge is not counted as a merge of main" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
printf '{"status":"ahead"}\n' > "$SB/cmp-${c2}_main.json"
out=$(ci "Main merged: the engine changed under the PR"); r=$?
ok "(CI path) the body's \"Main merged:\" line reaches main-merges.py" "$([ $r = 0 ] && grep -q accepted <<<"$out" && echo 1)" "exit $r: $out"
rm -f "$SB/failed-once"; out=$(GH_FAIL_ONCE=1 ci); r=$?
ok "(CI path) one GitHub failure is tried again, and the check still names the clean merge" "$([ $r = 1 ] && [ -f "$SB/failed-once" ] && grep -q "${CLEAN:0:9}" <<<"$out" && echo 1)" "exit $r: $out"
out=$(GH_FAIL=1 ci); r=$?
ok "(CI path) GitHub failing (twice) fails closed, exit 2, never a pass" "$([ $r = 2 ] && grep -q 'fails closed' <<<"$out" && echo 1)" "exit $r: $out"
printf '{"status":"weird"}\n' > "$SB/cmp-${c2}_main.json"; out=$(ci); r=$?
ok "(CI path) an unknown compare status fails closed, exit 2" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
printf '{"status":"ahead"}\n' > "$SB/cmp-${c2}_main.json"; printf '{"commits": 250}\n' > "$SB/pr.json"; out=$(ci); r=$?
ok "(CI path) a PR of 250 commits (GitHub lists no more) fails closed, exit 2" "$([ $r = 2 ] && grep -q '250' <<<"$out" && echo 1)" "exit $r: $out"
printf '{"commits": 6}\n' > "$SB/pr.json"
W="$TOOLS/../../../../.github/workflows/pr-rules.yml"
step=$(awk '/- name: main is merged in only on a conflict/ {s=1; print; next} s && /^      - name:/ {exit} s' "$W")
ok "pr-rules runs main-merges-ci.sh under a timeout, warns on exit 1 naming the commits, fails on any other non-zero exit" "$(grep -qE '^ +r=0; out=\$\(timeout 90 bash "\$T/main-merges-ci.sh"\) \|\| r=\$\?$' <<<"$step" && grep -qF "then echo \"::warning title=P-270 main merged with no conflict::\$(grep -oE 'commit [0-9a-f]{9}'" <<<"$step" && grep -q 'elif \[ "$r" != 0 \]; then .*exit 1; fi' <<<"$step" && echo 1)" "$step"
finish
