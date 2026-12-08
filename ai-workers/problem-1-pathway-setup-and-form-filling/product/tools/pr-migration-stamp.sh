#!/usr/bin/env bash
# L-PIPE8 P1 (Lead 56 brief, 8 Dec; 3 of the 9 failed merge batches of 7 Dec 15:36Z-19:11Z were migration stamps): a
# migration folder a PR adds must carry a stamp newer than TODAY's main's newest, checked by pr-rules on every push and
# every title or body edit, so a stale stamp is refused on the PR, not first in a merge batch. ci.yml's job "fast" runs
# the same check, but against the main its job "kind" pinned, and a green ci can be reused for the same tree (mode
# "same"); this step fetches main as it is when it runs.
#   bash product/tools/pr-migration-stamp.sh <pr-head-sha>
# Fetches origin main and the head (tree and commits; blobs on demand), then runs migration-slots.py check
# origin/main..<head> (a PR: after main's newest migration of any area; the REFUSED line names the stamp and gives the
# exact git mv). A PR that adds no migration folder passes in a second. Fails closed (LR-043): a fetch or read that
# fails is exit 1, never a pass.
# Env (tests): PMS_REMOTE (default origin), PMS_NO_FETCH=1 (the fixture already holds both).
# Exit 0 clean · 1 refused or could not run. Test: check-pr-migration-stamp.sh. Reads git only, US$0.
set -uo pipefail
TOOLS="$(cd "$(dirname "$0")" && pwd)"
REMOTE="${PMS_REMOTE:-origin}"
MIGS="ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/prisma/migrations/"
head="${1:-}"
[[ "$head" =~ ^[0-9a-f]{7,40}$ ]] || { echo "::error title=migration stamp::want the PR head sha, not '${head}'"; exit 1; }
if [ "${PMS_NO_FETCH:-0}" != 1 ]; then
  # a shallow checkout (pr-rules: fetch-depth 2) has no merge base: unshallow main and the head, trees only
  unshallow=""; [ "$(git rev-parse --is-shallow-repository 2>/dev/null)" = true ] && unshallow=--unshallow
  git fetch -q --no-tags --filter=blob:none $unshallow "$REMOTE" "+refs/heads/main:refs/remotes/$REMOTE/main" "$head" \
    || { echo "::error title=migration stamp::could not fetch today's main and the PR head $head (fails closed, LR-043)"; exit 1; }
fi
main=$(git rev-parse -q --verify "$REMOTE/main^{commit}") || { echo "::error title=migration stamp::no $REMOTE/main (fails closed)"; exit 1; }
git cat-file -e "$head^{commit}" 2>/dev/null || { echo "::error title=migration stamp::the PR head $head is not here (fails closed)"; exit 1; }
added=$(git -c core.quotePath=false diff --no-renames --name-only --diff-filter=A "$main...$head" -- "$MIGS") \
  || { echo "::error title=migration stamp::git diff $main...$head failed (fails closed)"; exit 1; }
if [ -z "$added" ]; then echo "PASS  migration stamp: the PR adds no migration folder (main ${main:0:12})"; exit 0; fi
out=$(python3 -I "$TOOLS/migration-slots.py" check "$main..$head" 2>&1); rc=$?
echo "$out"
case "$rc" in
  0) echo "PASS  migration stamp: each new migration is after today's main ${main:0:12}'s newest"; exit 0;;
  1) grep '^REFUSED' <<<"$out" | while IFS= read -r l; do echo "::error title=migration stamp (L-PIPE8 P1)::${l#REFUSED  }"; done; exit 1;;
  *) echo "::error title=migration stamp::migration-slots.py could not run (exit $rc; fails closed)"; exit 1;;
esac
