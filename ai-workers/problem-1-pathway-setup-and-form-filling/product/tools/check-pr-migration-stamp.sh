#!/usr/bin/env bash
# Test of pr-migration-stamp.sh and its pr-rules step (L-PIPE8 P1). A throwaway repository with an "origin": main holds
# one migration; a PR branched then adds a newer one (green); main then gains a newer migration of its own and the same
# PR, unchanged, is refused with its stamp and main's newest both named (the 7 Dec batch failure, now caught on the PR);
# a PR with no migration passes; a head that cannot be read fails closed. Last, pr-rules.yml runs the script on every
# PR event (synchronize and edited included) with the head sha. US$0, no network.
#   bash product/tools/check-pr-migration-stamp.sh      exit 0 when every case passes
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
pass=0; fail=0
ok() { if [ "$2" = 1 ]; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1 — ${3:-}"; fi; }
T=$(mktemp -d "${TMPDIR:-/tmp}/pms.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
S=ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio; M="$S/prisma/migrations"; SC="$S/prisma/schema"
G="$T/repo"; mkdir -p "$G" && cd "$G" && git init -q -b main && git config user.email t@t && git config user.name t
mkdir -p "$SC" "$M/20261207100000_cases__first"
printf 'model RuntimeCase {\n  id String @id\n  @@map("runtime_case")\n}\n' > "$SC/cases.prisma"
echo 'CREATE TABLE "runtime_case" ("id" TEXT);' > "$M/20261207100000_cases__first/migration.sql"
printf 'scopes:\n  source:\n    files:\n      mig-cases:\n        include:\n          - "x"\n' > .mergify.yml
git add -A && git commit -qm main
git clone -q --bare "$G" "$T/origin.git" && git remote add origin "$T/origin.git" && git fetch -q origin
run() { (cd "$G" && ROOT="$G" PMS_NO_FETCH=1 bash "$TOOLS/pr-migration-stamp.sh" "$1" 2>&1); }

# a PR branched from main adds a migration stamped after main's newest
git checkout -q -b pr main; mkdir -p "$M/20261207110000_cases__mine"
echo 'ALTER TABLE "runtime_case" ADD COLUMN "a" TEXT;' > "$M/20261207110000_cases__mine/migration.sql"; git add -A && git commit -qm pr
PR=$(git rev-parse HEAD)
out=$(run "$PR"); r=$?
ok "a PR whose stamp is after main's newest passes (exit 0)" "$([ $r = 0 ] && grep -q '^PASS  migration stamp: each new migration' <<< "$out" && echo 1)" "exit $r: $out"

# main moves on: another PR's migration lands with a newer stamp; this PR is not pushed again
git checkout -q main; mkdir -p "$M/20261207120000_cases__theirs"
echo 'ALTER TABLE "runtime_case" ADD COLUMN "b" TEXT;' > "$M/20261207120000_cases__theirs/migration.sql"; git add -A && git commit -qm theirs
git push -q origin main && git fetch -q origin
out=$(run "$PR"); r=$?
ok "the same PR after main gained a newer migration fails (exit 1) on the PR, not first in a batch" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
ok "... naming its stamp and main's newest" "$(grep -q "its stamp 20261207110000 is not after main's newest migration 20261207120000" <<< "$out" && echo 1)" "$out"
ok "... as a GitHub error line with the exact git mv" "$(grep -q '^::error title=migration stamp (L-PIPE8 P1)::20261207110000_cases__mine: .*Fix: git mv ' <<< "$out" && echo 1)" "$out"

# review N3: the path CI runs, no PMS_NO_FETCH: a depth-2 clone (pr-rules' checkout) unshallows main and fetches the head
# by its sha (the origin allows filters and any sha, as GitHub does), then refuses the same stale stamp
git -C "$T/origin.git" config uploadpack.allowFilter true && git -C "$T/origin.git" config uploadpack.allowAnySHA1InWant true
git -C "$T/origin.git" fetch -q "$G" "${PR}" && git -C "$T/origin.git" update-ref refs/keep/pr "${PR}"   # the sha exists there, on no branch
git clone -q --depth 2 "file://$T/origin.git" "$T/shallow" 2>/dev/null
out=$(cd "$T/shallow" && ROOT="$T/shallow" bash "$TOOLS/pr-migration-stamp.sh" "$PR" 2>&1); r=$?
ok "the real fetch from a depth-2 clone: unshallowed, head fetched by sha, the stale stamp refused (exit 1)" "$([ $r = 1 ] && [ "$(git -C "$T/shallow" rev-parse --is-shallow-repository)" = false ] && grep -q "its stamp 20261207110000 is not after main's newest migration 20261207120000" <<< "$out" && echo 1)" "exit $r: $out"

# a PR with no migration
git checkout -q -b plain origin/main; echo x > README.md; git add -A && git commit -qm plain
out=$(run "$(git rev-parse HEAD)"); r=$?
ok "a PR that adds no migration folder passes (exit 0)" "$([ $r = 0 ] && grep -q 'adds no migration folder' <<< "$out" && echo 1)" "exit $r: $out"

# fails closed
out=$(run "0123456789abcdef0123456789abcdef01234567"); r=$?
ok "a head that is not here fails closed (exit 1)" "$([ $r = 1 ] && grep -q 'fails closed' <<< "$out" && echo 1)" "exit $r: $out"
out=$(run "not-a-sha"); r=$?
ok "a malformed head fails closed (exit 1)" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
out=$(cd "$G" && ROOT="$G" PMS_REMOTE=nowhere bash "$TOOLS/pr-migration-stamp.sh" "$PR" 2>&1); r=$?
ok "a fetch that fails fails closed (exit 1)" "$([ $r = 1 ] && grep -q 'could not fetch' <<< "$out" && echo 1)" "exit $r: $out"

# the wiring: pr-rules.yml runs it on every PR event with the head sha, never behind a records-only skip
W="$ROOTD/.github/workflows/pr-rules.yml"
ok "pr-rules.yml runs on synchronize and edited" "$(grep -qE '^    types: \[.*synchronize.*\]' "$W" && grep -qE '^    types: \[.*edited.*\]' "$W" && echo 1)"
blk=$(awk '/^      - name: .*\(L-PIPE8 P1\)$/{f=1; print; next} f && /^      - /{exit} f' "$W")
ok "pr-rules.yml has the step, on !cancelled(), with the head sha" "$(grep -q 'if: "${{ !cancelled() }}"' <<< "$blk" && grep -q 'HEAD_SHA: "${{ github.event.pull_request.head.sha }}"' <<< "$blk" && grep -q 'bash "$T/pr-migration-stamp.sh" "$HEAD_SHA"' <<< "$blk" && echo 1)" "$blk"
echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
