#!/usr/bin/env bash
# L1 (B170a, Lead 16, 11 Nov): push-guard.sh admits the XFA engine's four made-up test PDFs by path AND SHA-256 only.
# Each case commits into a throwaway git repository and runs the guard on that commit; the real repository is never
# touched. S1 (OS-PM 3, 25 Nov): a key whose value is wholly an UPPER_SNAKE constant name (a Nest provider's injection
# token) is not a secret; a real 16+ character value under the same key still refuses. Run by check-guards.sh (with --mutate: the allow-list check switched off, this test must fail). US$0, no network.
#   bash product/tools/check-push-guard-fixtures.sh
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
G="$TOOLS/push-guard.sh"
LIST='packages/xfa-engine/fixtures/synthetic/synthetic-form.pdf
packages/xfa-engine/src/__tests__/fixtures/aesv2-cleartext-metadata.pdf
packages/xfa-engine/src/__tests__/fixtures/aesv2-sample.pdf
packages/xfa-engine/src/__tests__/fixtures/rc4-sample.pdf'
pass=0; fail=0
ok() { if [ "$2" = 0 ]; then pass=$((pass+1)); echo "PASS  L1: $1"; else fail=$((fail+1)); echo "FAIL  L1: $1${3:+ — $3}"; fi; }

# One case: a fresh repository, a base commit, then the given files (each "path<TAB>source file") in one commit; prints
# the guard's verdict ("clean" or "refused") for base..HEAD.
verdict() {
  local R; R=$(mktemp -d "${TMPDIR:-/tmp}/pg-fixtures.XXXXXXXX") && [ -d "$R" ] || { echo "no-temp"; return; }
  git -C "$R" init -q && : > "$R/README" && git -C "$R" add README \
    && git -C "$R" -c user.name=t -c user.email=t@example.invalid commit -qm base || { echo "no-repo"; rm -rf "$R"; return; }
  local dst src
  while IFS=$'\t' read -r dst src; do [ -n "$dst" ] || continue; mkdir -p "$R/$(dirname "$dst")"; cp "$src" "$R/$dst"; git -C "$R" add -f "$dst"; done <<< "$1"
  git -C "$R" -c user.name=t -c user.email=t@example.invalid commit -qm case
  local out; out=$(cd "$R" && bash "$G" HEAD~1..HEAD 2>&1); local rc=$?
  rm -rf "$R"
  if [ $rc = 0 ] && printf '%s' "$out" | grep -q "push guard: clean"; then echo clean; else echo refused; fi
}

missing=""; while read -r f; do [ -f "$ROOTD/$f" ] || missing="$missing $f"; done <<< "$LIST"
ok "the four engine test PDFs are in this copy (the cases below need their real bytes)" "$([ -z "$missing" ] && echo 0 || echo 1)" "missing:$missing"

ALL=$(while read -r f; do printf '%s\t%s\n' "$f" "$ROOTD/$f"; done <<< "$LIST")
FIRST=$(head -1 <<< "$LIST")
OTHER=$(mktemp "${TMPDIR:-/tmp}/pg-other.XXXXXXXX"); printf '%%PDF-1.4\n%% not the listed bytes\n' > "$OTHER"

v=$(verdict "$ALL"); ok "pass: the four test PDFs at their listed paths with their listed bytes are admitted" "$([ "$v" = clean ] && echo 0 || echo 1)" "$v"
v=$(verdict "$(printf '%s\t%s\n' "$FIRST" "$OTHER")"); ok "fail: other bytes at a listed path are refused" "$([ "$v" = refused ] && echo 0 || echo 1)" "$v"
v=$(verdict "$(printf '%s\t%s\n' "packages/xfa-engine/fixtures/synthetic/copy.pdf" "$ROOTD/$FIRST")"); ok "fail: the listed bytes at another path in the package are refused" "$([ "$v" = refused ] && echo 0 || echo 1)" "$v"
v=$(verdict "$(printf '%s\t%s\n' "docs/synthetic-form.pdf" "$ROOTD/$FIRST")"); ok "fail: the listed bytes outside the package are refused" "$([ "$v" = refused ] && echo 0 || echo 1)" "$v"
v=$(verdict "$(printf '%s\t%s\n' "packages/xfa-engine/fixtures/new-sample.pdf" "$OTHER")"); ok "fail: a new, unlisted PDF in the package is refused" "$([ "$v" = refused ] && echo 0 || echo 1)" "$v"

# S1: secret rows. The lines are built at run time so this file itself never carries a key=value the guard would refuse.
SRC=$(mktemp "${TMPDIR:-/tmp}/pg-secret.XXXXXXXX")
trap 'rm -f "$OTHER" "$SRC"' EXIT
sv() { printf '%s\n' "$1" > "$SRC"; verdict "$(printf '%s\t%s\n' "src/app.module.ts" "$SRC")"; }
K=tok; K="${K}en"; C="SAMPLE_GATEWAY""_PORT"; V="Ab3dE5gH7j""K9mN1pQ3sT"
s1() { local v; v=$(sv "$2"); ok "$1" "$([ "$v" = "$3" ] && echo 0 || echo 1)" "got $v"; }
s1 "S1 pass: a provider key holding a constant name, then a comma" "  { provide: X, $K: $C, optional: true }," clean
s1 "S1 pass: a constant name, then a closing brace" "  { $K: $C }" clean
s1 "S1 pass: a constant name, then a closing parenthesis" "  inject($K= $C)" clean
s1 "S1 pass: a constant name at the end of the line" "  $K: $C" clean
s1 "S1 fail: a 20-character mixed value under the key is refused" "  $K: \"$V\"," refused
s1 "S1 fail: an unquoted mixed value under the key is refused" "  $K=$V," refused
s1 "S1 fail: an upper-case start that turns mixed is refused" "  $K: ABCDEFGHIJKLMNOPq1," refused
s1 "S1 fail: a quoted all-capitals value is not a bare constant, refused" "  $K: \"ABCDEFGHIJKLMNOPQRST\"," refused
A="AKIA""ABCDEFGHIJKLMNOP"
s1 "S1 fail: an all-capitals key with no underscore (an AWS key ID) under the key is refused" "  secret: $A," refused
s1 "S1 fail: a constant on the line does not hide a real secret after it" "  $K: $C, secret: $V" refused

# S2: a read of a named environment variable is a name, not a value (R1.91's j_91.ts).
E="process.env.PLATFORM_STRIPE_TEST""_SECRET_KEY"
M="process.env.someMixed""Name1234"   # built from parts so main's guard never sees the literal (as $E, $A, $V)
s1 "S2 pass: a key read from a named environment variable, then a semicolon" "  const secret = $E;" clean
s1 "S2 pass: the same with a non-null mark" "  const secret = $E!;" clean
s1 "S2 pass: the same with an empty default" "  const secret = $E ?? \"\";" clean
s1 "S2 fail: an environment read does not hide a real secret after it" "  const secret = $E; const token = \"$V\";" refused
s1 "S2 fail: a mixed-case name is not a bare environment read (not masked), refused" "  secret = $M;" refused
s1 "S2 fail: a name with no underscore shaped like an AWS key ID is not a bare environment read, refused" "  secret = process.env.$A;" refused
s1 "S2 fail: a real value with process.env in a string is refused" "  secret: \"process.env.$V\"," refused

# S3 (P-912, founder 4 Dec "Allow those 3 lines"): the FO-3s2 literals pass only at their own paths; the rest of the line
# is still scanned. Lines built from parts so this file never carries a line main's guard would refuse.
P1="ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_fo3s2_google_adapter.ts"
P2="ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/platform/oauth/oauth.ts"
SK="CLIENT_SE""CRET"; sk="client_se""cret"
L1="const CLIENT_ID = \"sample-client-id-fo3s2\", $SK = \"sample-client-secret-fo3s2-0123456789\";"
L2="  $sk: client.clientSecret.reveal(),"
svp() { printf '%s\n' "$2" > "$SRC"; verdict "$(printf '%s\t%s\n' "$1" "$SRC")"; }
s3() { local v; v=$(svp "$2" "$3"); ok "$1" "$([ "$v" = "$4" ] && echo 0 || echo 1)" "got $v"; }
s3 "S3 pass: the FO-3s2 sample value at its test file" "$P1" "$L1" clean
s3 "S3 pass: the reveal() line at oauth.ts" "$P2" "$L2" clean
s3 "S3 fail: the same sample line at another path is refused" "tests/other.ts" "$L1" refused
s3 "S3 fail: the same reveal() line at another path is refused" "api/src/other/oauth.ts" "$L2" refused
s3 "S3 fail: a real secret elsewhere in the allowed test file is refused" "$P1" "  const token = \"$V\";" refused
s3 "S3 fail: a real secret beside the allowed literal is refused" "$P1" "$L1 const token = \"$V\";" refused
s3 "S3 fail: one changed character in the sample value is refused" "$P1" "const $SK = \"sample-client-secret-fo3s2-0123456780\";" refused
s3 "S3 fail: a real secret elsewhere in oauth.ts is refused" "$P2" "  $sk: \"$V\"," refused
# P-918 (founder 5 Dec "Yes, that line in that file only"; FO-6v p2, R1.54): the BoldSign chooser's reference to the
# stored Secret object passes only in choose.ts; built from parts like the rows above.
P3="ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/front-office/signing/choose.ts"
wk="webhookSe""cret"
L3="  return boldSignSigning({ apiKey: boldsign.apiKey, $wk: boldsign.$wk, now: o.now, fetch: o.fetch });"
s3 "S3 pass: the BoldSign chooser line at choose.ts" "$P3" "$L3" clean
s3 "S3 fail: the same chooser line at another path is refused" "api/src/front-office/signing/other.ts" "$L3" refused
s3 "S3 fail: a real secret beside the chooser literal is refused" "$P3" "$L3 const token = \"$V\";" refused
s3 "S3 fail: a value instead of the reference in choose.ts is refused" "$P3" "  $wk: \"$V\"," refused

# P-941 (founder 7 Dec "Yes, allow both (Recommended)"; FO-11 L-11a PR 2, R1.52): Meta's code exchange in meta.adapter.ts and
# the Meta stand-in's Sample app secret in its fixture pass only at their own paths; built from parts like the rows above.
P4="ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/front-office/whatsapp/meta.adapter.ts"
P5="ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/fixtures/fo11-whatsapp/meta-server.ts"
hx="0123456789abcdef""0123456789abcdef"; AS="APP_SE""CRET"
L4="      $sk: this.o.appSecret.reveal(),"
L5="export const $AS = \"$hx\";"
s3 "S3 pass: the Meta code-exchange line at meta.adapter.ts" "$P4" "$L4" clean
s3 "S3 pass: the Sample app secret at the Meta stand-in" "$P5" "$L5" clean
s3 "S3 fail: the Meta code-exchange line at another path is refused" "api/src/front-office/whatsapp/other.ts" "$L4" refused
s3 "S3 fail: the Sample app secret at another path is refused" "tests/fixtures/other/meta-server.ts" "$L5" refused
s3 "S3 fail: a real secret beside the allowed literal in meta.adapter.ts is refused" "$P4" "$L4 const token = \"$V\";" refused
s3 "S3 fail: one changed character in the Sample app secret is refused" "$P5" "export const $AS = \"${hx%f}0\";" refused

# LR-174: any .pem (the org App's private key belongs outside the repository) is refused by path, whatever its contents
# (here plain text, so only the path rule can refuse it); a .md beside it is admitted.
printf 'not a key, only a name\n' > "$SRC"
v=$(verdict "$(printf '%s\t%s\n' "config/expat-ready-lead.private-key.pem" "$SRC")"); ok "LR-174 fail: a .pem file is refused" "$([ "$v" = refused ] && echo 0 || echo 1)" "$v"
v=$(verdict "$(printf '%s\t%s\n' "config/KEY.PEM" "$SRC")"); ok "LR-174 fail: a .PEM in capitals is refused" "$([ "$v" = refused ] && echo 0 || echo 1)" "$v"
v=$(verdict "$(printf '%s\t%s\n' "config/pem-notes.md" "$SRC")"); ok "LR-174 pass: a file that only names pem is admitted" "$([ "$v" = clean ] && echo 0 || echo 1)" "$v"

echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
