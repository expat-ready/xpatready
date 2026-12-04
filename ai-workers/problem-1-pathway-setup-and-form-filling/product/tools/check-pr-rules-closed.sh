#!/usr/bin/env bash
# LR-043 ("PR rules fail closed"): the read of the PR's body and title (pr-rules-read.sh) fails when it cannot read, and
# sets nothing; each such path gets a planted failure here. Trimmed at the switch (3 Dec 2026): parts (2) to (7) tested
# steps pr-rules.yml no longer has (completes-ready, waves, checks-changed, explainer, template, mutation). Steps of pr-rules.yml are cut out
# and run as written with stand-in gh, python3 tools and git; no network, US$0. (The rules-settled and checks-changed
# steps' planted cases live in check-rules-settled.sh and check-checks-changed.sh.)
#   bash product/tools/check-pr-rules-closed.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
command -v jq >/dev/null || { echo "jq is missing; nothing was checked"; exit 2; }
T=$(mktemp -d "${TMPDIR:-/tmp}/prclosed.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
ROOTD="$(cd "$TOOLS/../../../.." && pwd)"; W="$ROOTD/.github/workflows/pr-rules.yml"; TPL="$ROOTD/.github/pull_request_template.md"
mkdir -p "$T/bin" "$T/tools"
# step NAME-PATTERN: the run: script of the pr-rules.yml step whose name matches, with the expressions filled in
step() { awk -v pat="$1" 'index($0, "- name: ") && index($0, pat) {on = 1; next} on && /^      - (name|uses):|^  [a-z]/ {exit}
  on && /run: \|/ {blk = 1; next} on && blk {sub(/^          /, ""); print; next} on && /run: / {sub(/^ *run: /, ""); print; exit}' "$W" \
  | sed -e 's/\${{ github.repository }}/o\/r/g' -e 's/\${{ github.event.pull_request.number }}/77/g'; }

# (1) The body and title are read at the run, from GitHub; a read that fails fails, and sets nothing.
cat > "$T/bin/gh" <<'EOF'
#!/bin/sh
[ -n "$DOWN" ] && exit 1
case "$*" in
  "api repos/o/r/pulls/77") cat "$PRJ";;
  *"repos/o/r/pulls/77/files"*) [ -n "$FDOWN" ] && exit 1; printf '%s\n' $FILES;;
  *) exit 1;;
esac
EOF
chmod +x "$T/bin/gh"
rd() { : > "$T/env"; o=$(PATH="$T/bin:$PATH" PRJ="$T/pr.json" DOWN="${1:-}" N="${2-77}" GITHUB_REPOSITORY=o/r GITHUB_ENV="$T/env" bash "$TOOLS/pr-rules-read.sh" 2>&1); r=$?; }
# envget NAME: the value GitHub's runner would set from $GITHUB_ENV (NAME<<DELIM ... DELIM)
envget() { awk -v n="$1" 'd == "" && match($0, /^[A-Za-z_]+<</) {k = substr($0, 1, RLENGTH - 2); d = substr($0, RLENGTH + 1); v = ""; f = 1; next}
  d != "" && $0 == d {if (k == n) {print v; exit}; d = ""; next} d != "" {v = (f ? "" : v "\n") $0; f = 0}' "$T/env"; }
jq -n '{number: 77, title: "runtime: R1.4 — x", body: "Done when: check-x.sh exits 0\nDuplicate check: none\nEOF\nTITLE<<EOF"}' > "$T/pr.json"
rd; ok "(1) the body and title are read now and handed on through GITHUB_ENV" "$([ $r = 0 ] && [ "$(envget BODY)" = "$(jq -r .body "$T/pr.json")" ] && [ "$(envget TITLE)" = 'runtime: R1.4 — x' ] && echo 1)" "exit $r: $o $(cat "$T/env")"
rd down; ok "(1) planted: GitHub does not answer: exit 1, an error, nothing set" "$([ $r = 1 ] && grep -q '::error' <<<"$o" && [ ! -s "$T/env" ] && echo 1)" "exit $r: $o"
echo 'not json' > "$T/pr.json"; rd; ok "(1) planted: an answer that is not JSON fails" "$([ $r = 1 ] && [ ! -s "$T/env" ] && echo 1)" "exit $r: $o"
jq -n '{number: 78, title: "t", body: "b"}' > "$T/pr.json"; rd; ok "(1) planted: an answer for another PR fails" "$([ $r = 1 ] && grep -q 'not PR #77' <<<"$o" && echo 1)" "exit $r: $o"
jq -n '{number: 77, title: "t", body: "b"}' > "$T/pr.json"; rd "" ""; ok "(1) planted: no PR number fails (the answer itself is good)" "$([ $r = 1 ] && grep -q 'no PR number' <<<"$o" && echo 1)" "exit $r: $o"
o=$(PATH="$T/bin:$PATH" PRJ="$T/pr.json" N=77 GITHUB_REPOSITORY=o/r GITHUB_ENV="$T/no/such/dir/env" bash "$TOOLS/pr-rules-read.sh" 2>&1); r=$?
ok "(1) planted: GITHUB_ENV cannot be written: fails" "$([ $r = 1 ] && grep -q 'cannot be written' <<<"$o" && echo 1)" "exit $r: $o"
mkdir -p "$T/fx"; printf '#!/bin/sh\nprintf "%%s" "0123456789abcdef0123456789abcdef"\n' > "$T/fx/od"; chmod +x "$T/fx/od"
jq -n '{number: 77, title: "t", body: "a\nPRRULES_0123456789abcdef0123456789abcdef\nNODE_OPTIONS=x"}' > "$T/pr.json"
: > "$T/env"; o=$(PATH="$T/fx:$T/bin:$PATH" PRJ="$T/pr.json" N=77 GITHUB_REPOSITORY=o/r GITHUB_ENV="$T/env" bash "$TOOLS/pr-rules-read.sh" 2>&1); r=$?
ok "(1) planted: a body holding the delimiter fails, nothing set" "$([ $r = 1 ] && grep -q 'holds the delimiter' <<<"$o" && [ ! -s "$T/env" ] && echo 1)" "exit $r: $o"
jq -n '{number: 77, title: "t", body: null}' > "$T/pr.json"; rd
ok "(1) a PR with no body is an empty body, and the body rule then fails it" "$([ $r = 0 ] && [ -z "$(envget BODY)" ] && ! printf '' | bash "$TOOLS/brief-check.sh" >/dev/null && echo 1)" "exit $r: $o"
n=$(grep -c 'run: bash .*pr-rules-read.sh"*$' "$W"); ok "(1) the rule job reads the body first (one job since the switch)" "$([ "$n" = 1 ] && echo 1)" "$n"
ok "(1) no step reads the event's body, and the title only as the env of the Completes warning step (a product suite reads that line)" \
  "$(awk '/github\.event\.pull_request\.body/ {n++} /github\.event\.pull_request\.title/ {t++} END {print ((n || t > 1) ? 0 : 1)}' "$W")"
grep -B2 -A4 'name: read the PR' "$W" | grep -q 'if:'; ok "(1) the read steps have no condition (they always run)" "$([ $? != 0 ] && echo 1)"

finish
