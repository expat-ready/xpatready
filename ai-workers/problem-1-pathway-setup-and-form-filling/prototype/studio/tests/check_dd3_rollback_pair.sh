#!/usr/bin/env bash
# DD-3 (R1.1), review round 4, Important 7: the stack's migration task definition runs MigrateImageDigest, and the deploy
# and every rollback go through tools/rollback.sh, so rollback.sh moves MigrateImageDigest with ImageDigest: to the
# serving image's own "<tag>-migrate" image (deploy.yml pushes both from one build), or to --migrate-digest. A serving
# digest with no -migrate image (built before DD-3) keeps the migrate digest as it is, and says so. A fake `aws` on PATH
# answers the calls and records update-stack's parameters; no AWS call, no network, US$0.
#   bash studio/tests/check_dd3_rollback_pair.sh
set -uo pipefail
STUDIO=$(cd "$(dirname "$0")/.." && pwd)
pass=0; fail=0
ok() { if [ "$2" = 0 ]; then pass=$((pass+1)); echo "PASS  $1"; else fail=$((fail+1)); echo "FAIL  $1${3:+ — $3}"; fi; }
D_NEW="sha256:$(printf 'a%.0s' {1..64})"; M_NEW="sha256:$(printf 'b%.0s' {1..64})"
D_OLD="sha256:$(printf 'c%.0s' {1..64})"; M_OLD="sha256:$(printf 'd%.0s' {1..64})"
D_PRE="sha256:$(printf 'e%.0s' {1..64})"; M_HAND="sha256:$(printf 'f%.0s' {1..64})"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
mkdir "$work/bin"
cat > "$work/bin/aws" <<'FAKE'
#!/usr/bin/env bash
# The fake AWS CLI: images by digest and by tag from $FAKE_IMAGES ("digest tag" lines), the stack's parameters from
# $FAKE_PARAMS ("key value" lines); update-stack's arguments appended to $FAKE_LOG. An image that is not there answers
# as the real CLI does (ImageNotFoundException, exit 254); a call whose arguments hold $FAKE_THROTTLE is throttled.
args="$*"
nf() { echo "An error occurred (ImageNotFoundException) when calling the DescribeImages operation: The image requested does not exist" >&2; exit 254; }
if [ -n "${FAKE_THROTTLE:-}" ] && printf '%s' "$args" | grep -qF -- "$FAKE_THROTTLE"; then
  echo "An error occurred (ThrottlingException) when calling the DescribeImages operation: Rate exceeded" >&2; exit 254; fi
case "$args" in
  *"cloudformation describe-stacks"*"ParameterKey'"*|*"cloudformation describe-stacks"*"Parameters[].ParameterKey"*)
    awk '{print $1}' "$FAKE_PARAMS" | tr '\n' '\t'; echo;;
  *"cloudformation describe-stacks"*"ParameterValue"*)
    k=$(printf '%s' "$args" | sed -E "s/.*ParameterKey=='([^']+)'.*/\1/"); awk -v k="$k" '$1==k{print $2}' "$FAKE_PARAMS";;
  *"cloudformation update-stack"*) echo "$args" >> "$FAKE_LOG";;
  *"cloudformation wait"*) exit 0;;
  *"ecr describe-images"*"imageDigest="*"imageTags"*)
    d=$(printf '%s' "$args" | sed -E 's/.*imageDigest=(sha256:[a-f0-9]{64}).*/\1/'); t=$(awk -v d="$d" '$1==d{printf "%s\t", $2}' "$FAKE_IMAGES"); [ -n "$t" ] || nf; echo "$t";;
  *"ecr describe-images"*"imageDigest="*)
    d=$(printf '%s' "$args" | sed -E 's/.*imageDigest=(sha256:[a-f0-9]{64}).*/\1/'); grep -q "^$d " "$FAKE_IMAGES" || nf; echo "$d";;
  *"ecr describe-images"*"imageTag="*)
    t=$(printf '%s' "$args" | sed -E 's/.*imageTag=([^ ]+).*/\1/'); d=$(awk -v t="$t" '$2==t{print $1}' "$FAKE_IMAGES"); [ -n "$d" ] || nf; echo "$d";;
  *) echo "fake aws: unexpected call: $args" >&2; exit 3;;
esac
FAKE
chmod +x "$work/bin/aws"
printf '%s\n' "$D_NEW git-aaa-r1-1" "$M_NEW git-aaa-r1-1-migrate" "$D_OLD git-bbb-r2-1" "$M_OLD git-bbb-r2-1-migrate" "$D_PRE git-ccc-r3-1" "$M_HAND git-hand-migrate" > "$work/images"
export FAKE_IMAGES="$work/images" FAKE_LOG="$work/log" PATH="$work/bin:$PATH"
run() { # stack params file contents, then rollback.sh's arguments; sets $out, $code, $log
  printf '%s\n' "$1" > "$work/params"; export FAKE_PARAMS="$work/params"; shift; : > "$work/log"
  out=$(bash "$STUDIO/tools/rollback.sh" "$@" --stage staging 2>&1); code=$?; log=$(cat "$work/log"); }
PAIR="OnCallEmail x
AppImageDigestAD604B5A $D_OLD
AppMigrateImageDigest1234ABCD $M_OLD
BootstrapVersion 1"

run "$PAIR" "$D_NEW"
ok "DD-3 pass: a deploy moves the serving digest (exit 0)" "$([ $code = 0 ] && printf '%s' "$log" | grep -q "ParameterKey=AppImageDigestAD604B5A,ParameterValue=$D_NEW"; echo $?)" "$out"
ok "DD-3 pass: the same update moves MigrateImageDigest to the serving image's own -migrate image" "$(printf '%s' "$log" | grep -q "ParameterKey=AppMigrateImageDigest1234ABCD,ParameterValue=$M_NEW"; echo $?)" "$log"
ok "DD-3 pass: every other parameter is kept" "$(printf '%s' "$log" | grep -q "ParameterKey=OnCallEmail,UsePreviousValue=true" && printf '%s' "$log" | grep -q "ParameterKey=BootstrapVersion,UsePreviousValue=true"; echo $?)" "$log"

run "$PAIR" "$D_OLD" --migrate-digest "$M_HAND"
ok "DD-3 pass: --migrate-digest names the migrate digest by hand" "$(printf '%s' "$log" | grep -q "ParameterKey=AppMigrateImageDigest1234ABCD,ParameterValue=$M_HAND"; echo $?)" "$out"

run "$PAIR" "$D_PRE"
ok "DD-3 pass: a serving digest built before DD-3 (no -migrate image) keeps the migrate digest, and says so" "$([ $code = 0 ] && printf '%s' "$log" | grep -q "ParameterKey=AppMigrateImageDigest1234ABCD,UsePreviousValue=true" && printf '%s' "$out" | grep -q "no -migrate image"; echo $?)" "$out"

run "OnCallEmail x
AppImageDigestAD604B5A $D_NEW
AppMigrateImageDigest1234ABCD $M_HAND
BootstrapVersion 1" "$D_NEW"
ok "DD-3 pass: the serving digest already current but the migrate digest not: the pair is still brought in line" "$(printf '%s' "$log" | grep -q "ParameterKey=AppMigrateImageDigest1234ABCD,ParameterValue=$M_NEW"; echo $?)" "$out"

run "OnCallEmail x
AppImageDigestAD604B5A $D_NEW
AppMigrateImageDigest1234ABCD $M_NEW
BootstrapVersion 1" "$D_NEW"
ok "DD-3 pass: both already current: nothing to do, no update" "$([ $code = 0 ] && [ -z "$log" ] && printf '%s' "$out" | grep -q "nothing to do"; echo $?)" "$out"

run "OnCallEmail x
AppImageDigestAD604B5A $D_OLD
BootstrapVersion 1" "$D_NEW"
ok "DD-3 pass: a stack from before DD-3 (no MigrateImageDigest) gets the serving digest alone, as before" "$([ $code = 0 ] && printf '%s' "$log" | grep -q "ParameterValue=$D_NEW" && ! printf '%s' "$log" | grep -q "Migrate"; echo $?)" "$out"

run "$PAIR" "$D_NEW" --migrate-digest "not-a-digest"
ok "DD-3 fail: --migrate-digest that is not a digest is refused (exit 2), no update" "$([ $code = 2 ] && [ -z "$log" ]; echo $?)" "$out"

run "$PAIR" "$D_NEW" --migrate-digest "sha256:$(printf '0%.0s' {1..64})"
ok "DD-3 fail: --migrate-digest not in the stage's repository is refused (exit 1), no update" "$([ $code = 1 ] && [ -z "$log" ]; echo $?)" "$out"

# Review round 5, Important 9: an ECR error is never read as "no -migrate image" (the migrate digest would stay old, silently).
export FAKE_THROTTLE="imageTags"; run "$PAIR" "$D_NEW"
ok "DD-3 fail: the tag lookup throttled: refused (exit 1), no update, the error named" "$([ $code = 1 ] && [ -z "$log" ] && printf '%s' "$out" | grep -q "ThrottlingException"; echo $?)" "$out"
export FAKE_THROTTLE="imageTag=git-aaa-r1-1-migrate"; run "$PAIR" "$D_NEW"
ok "DD-3 fail: the -migrate lookup throttled: refused (exit 1), no update" "$([ $code = 1 ] && [ -z "$log" ]; echo $?)" "$out"
export FAKE_THROTTLE="imageTags"; run "OnCallEmail x
AppImageDigestAD604B5A $D_NEW
AppMigrateImageDigest1234ABCD $M_OLD
BootstrapVersion 1" "$D_NEW"
ok "DD-3 fail: a re-run whose lookup fails never says nothing to do (exit 1)" "$([ $code = 1 ] && ! printf '%s' "$out" | grep -q "nothing to do"; echo $?)" "$out"
unset FAKE_THROTTLE

run "$PAIR" --current
ok "DD-3 pass: --current still prints the serving digest alone (deploy.yml reads it)" "$([ $code = 0 ] && [ "$out" = "$D_OLD" ]; echo $?)" "$out"

echo; echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
