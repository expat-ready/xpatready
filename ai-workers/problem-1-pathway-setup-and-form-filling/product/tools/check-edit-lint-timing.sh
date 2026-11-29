#!/usr/bin/env bash
# Test for edit-lint-timing.py (LR-181 follow-up): it times the real edit-lint.sh hook on exactly the files the hook
# lints, largest first, and gives PASS under the bar, FAIL over it, and "cannot run" (exit 2) rather than a fast PASS when
# eslint, the edit config or the hook is missing. A throwaway copy with a stand-in eslint (it sleeps on a file named
# slow*); US$0, no network.   bash product/tools/check-edit-lint-timing.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/editlint-timing.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }
trap 'rm -rf "${T:?}"' EXIT
C="$T/c"; Q="$C/$PRODREL"; S="$C/ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio"
mkdir -p "$Q/tools" "$S/node_modules/.bin" "$S/node_modules/x" "$S/web/src" "$S/api/src" "$S/evidence" "$S/web/dist"
cp "$TOOLS/edit-lint.sh" "$TOOLS/edit-lint-timing.py" "$Q/tools/"; : > "$S/eslint.edit.config.js"
cat > "$S/node_modules/.bin/eslint" <<'EOF'
#!/usr/bin/env bash
for a; do last=$a; done; echo "$last" >> "$STUB_LOG"
[ -z "${STUB_HANG:-}" ] || sleep "$STUB_HANG"; case "$last" in *slow*) sleep "${STUB_SLOW:-0}" ;; esac; [ "${STUB_RC:-0}" = 0 ] || echo "Cannot find package 'eslint-plugin-x'" >&2; exit "${STUB_RC:-0}"
EOF
chmod +x "$S/node_modules/.bin/eslint"; export STUB_LOG="$T/log"
big() { head -c "$2" /dev/zero | tr '\0' 'x' > "$S/$1"; }   # a file of $2 bytes, so the size order is known
big api/src/large.ts 3000; big web/src/slow.tsx 2000; big web/src/small.js 1000; big api/src/tiny.mts 500
big node_modules/x/huge.ts 9000; big evidence/e.ts 9000; big web/dist/d.js 9000; big api/src/types.d.ts 9000; big web/src/notes.md 9000
run() { : > "$STUB_LOG"; out=$(python3 -I "$Q/tools/edit-lint-timing.py" "$@" 2>&1); rc=$?; }

STUB_SLOW=0 run all 2
ok "every file fast: exit 0, PASS on the last line" "$([ "$rc" = 0 ] && tail -1 <<<"$out" | grep -q 'over 5 files, bar 2 s: PASS$' && echo 1)" "rc=$rc $(tail -1 <<<"$out")"
ok "a probe on the largest file, then the hook (edit-lint.sh) ran eslint once on each source file (the empty edit config last), largest first" \
  "$([ "$(tr '\n' ' ' < "$STUB_LOG")" = "api/src/large.ts api/src/large.ts web/src/slow.tsx web/src/small.js api/src/tiny.mts eslint.edit.config.js " ] && echo 1)" "$(tr '\n' ' ' < "$STUB_LOG")"
ok "node_modules, evidence, dist, .d.ts and non-source files are not timed" \
  "$(! grep -qE 'huge|evidence|dist|types|notes' "$STUB_LOG" && ! grep -qE 'huge|evidence/|dist/|types|notes' <<<"$out" && echo 1)" "$out"
STUB_SLOW=1.2 run all 1
ok "one file over the bar: exit 1, FAIL naming that file" "$([ "$rc" = 1 ] && tail -1 <<<"$out" | grep -q '(web/src/slow.tsx) over 5 files, bar 1 s: FAIL$' && echo 1)" "rc=$rc $(tail -1 <<<"$out")"
STUB_SLOW=1.2 run 1 1
ok "N limits it to the N largest files (the slow file is second, so not timed)" "$([ "$rc" = 0 ] && tail -1 <<<"$out" | grep -q 'over 1 files, bar 1 s: PASS$' && echo 1)" "rc=$rc $(tail -1 <<<"$out")"
run nope; ok "a bad argument: exit 2" "$([ "$rc" = 2 ] && echo 1)" "rc=$rc $out"
run 0 2; ok "N below 1: exit 2 (timing nothing is not a FAIL)" "$([ "$rc" = 2 ] && echo 1)" "rc=$rc $out"
run -3 2; ok "a negative N: exit 2 (not the files minus the last 3)" "$([ "$rc" = 2 ] && echo 1)" "rc=$rc $out"
STUB_RC=2 run all 2
ok "eslint present but broken (exit 2): exit 2 naming its error, nothing timed (never a fast PASS)" \
  "$([ "$rc" = 2 ] && grep -q "eslint does not run (exit 2: Cannot find package" <<<"$out" && [ "$(wc -l < "$STUB_LOG")" = 1 ] && echo 1)" "rc=$rc $out"
chmod -x "$S/node_modules/.bin/eslint"; run all 2
ok "eslint not executable (the hook needs -x): exit 2 saying so, nothing timed" "$([ "$rc" = 2 ] && grep -q 'no eslint under prototype/studio/node_modules (run npm ci there); nothing was timed' <<<"$out" && echo 1)" "rc=$rc $out"
chmod +x "$S/node_modules/.bin/eslint"
STUB_HANG=3 EDIT_LINT_PROBE_S=1 run all 2
ok "eslint hangs: the probe (one call) stops at its cap, exit 2, no hook run timed (the tool does not hang)" \
  "$([ "$rc" = 2 ] && grep -q 'eslint did not finish in 1 s on api/src/large.ts; nothing was timed' <<<"$out" && [ "$(wc -l < "$STUB_LOG")" = 1 ] && echo 1)" "rc=$rc $out"
cp "$S/node_modules/.bin/eslint" "$T/eslint.ok"; printf 'not a script, no shebang\n' > "$S/node_modules/.bin/eslint"; run all 2
ok "eslint executable but cannot be started (exec format error): exit 2 naming it, no traceback" \
  "$([ "$rc" = 2 ] && grep -q 'eslint cannot be started (.*Exec format error' <<<"$out" && ! grep -q Traceback <<<"$out" && echo 1)" "rc=$rc $out"
cp "$T/eslint.ok" "$S/node_modules/.bin/eslint"
mv "$S/eslint.edit.config.js" "$T/cfg"; run all 2
ok "no edit config: exit 2, nothing timed (never a fast PASS)" "$([ "$rc" = 2 ] && grep -q 'nothing was timed' <<<"$out" && [ ! -s "$STUB_LOG" ] && echo 1)" "rc=$rc $out"
mv "$T/cfg" "$S/eslint.edit.config.js"; mv "$S/node_modules/.bin/eslint" "$T/eslint"; run all 2
ok "no studio eslint: exit 2, nothing timed" "$([ "$rc" = 2 ] && grep -q 'nothing was timed' <<<"$out" && echo 1)" "rc=$rc $out"
mv "$T/eslint" "$S/node_modules/.bin/eslint"; rm "$Q/tools/edit-lint.sh"; run all 2
ok "no hook script: exit 2, nothing timed" "$([ "$rc" = 2 ] && grep -q 'nothing was timed' <<<"$out" && echo 1)" "rc=$rc $out"
finish
