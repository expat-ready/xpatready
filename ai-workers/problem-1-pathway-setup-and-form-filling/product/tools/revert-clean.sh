#!/usr/bin/env bash
# PIPE-CLEAN-REVERT (recovery d, 8 Dec): a revert holds only the revert. When a merge turns main red, the fix is a plain
# `git revert` of that merge; nothing else rides inside it (a flaky suite outside it is re-run, not fixed in it).
# pr-rules runs this on every PR event. A PR whose title does not start with "Revert" passes at once, unless its head
# branch is claude/main-green-revert-* (main-revert.sh's, HEAD_REF): that branch merges with no reviewer line (P-1116,
# MAIN-REVERT-AUTO), so it is held to this rule whatever its title, and a hand edit there fails. A "Revert" PR:
#   1. names exactly one merge on main, found in this order: a "This reverts commit <sha>" line in the branch's commit
#      messages (git revert writes it) or the body, else a 7-40 hex sha in the title, else "#N" in the title or a
#      "Reverts owner/repo#N" line in the body (GitHub's Revert button), read as main's "Merge pull request #N from"
#      commit. None, or two different ones: fails ("which merge does it revert?").
#   2. its diff (merge base with main .. head, what GitHub shows) is exactly the inverse of that merge (merge .. merge^1):
#      both diffs are taken with no context lines and no line numbers or blob ids, so a merge reverted after main moved
#      on elsewhere still passes; one extra, missing or changed line, file or mode fails, and the step names the files.
# Fails closed (LR-043): a fetch, a read or a sha that is not here is exit 1, never a pass.
#   TITLE=<pr title> BODY=<pr body> [PR_BASE=<base branch, default main>] [HEAD_REF=<pr head branch>] bash product/tools/revert-clean.sh <pr-head-sha>
# Env (tests): RC_REMOTE (default origin), RC_NO_FETCH=1 (the fixture already holds main and the head).
# Exit 0 clean or not a revert · 1 refused or could not run. Test: check-revert-clean.sh. Reads git only, US$0.
set -uo pipefail
REMOTE="${RC_REMOTE:-origin}"
BASE_REF="${PR_BASE:-main}"   # the PR's base branch (pr-rules passes it); "main" below means this branch
TITLE="${TITLE:-}"; BODY="${BODY:-}"
err() { echo "::error title=clean revert (PIPE-CLEAN-REVERT)::$1"; exit 1; }
auto=""; [[ "${HEAD_REF:-}" == claude/main-green-revert-* ]] && auto=1   # P-1116: main-revert.sh's branch, no reviewer line
case "$TITLE" in
  [Rr]evert[[:space:]]*|[Rr]evert:*|[Rr]evert\"*) ;;
  *) [ -n "$auto" ] || { echo "PASS  clean revert: not a revert PR (the title does not start with \"Revert\")"; exit 0; }
     echo "clean revert: branch ${HEAD_REF} (main-revert.sh's, merges with no reviewer line, P-1116): held to the rule whatever the title";;
esac
head="${1:-}"
[[ "$head" =~ ^[0-9a-f]{7,40}$ ]] || err "want the PR head sha, not '${head}' (fails closed)"
[[ "$BASE_REF" =~ ^[A-Za-z0-9._/-]+$ ]] && [[ "$BASE_REF" != *..* ]] || err "the base branch '${BASE_REF}' is not a plain branch name (fails closed)"
if [ "${RC_NO_FETCH:-0}" != 1 ]; then
  unshallow=""; [ "$(git rev-parse --is-shallow-repository 2>/dev/null)" = true ] && unshallow=--unshallow
  git fetch -q --no-tags --filter=blob:none $unshallow "$REMOTE" "+refs/heads/${BASE_REF}:refs/remotes/${REMOTE}/${BASE_REF}" "$head" \
    || err "could not fetch ${BASE_REF} and the PR head $head (fails closed, LR-043)"
fi
main=$(git rev-parse -q --verify "${REMOTE}/${BASE_REF}^{commit}") || err "no ${REMOTE}/${BASE_REF} (fails closed)"
git cat-file -e "$head^{commit}" 2>/dev/null || err "the PR head $head is not here (fails closed)"
base=$(git merge-base "$main" "$head") || err "no merge base of main and $head (fails closed)"

# 1. which merge
targets=$( { git log --format=%B "$main..$head"; printf '%s\n' "$BODY"; } | grep -oE '^This reverts commit [0-9a-f]{7,40}' | awk '{print $4}')
if [ -z "$targets" ]; then
  targets=$(printf '%s\n' "$TITLE" | grep -oE '(^|[^0-9A-Za-z#/])[0-9a-f]{7,40}([^0-9A-Za-z]|$)' | grep -oE '[0-9a-f]{7,40}' \
    | while IFS= read -r s; do git rev-parse -q --verify "$s^{commit}" 2>/dev/null; done)
fi
if [ -z "$targets" ]; then
  nums=$( { printf '%s\n' "$TITLE" | grep -oE '#[0-9]+'; printf '%s\n' "$BODY" | grep -oE '^Reverts [A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+#[0-9]+' | grep -oE '#[0-9]+$'; } | tr -d '#' | sort -u)
  for n in $nums; do
    m=$(git log --first-parent --format=%H --grep="^Merge pull request #$n from " "$main") || err "could not read main's history (fails closed)"
    [ -n "$m" ] || err "the PR names #$n, but main has no \"Merge pull request #$n from\" commit: name the merge's sha (git revert writes \"This reverts commit <sha>\")"
    targets="$targets"$'\n'"$m"
  done
fi
targets=$(printf '%s\n' "$targets" | grep -v '^$' | while IFS= read -r s; do git rev-parse -q --verify "$s^{commit}" || echo "UNKNOWN:$s"; done | sort -u)
case "$targets" in
  "") err "a \"Revert\" PR must name the merge it reverts (a \"This reverts commit <sha>\" commit line, a sha, or #N in the title); none found";;
  *UNKNOWN:*) err "the merge it names is not on main here: $(grep UNKNOWN <<<"$targets" | sed 's/UNKNOWN://' | tr '\n' ' ')(fails closed)";;
esac
[ "$(wc -l <<<"$targets")" = 1 ] || err "one revert PR reverts one merge; this one names $(wc -l <<<"$targets" | tr -d ' '): $(tr '\n' ' ' <<<"$targets")"
target=$targets
git merge-base --is-ancestor "$target" "$main" || err "${target:0:12} is not on main: only a merge on main is reverted"
git rev-parse -q --verify "$target^1^{commit}" >/dev/null || err "${target:0:12} has no parent to revert to"

# 2. the diff is exactly the inverse. No context, no line numbers, no blob ids: only what each file loses and gains.
norm() { sed -E -e '/^index [0-9a-f]+\.\.[0-9a-f]+/d' -e 's/^@@ -[0-9,]+ \+[0-9,]+ @@.*/@@/'; }
TMPD=$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/rc.XXXXXXXX") || err "no temp dir (fails closed)"; trap 'rm -rf "$TMPD"' EXIT
git -c core.quotePath=false diff --no-renames --binary -U0 --no-color "$target" "$target^1" > "$TMPD/want.raw" || err "git diff of the merge ${target:0:12} failed (fails closed)"
git -c core.quotePath=false diff --no-renames --binary -U0 --no-color "$base" "$head" > "$TMPD/got.raw" || err "git diff of the PR failed (fails closed)"
norm < "$TMPD/want.raw" > "$TMPD/want"; norm < "$TMPD/got.raw" > "$TMPD/got"
subj=$(git log -1 --format=%s "$target")
[ -s "$TMPD/want" ] || err "the merge ${target:0:12} ($subj) changes nothing, so there is nothing to revert"
if cmp -s "$TMPD/want" "$TMPD/got"; then
  echo "PASS  clean revert: the PR is exactly the inverse of ${target:0:12} ($subj), $(git diff --no-renames --name-only "$base" "$head" | wc -l | tr -d ' ') file(s), nothing else"
  exit 0
fi
git diff --no-renames --name-only "$target" "$target^1" | sort > "$TMPD/wf"; git diff --no-renames --name-only "$base" "$head" | sort > "$TMPD/gf"
extra=$(comm -13 "$TMPD/wf" "$TMPD/gf" | head -20 | paste -sd' ' -); missing=$(comm -23 "$TMPD/wf" "$TMPD/gf" | head -20 | paste -sd' ' -)
changed=$(comm -12 "$TMPD/wf" "$TMPD/gf" | while IFS= read -r f; do
  cmp -s <(git diff --no-renames --binary -U0 "$target" "$target^1" -- "$f" | norm) <(git diff --no-renames --binary -U0 "$base" "$head" -- "$f" | norm) || echo "$f"; done | head -20 | paste -sd' ' -)
echo "The PR's diff against the inverse of ${target:0:12} (- the inverse, + the PR; no context):"
diff "$TMPD/want" "$TMPD/got" | head -60
err "${auto:+branch $HEAD_REF (claude/main-green-revert-*, merges with no reviewer, P-1116): }a revert holds only the revert: this PR is not exactly the inverse of ${target:0:12} ($subj).${extra:+ Files not in the merge: $extra.}${missing:+ Files of the merge left out: $missing.}${changed:+ Files that differ from the inverse: $changed.} Fix: a plain git revert -m 1 ${target:0:12}, nothing else; a flaky suite is re-run, a fix goes in its own PR"
