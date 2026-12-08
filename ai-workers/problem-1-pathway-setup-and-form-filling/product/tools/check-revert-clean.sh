#!/usr/bin/env bash
# Test of revert-clean.sh and its pr-rules step (PIPE-CLEAN-REVERT). A throwaway repository with an "origin": main gains
# a merge (#7, two files); a plain `git revert -m 1` of it passes; the same revert plus one extra line (in a file of the
# merge, or in another file) fails, naming the file; a revert of only part of the merge fails; GitHub's Revert button
# form (title "Revert ... #7", body "Reverts o/r#7") passes after main moved on; a PR not titled Revert passes; a Revert
# PR that names no merge, a merge not on main, or two merges fails; a head that is not here fails closed. Last,
# pr-rules.yml runs the script on every PR event with the title, the body and the head sha. US$0, no network.
#   bash product/tools/check-revert-clean.sh      exit 0 when every case passes
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
pass=0; fail=0
ok() { if [ "$2" = 1 ]; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1 — ${3:-}"; fi; }
T=$(mktemp -d "${TMPDIR:-/tmp}/rc.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
G="$T/repo"; mkdir -p "$G" && cd "$G" && git init -q -b main && git config user.email t@t && git config user.name t
printf 'a\nb\nc\n' > one.txt; printf 'x\n' > two.txt; git add -A && git commit -qm base
git checkout -q -b feat; printf 'a\nB\nc\nd\n' > one.txt; printf 'y\n' > new.txt; git add -A && git commit -qm feat
git checkout -q main && git merge -q --no-ff feat -m "Merge pull request #7 from o/feat"; M7=$(git rev-parse HEAD)
git clone -q --bare "$G" "$T/origin.git" && git remote add origin "$T/origin.git" && git fetch -q origin
run() { (cd "$G" && TITLE="$1" BODY="$2" RC_NO_FETCH=1 bash "$TOOLS/revert-clean.sh" "$3" 2>&1); }
TT='Revert "Merge pull request #7 from o/feat"'

git checkout -q -b clean origin/main && git revert --no-edit -m 1 >/dev/null "$M7"; CLEAN=$(git rev-parse HEAD)
out=$(run "$TT" "" "$CLEAN"); r=$?
ok "a plain git revert -m 1 of the merge passes (exit 0)" "$([ $r = 0 ] && grep -q '^PASS  clean revert: the PR is exactly the inverse' <<< "$out" && echo 1)" "exit $r: $out"

git checkout -q -b extra-same clean && echo e >> two.txt && git commit -qam "also fix a flaky test"
out=$(run "$TT" "" "$(git rev-parse HEAD)"); r=$?
ok "the same revert plus one extra line in another file fails (exit 1), naming the file" "$([ $r = 1 ] && grep -q 'Files not in the merge: two.txt' <<< "$out" && echo 1)" "exit $r: $out"
git checkout -q -b extra-in clean && echo z >> one.txt && git commit -qam "and one more line"
out=$(run "$TT" "" "$(git rev-parse HEAD)"); r=$?
ok "the same revert plus one extra line inside a file of the merge fails (exit 1), naming the file" "$([ $r = 1 ] && grep -q 'Files that differ from the inverse: one.txt' <<< "$out" && echo 1)" "exit $r: $out"
git checkout -q -b partial clean && git checkout -q "$M7" -- new.txt && git commit -qm "keep new.txt"
out=$(run "$TT" "" "$(git rev-parse HEAD)"); r=$?
ok "a revert of only part of the merge fails (exit 1), naming the file left out" "$([ $r = 1 ] && grep -q 'Files of the merge left out: new.txt' <<< "$out" && echo 1)" "exit $r: $out"

# main moves on elsewhere, then GitHub's Revert button form: the merge is found from #7 (commit message has no sha line)
git checkout -q main && printf 'x\nmore\n' > two.txt && git commit -qam "Merge pull request #8 from o/other" && git push -q origin main && git fetch -q origin
git checkout -q -b button origin/main && git checkout -q "$M7^1" -- one.txt && git rm -q new.txt && git commit -qm 'Revert "Merge pull request #7"'
out=$(run "$TT" "Reverts o/r#7" "$(git rev-parse HEAD)"); r=$?
ok "the Revert button's form, after main moved on elsewhere, passes (merge found from #7)" "$([ $r = 0 ] && grep -q "inverse of ${M7:0:12}" <<< "$out" && echo 1)" "exit $r: $out"

out=$(run "screens: add a field" "" "$CLEAN"); r=$?
ok "a PR not titled Revert passes at once" "$([ $r = 0 ] && grep -q 'not a revert PR' <<< "$out" && echo 1)" "exit $r: $out"
git checkout -q -b noname origin/main && echo q > three.txt && git add -A && git commit -qm "undo things"
out=$(run "Revert the bad change" "" "$(git rev-parse HEAD)"); r=$?
ok "a Revert PR that names no merge fails" "$([ $r = 1 ] && grep -q 'must name the merge' <<< "$out" && echo 1)" "exit $r: $out"
out=$(run "Revert #99" "" "$(git rev-parse HEAD)"); r=$?
ok "a Revert PR naming a #N that main never merged fails" "$([ $r = 1 ] && grep -q 'no "Merge pull request #99 from"' <<< "$out" && echo 1)" "exit $r: $out"
out=$(run "Revert #7 and #8" "" "$(git rev-parse HEAD)"); r=$?
ok "a Revert PR naming two merges fails" "$([ $r = 1 ] && grep -q 'reverts one merge' <<< "$out" && echo 1)" "exit $r: $out"
OFF=$(git rev-parse noname)
out=$(run "Revert ${OFF:0:10}" "" "$OFF"); r=$?
ok "a Revert PR naming a commit that is not on main fails" "$([ $r = 1 ] && grep -q 'not on main' <<< "$out" && echo 1)" "exit $r: $out"

out=$(run "$TT" "" "0123456789abcdef0123456789abcdef01234567"); r=$?
ok "a head that is not here fails closed (exit 1)" "$([ $r = 1 ] && grep -q 'fails closed' <<< "$out" && echo 1)" "exit $r: $out"
out=$(cd "$G" && TITLE="$TT" RC_REMOTE=nowhere bash "$TOOLS/revert-clean.sh" "$CLEAN" 2>&1); r=$?
ok "a fetch that fails fails closed (exit 1)" "$([ $r = 1 ] && grep -q 'could not fetch' <<< "$out" && echo 1)" "exit $r: $out"

# the real fetch from a depth-2 clone, as pr-rules checks out
git -C "$T/origin.git" config uploadpack.allowFilter true && git -C "$T/origin.git" config uploadpack.allowAnySHA1InWant true
git -C "$T/origin.git" fetch -q "$G" extra-same:refs/keep/x clean:refs/keep/c
git clone -q --depth 2 "file://$T/origin.git" "$T/shallow" 2>/dev/null
out=$(cd "$T/shallow" && TITLE="$TT" bash "$TOOLS/revert-clean.sh" "$(git -C "$G" rev-parse extra-same)" 2>&1); r=$?
ok "from a depth-2 clone: unshallowed, head fetched by sha, the extra line refused (exit 1)" "$([ $r = 1 ] && grep -q 'Files not in the merge: two.txt' <<< "$out" && echo 1)" "exit $r: $out"
out=$(cd "$T/shallow" && TITLE="$TT" bash "$TOOLS/revert-clean.sh" "$CLEAN" 2>&1); r=$?
ok "from a depth-2 clone: the clean revert passes (exit 0)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"

# the wiring
W="$ROOTD/.github/workflows/pr-rules.yml"
step=$(awk '/name: a "Revert" PR holds only the inverse/{f=1} f&&/^      - name:/&&!/Revert/{exit} f' "$W")
ok "pr-rules.yml runs revert-clean.sh with TITLE, BODY (from pr-rules-read) and the head sha, never behind a skip" \
  "$(grep -q 'bash "$T/revert-clean.sh" "$HEAD_SHA"' <<< "$step" && grep -q 'HEAD_SHA: "${{ github.event.pull_request.head.sha }}"' <<< "$step" && grep -q 'PR_BASE: "${{ github.event.pull_request.base.ref }}"' <<< "$step" && grep -q "if: \"\${{ !cancelled() }}\"" <<< "$step" && echo 1)" "$step"
echo "revert-clean: $pass passed, $fail failed"
[ "$fail" = 0 ]
