#!/usr/bin/env bash
# Test of plain-words-merged.mjs and its ci.yml step (L-PIPE8 P3). A throwaway copy of the studio's sources (its
# node_modules linked, nothing installed): clean, it passes; a fixture adding a forbidden K13 word ("Case view" in a
# screen's string) fails fast, naming the file; one adding a forbidden IR-9 word ("Expat Ready" on a screen) fails; a
# K13 suite with no OLD block stops with exit 2 (fails closed). Last, ci.yml's job "fast" runs it after its test merge
# on main and after the packages are installed, on every PR and batch. US$0, no network, no server.
#   bash product/tools/check-plain-words-merged.sh      exit 0 when every case passes
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
STUDIO="$ROOTD/ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio"
pass=0; fail=0
ok() { if [ "$2" = 1 ]; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1 — ${3:-}"; fi; }
[ -x "$STUDIO/node_modules/.bin/tsx" ] || { echo "STOP  the studio's tsx is missing (npm ci first): nothing was checked"; exit 2; }
T=$(mktemp -d "${TMPDIR:-/tmp}/pwm.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
C="$T/studio"; mkdir -p "$C/tests"
for d in api web contracts engine; do cp -R "$STUDIO/$d" "$C/$d"; done
rm -rf "$C"/*/node_modules; ln -s "$STUDIO/node_modules" "$C/node_modules"
[ -d "$STUDIO/api/node_modules" ] && ln -s "$STUDIO/api/node_modules" "$C/api/node_modules"
[ -d "$STUDIO/web/node_modules" ] && ln -s "$STUDIO/web/node_modules" "$C/web/node_modules"
cp "$STUDIO"/tsconfig*.json "$C/" 2>/dev/null; cp "$STUDIO/package.json" "$C/"
cp "$STUDIO/tests/check_k13_names_browser.cjs" "$STUDIO/tests/check_ir9_plain_words.ts" "$C/tests/"
run() { node "$TOOLS/plain-words-merged.mjs" --studio "$C" 2>&1; }

out=$(run); r=$?
ok "the copy as on this branch passes both scans (exit 0)" "$([ $r = 0 ] && grep -q '^PASS  K13' <<< "$out" && grep -q '^PASS  IR-9' <<< "$out" && echo 1)" "exit $r: $out"

F="$C/web/src/pwm-fixture.tsx"
printf 'export const Fixture = () => <a title="x">{"Open the case view"}</a>;\n' > "$F"
out=$(run); r=$?
ok "a fixture adding a forbidden K13 word fails fast (exit 1), naming the file and the word" "$([ $r = 1 ] && grep -q '^FAIL  K13' <<< "$out" && grep -q 'web/src/pwm-fixture.tsx: Case view' <<< "$out" && echo 1)" "exit $r: $out"
# review I1: with main's tree beside it, a word main does not have stays a failure; a word main has too is a warning
cp -R "$C" "$T/base"; rm -f "$T/base/web/src/pwm-fixture.tsx"
out=$(node "$TOOLS/plain-words-merged.mjs" --studio "$C" --base-studio "$T/base" 2>&1); r=$?
ok "with --base-studio: main clean, the change's word still fails (exit 1)" "$([ $r = 1 ] && grep -q 'passes both scans: this change brings the old word' <<< "$out" && echo 1)" "exit $r: $out"
cp "$F" "$T/base/web/src/pwm-fixture.tsx"
out=$(node "$TOOLS/plain-words-merged.mjs" --studio "$C" --base-studio "$T/base" 2>&1); r=$?
ok "... the same word on main too: a warning, exit 0 (a red main never turns every PR red)" "$([ $r = 0 ] && grep -q '^WARN  plain-words-merged: the same scan fails on main' <<< "$out" && grep -q '^::warning title=plain words' <<< "$out" && echo 1)" "exit $r: $out"
# review R2-1: main red on K13 hides nothing new: a second K13 word and an IR-9 word in the change still fail, named
printf 'export const More = () => <p>{"Open the case view now"} Welcome to Expat Ready</p>;\n' > "$C/web/src/pwm-new.tsx"
out=$(node "$TOOLS/plain-words-merged.mjs" --studio "$C" --base-studio "$T/base" 2>&1); r=$?
ok "... main red on K13, the change adds another K13 word and an IR-9 word: exit 1, the new ones named" "$([ $r = 1 ] && grep -q 'failure(s) are new with this change' <<< "$out" && grep -q 'K13 web/src/pwm-new.tsx: Case view' <<< "$out" && grep -q '^      IR-9 FAIL' <<< "$out" && ! grep -q '^WARN' <<< "$out" && echo 1)" "exit $r: $out"
rm -f "$C/web/src/pwm-new.tsx"
before=$(git -C "$ROOTD" worktree list | wc -l)
out=$(node "$TOOLS/plain-words-merged.mjs" --studio "$C" --base HEAD 2>&1); r=$?
ok "with --base <rev> (a git worktree of main's tree): clean there, so exit 1; the worktree is removed after" "$([ $r = 1 ] && grep -q 'passes both scans' <<< "$out" && [ "$(git -C "$ROOTD" worktree list | wc -l)" = "$before" ] && echo 1)" "exit $r: $out"
rm -f "$F"

printf 'export const Fixture = () => <p>Welcome to Expat Ready</p>;\n' > "$F"
out=$(run); r=$?
ok "a fixture adding a forbidden IR-9 word (\"Expat Ready\") fails (exit 1)" "$([ $r = 1 ] && grep -q '^FAIL  IR-9' <<< "$out" && grep -q 'pwm-fixture' <<< "$out" && echo 1)" "exit $r: $out"
rm -f "$F"

cp "$C/tests/check_k13_names_browser.cjs" "$T/k13.bak"; sed -i.x 's/const OLD = \[/const OLDX = [/' "$C/tests/check_k13_names_browser.cjs"
out=$(run); r=$?
ok "a K13 suite with no OLD block stops (exit 2, fails closed)" "$([ $r = 2 ] && grep -q '^STOP' <<< "$out" && echo 1)" "exit $r: $out"
cp "$T/k13.bak" "$C/tests/check_k13_names_browser.cjs"
rm "$C/tests/check_ir9_plain_words.ts"; out=$(run); r=$?
ok "a missing IR-9 suite stops (exit 2, fails closed)" "$([ $r = 2 ] && echo 1)" "exit $r: $out"

# the wiring: ci.yml's fast job runs it on every PR and batch, after the test merge and after npm ci (both routes)
CI="$ROOTD/.github/workflows/ci.yml"
fast=$(awk '/^  fast:$/{f=1} f&&/^  [a-z-]+:$/&&!/^  fast:$/{exit} f' "$CI")
step=$(awk '/^      - name: .*L-PIPE8 P3\)/{f=1; print; next} f && /^      - /{exit} f' <<< "$fast")
ok "ci.yml's fast job has the step, running the tool against main's side of the test merge, with no condition of its own" "$(grep -q 'run: node "$P/tools/plain-words-merged.mjs" --base "$(git rev-parse HEAD^1)"' <<< "$step" && ! grep -qE '^        if:' <<< "$step" && echo 1)" "$step"
order=$(grep -nE 'name: the test merge on main|name: tooling route, the packages|name: set up like a cloud session|L-PIPE8 P3\)' <<< "$fast" | cut -d: -f1 | tr '\n' ' ')
read -r m s1 s2 p3 <<< "$order"
ok "... after the test merge and after both routes' installs" "$([ -n "${p3:-}" ] && [ "$p3" -gt "$m" ] && [ "$p3" -gt "$s1" ] && [ "$p3" -gt "$s2" ] && echo 1)" "lines: $order"
echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
