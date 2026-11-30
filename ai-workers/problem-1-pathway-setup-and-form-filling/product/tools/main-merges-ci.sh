#!/usr/bin/env bash
# P-270 in pr-rules (LR-155 rules-enforce-ci, audit row 32 (c)): builds main-merges.py's input from GitHub without the
# repository's history. For each two-parent commit of the PR: its second parent is a merge of main when GitHub's compare
# <that parent>...<base branch> says "ahead" (main moved past it) or "identical" (it is main's tip); the merge base comes
# from compare <main parent>...<first parent>. Then it fetches just those commits (depth 1, blobs on demand: merge-tree
# reads only the files both sides changed; 0.6 s and 1.2 MB measured 29 Nov) and runs main-merges.py with the body.
# Needs GH_TOKEN, REPO, N, BASE_REF, BODY; run inside the checkout (origin set). Each GitHub call is tried twice. A PR of
# 250 commits or more (GitHub lists no more) cannot be read whole: exit 2. Exit: main-merges.py's (0, 1 a clean merge, 2
# cannot check); any failed call here exits 2 (fails closed). Test: check-main-merges.sh (a stub gh, a file:// origin).
#   bash product/tools/main-merges-ci.sh
set -uo pipefail
T="$(cd "$(dirname "$0")" && pwd)"; W="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/main-merges.$$"; mkdir -p "$W"
die() { echo "Rule P-270: main-merges could not read the PR's merges ($1), so none was checked (fails closed, LR-043). Fix: re-run the check."; exit 2; }
ghr() { gh api "$@" || { sleep 3; gh api "$@"; }; }
n=$(ghr "repos/$REPO/pulls/$N" --jq .commits) || die "PR commit count"
case "$n" in ''|*[!0-9]*) die "PR commit count '$n'";; esac
[ "$n" -lt 250 ] || die "$n commits: GitHub lists at most 250"
ghr --paginate "repos/$REPO/pulls/$N/commits?per_page=100" --jq '.[] | select((.parents | length) == 2) | [.sha, .parents[0].sha, .parents[1].sha] | @tsv' > "$W/merges" || die "commit list"
: > "$W/pairs"
while IFS=$'\t' read -r m p1 p2; do
  [ -n "$m" ] || continue
  st=$(ghr "repos/$REPO/compare/$p2...$BASE_REF?per_page=1" --jq .status) || die "compare ${p2:0:9}"
  case "$st" in ahead|identical) ;; diverged|behind) continue;; *) die "compare ${p2:0:9} status '$st'";; esac   # not main: skip
  mb=$(ghr "repos/$REPO/compare/$p2...$p1?per_page=1" --jq .merge_base_commit.sha) || die "merge base of ${m:0:9}"
  printf '%s %s %s %s\n' "$m" "$p1" "$p2" "$mb" >> "$W/pairs"
done < "$W/merges"
if [ -s "$W/pairs" ]; then
  git config extensions.partialClone origin && git config remote.origin.promisor true && git config remote.origin.partialclonefilter blob:none || die "partial clone set-up"
  # shellcheck disable=SC2046
  git fetch -q --no-tags --depth=1 --filter=blob:none origin $(awk '{print $2; print $3; print $4}' "$W/pairs" | sort -u) || die "fetch"
fi
printf '%s\n' "${BODY:-}" > "$W/body"
python3 -I "$T/main-merges.py" --body "$W/body" < "$W/pairs"
