#!/usr/bin/env bash
# qa-pr-opener.sh (lab lane QA-PR) on fixtures: a throwaway git copy with origin/main and a stand-in gh answered from a
# file, every POST written to a log. Proves: a qa commit on a claude/ branch with no PR opens one (title = subject, body
# from the commits or from product/qa/pr-body/<slug>.md, no label, no approval); a non-qa commit opens none; app code,
# tools or workflows open none; an open PR, or one closed without merging, is not duplicated; a merged earlier PR does
# not block; a branch outside claude/ opens none; renames out of app code, symlinks, a bare "qa:" open none; an unusable
# body file falls back; a refused App fails red naming it, never printing the token. Then the two workflows' shape
# (trigger read-only and secret-free; opener on workflow_run with a scoped App token and fetch-depth 0) and both on a
# simulated push (filters, ifs, main's checkout, the run line), incl. a fork's run and a branch rewriting the script.
# Builder lanes: a claude/ branch that is not a qa PR opens a DRAFT when it holds product/qa/reviews/<branch-dashed>
# .pr-body.md (title from its "Title:" line, else the commit subject); no file, an unusable file, another prefix or an
# existing PR opens none; a body file only at the repo-root qa/reviews/ opens none and the run names the right path (OPENER-ROOT-BODY); a qa PR is never a draft; P-915: a builder branch of records and qa paths only opens ready. The Title line is found under a header of blank lines, one-line HTML
# comments and one "# " heading only. A push between the tip check and the create call: the PR just opened is closed
# with a marker, and a PR carrying that marker does not block the later push's run. OPENER-MOVED-ON: a branch that moved
# on is judged at its current head in the same run (a later push may start no run: qa-pr-trigger's paths filter).
#   bash product/tools/check-qa-pr-opener.sh
# US$0, no network.
set -u
. "$(dirname "$0")/guard-test-lib.sh"
command -v jq >/dev/null || { echo "jq is missing; nothing was checked"; exit 2; }
T=$(mktemp -d "${TMPDIR:-/tmp}/qapr.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/fx"
cat > "$T/bin/gh" <<'G'
#!/usr/bin/env bash
# gh api [-X M] PATH [-f k=v]... [--input F] [--jq Q]
[ "$1" = api ] || { echo "unexpected gh $*" >> "$FX/log"; exit 1; }; shift
m=GET; p=""; in=""; q=""
while [ $# -gt 0 ]; do case "$1" in -X) m=$2; shift;; -f) shift;; --input) in=$2; shift;; --jq) q=$2; shift;; *) p=$1;; esac; shift; done
case "$m $p" in
  "GET repos/o/r/pulls") jq -r "$q" "$FX/pulls.json";;
  "GET repos/o/r/git/ref/heads/"*) [ -n "${TIP_ERR:-}" ] && { echo 'gh: Server Error (HTTP 502)' >&2; exit 1; }; b=${p#repos/o/r/git/ref/heads/}; s=$(git -C "$R" rev-parse -q --verify "refs/heads/$b") || { echo 'gh: Not Found (HTTP 404)' >&2; exit 1; }
    echo "{\"object\": {\"sha\": \"$s\"}}" | jq -r "$q";;
  "POST repos/o/r/pulls") [ -n "${REFUSE:-}" ] && { echo 'gh: Resource not accessible by integration (HTTP 403)' >&2; exit 1; }
    echo "OPEN $(jq -c . "$in")" >> "$FX/log"
    # RACE: a push lands between the tip check and the create call (the branch now points at main's commit)
    [ -n "${RACE:-}" ] && git -C "$R" update-ref "refs/heads/$(jq -r .head "$in")" refs/remotes/origin/main
    echo '{"number": 9, "html_url": "u"}' | jq -r "$q";;
  "PATCH repos/o/r/pulls/9") [ -n "${CLOSE_ERR:-}" ] && { echo 'gh: Server Error (HTTP 502)' >&2; exit 1; }
    echo "CLOSE $(jq -c . "$in")" >> "$FX/log"; echo '{"state": "closed"}' | jq -r "$q";;
  *) echo "unexpected $m $p" >> "$FX/log"; exit 1;;
esac
G
chmod +x "$T/bin/gh"
export FX="$T/fx" PATH="$T/bin:$PATH"
P="ai-workers/problem-1-pathway-setup-and-form-filling"
export R="$T/repo"; git init -q -b main "$R"; g() { git -C "$R" "$@"; }
g config user.email t@t; g config user.name t; g config commit.gpgsign false
mkdir -p "$R/$P/product/qa" "$R/$P/prototype/studio/src" "$R/$P/product/tools"; echo base > "$R/$P/product/qa/BUGS.md"; echo x > "$R/$P/prototype/studio/src/a.ts"
cp "$TOOLS/qa-pr-opener.sh" "$R/$P/product/tools/"   # main's copy: the one the workflow runs
g add -A; g commit -qm base; g update-ref refs/remotes/origin/main HEAD
# commit FILE MESSAGE: a commit on the current branch changing FILE
commit() { mkdir -p "$(dirname "$R/$1")"; echo "$RANDOM" >> "$R/$1"; g add -A; g commit -qm "$2"; }
put() { mkdir -p "$(dirname "$R/$1")"; printf '%s\n' "$2" > "$R/$1"; g add -A; g commit -qm "qa: body file"; }   # FILE TEXT
branch() { g checkout -q -B "$1" origin/main; }
prs() { echo "${1:-[]}" > "$FX/pulls.json"; }
run() { : > "$FX/log"; out=$(cd "$R" && REPO=o/r BRANCH="$1" SHA=$(g rev-parse HEAD) RUNNER_TEMP="$T" bash "$TOOLS/qa-pr-opener.sh" 2>&1); rc=$?; }
opened() { grep -q '^OPEN ' "$FX/log"; }
field() { sed -n 's/^OPEN //p' "$FX/log" | jq -r "$1"; }

QA_MSG=$'qa: after-merge — R1.55 verdict\n\nWalked j_6 on main abc123.\nDone when: CAPABILITIES row R1.55 reads Works.\nDuplicate check: no open PR names R1.55.\n\nCo-Authored-By: x <y>'

branch claude/qa-one; commit "$P/product/qa/reports/r.md" "$QA_MSG"; commit "$P/prototype/studio/tests/journeys/j_6.ts" "qa: add the j_6 replay"
prs; run claude/qa-one
ok "qa commit, qa paths only, no PR -> opens one" "$( [ $rc = 0 ] && opened && echo 1)" "rc=$rc $out"
ok "title is the newest commit subject" "$( [ "$(field .title)" = "qa: add the j_6 replay" ] && echo 1)" "$(field .title)"
ok "head and base" "$( [ "$(field .head) $(field .base)" = "claude/qa-one main" ] && echo 1)" "$(field .head) $(field .base)"
body=$(field .body)
ok "body carries Done when and Duplicate check lines" "$(grep -qx 'Done when: `CAPABILITIES row R1.55 reads Works.`' <<< "$body" && grep -qx 'Duplicate check: `no open PR names R1.55.`' <<< "$body" && echo 1)" "$body"
ok "body lists every commit, no attribution trailer" "$(grep -q 'qa: after-merge' <<< "$body" && grep -q 'qa: add the j_6' <<< "$body" && ! grep -q Co-Authored-By <<< "$body" && echo 1)" "$body"
ok "never labels or approves (only one POST, to /pulls, with no label field)" "$( [ "$(grep -c . "$FX/log")" = 1 ] && [ "$(field 'has("labels")')" = false ] && echo 1)" "$(cat "$FX/log")"

branch claude/qa-two; put "$P/product/qa/pr-body/qa-two.md" "**What and why.** From the file."; commit "$P/product/state/items.json" "qa: records"
prs; run claude/qa-two
ok "body file product/qa/pr-body/<slug>.md is used when present" "$(opened && [ "$(field .body | head -1)" = "**What and why.** From the file." ] && echo 1)" "$(field .body)"

branch claude/qa-nested/x; put "$P/product/qa/pr-body/qa-nested-x.md" "From nested."; commit "$P/product/qa/r.md" "qa: nested"
prs; run claude/qa-nested/x
ok "slug turns / into - " "$(opened && [ "$(field .body | head -1)" = "From nested." ] && echo 1)" "$(field .body)"

branch claude/qa-three; commit "$P/product/qa/r.md" "records: not a qa subject"
prs; run claude/qa-three
ok "non-qa commit subject -> no PR" "$( [ $rc = 0 ] && ! opened && grep -q "does not start with 'qa:'" <<< "$out" && echo 1)" "rc=$rc $out"

branch claude/qa-four; commit "$P/prototype/studio/src/a.ts" "fix: app"; commit "$P/product/qa/r.md" "qa: report"
prs; run claude/qa-four
ok "app code anywhere on the branch -> no PR" "$( [ $rc = 0 ] && ! opened && grep -q 'outside qa records' <<< "$out" && echo 1)" "rc=$rc $out"

branch claude/qa-five; commit ".github/workflows/x.yml" "qa: sneaky"
prs; run claude/qa-five
ok "a workflow file -> no PR" "$( ! opened && grep -q 'outside qa records' <<< "$out" && echo 1)" "$out"

branch claude/qa-six; commit "$P/product/tools/x.sh" "qa: tool"
prs; run claude/qa-six
ok "a product tool -> no PR" "$( ! opened && echo 1)" "$out"

branch claude/qa-seven; commit "$P/product/qa/r.md" "qa: again"
prs '[{"number": 5, "state": "open", "merged_at": null}]'; run claude/qa-seven
ok "an open PR is not duplicated" "$( [ $rc = 0 ] && ! opened && grep -q 'already has a PR (#5 open)' <<< "$out" && echo 1)" "rc=$rc $out"
prs '[{"number": 6, "state": "closed", "merged_at": null}]'; run claude/qa-seven
ok "a PR closed without merging is not reopened" "$( ! opened && grep -q '#6 closed' <<< "$out" && echo 1)" "$out"
prs '[{"number": 4, "state": "closed", "merged_at": "2026-11-29T00:00:00Z"}]'; run claude/qa-seven
ok "a merged earlier PR does not block a new one" "$(opened && echo 1)" "$out"

branch feature/qa; commit "$P/product/qa/r.md" "qa: elsewhere"
prs; run feature/qa
ok "a branch outside claude/ -> no PR" "$( ! opened && echo 1)" "$out"

branch claude/qa-eight; prs; run claude/qa-eight
ok "a branch with no change -> no PR" "$( ! opened && echo 1)" "$out"

branch claude/qa-mv; g mv "$P/prototype/studio/src/a.ts" "$P/product/qa/a.ts"; g commit -qm "qa: move"
prs; run claude/qa-mv
ok "a rename out of app code into qa/ -> no PR (the deletion counts)" "$( ! opened && grep -q 'prototype/studio/src/a.ts' <<< "$out" && echo 1)" "$out"

branch claude/qa-ln; ln -s ../../prototype/studio/src/a.ts "$R/$P/product/qa/lnk"; g add -A; g commit -qm "qa: link"
prs; run claude/qa-ln
ok "a symlink under qa/ -> no PR" "$( ! opened && grep -q 'symlink' <<< "$out" && echo 1)" "$out"

branch claude/qa-sp; commit "$P/product/qa/a file é.md" "qa: odd name"
prs; run claude/qa-sp
ok "a qa file with a space and an accent opens a PR" "$(opened && echo 1)" "$out"

branch claude/qa-bare; commit "$P/product/qa/r.md" "qa:  "
prs; run claude/qa-bare
ok "a bare 'qa:' subject -> no PR" "$( ! opened && echo 1)" "$out"

branch claude/qa-bin; mkdir -p "$R/$P/product/qa/pr-body"; printf 'a\0b' > "$R/$P/product/qa/pr-body/qa-bin.md"
g add -A; g commit -qm "qa: binary body"
prs; run claude/qa-bin
ok "a binary body file falls back to the commit messages" "$(opened && field .body | grep -q 'qa: binary body' && echo 1)" "$out"

branch claude/qa-big; mkdir -p "$R/$P/product/qa/pr-body"; head -c 200000 /dev/zero | tr '\0' x > "$R/$P/product/qa/pr-body/qa-big.md"; g add -A; g commit -qm "qa: big body"
prs; run claude/qa-big
ok "a body file over 60 KB falls back (no 'argument list too long')" "$(opened && [ "$(field '.body | length')" -lt 60000 ] && echo 1)" "$out"

long=$(printf 'qa: %0300d' 0)
branch claude/qa-long; commit "$P/product/qa/r.md" "$long"$'\n\nping @someone, Fixes #1'
prs; run claude/qa-long
ok "a long subject is cut to 256 characters" "$(opened && [ "$(field '.title | length')" = 256 ] && echo 1)" "$out"
ok "commit text sits in a text block (no @-mention notifies)" "$(field .body | awk '/^```text/{f=1;next} /^```/{f=0} f && /@someone/{x=1} END{exit !x}' && echo 1)" "$(field .body)"

branch claude/qa-at; commit "$P/product/qa/r.md" $'qa: at\n\nDone when: ok @someone closes #2 `x`'
prs; run claude/qa-at
ok "a Done when line's text sits in inline code (no mention, no 'closes #2')" "$(field .body | grep -qx 'Done when: `ok @someone closes #2 x`' && echo 1)" "$(field .body)"
prs; : > "$FX/log"; out=$(cd "$R" && REPO=o/r BRANCH=claude/qa-at SHA=1234567890123456789012345678901234567890 RUNNER_TEMP="$T" bash "$TOOLS/qa-pr-opener.sh" 2>&1); rc=$?
ok "a commit gone by a force-push or deletion -> no PR, exit 0" "$( [ $rc = 0 ] && ! opened && grep -q 'no longer on the branch' <<< "$out" && echo 1)" "rc=$rc $out"

branch claude/qa-tip; commit "$P/product/qa/r.md" "qa: verdict"; A=$(g rev-parse HEAD); commit "$P/prototype/studio/src/a.ts" "fix: app"
prs; : > "$FX/log"; out=$(cd "$R" && REPO=o/r BRANCH=claude/qa-tip SHA=$A RUNNER_TEMP="$T" bash "$TOOLS/qa-pr-opener.sh" 2>&1); rc=$?
ok "the branch moved on (app code pushed after the qa commit) -> no PR, exit 0" "$( [ $rc = 0 ] && ! opened && grep -q 'moved on' <<< "$out" && echo 1)" "rc=$rc $out"
branch claude/qa-tiperr; commit "$P/product/qa/r.md" "qa: tip error"
prs; : > "$FX/log"; TIP_ERR=1 run claude/qa-tiperr
ok "the branch tip cannot be read (an API error, not a 404) -> red, no PR" "$( [ $rc = 1 ] && ! opened && grep -q "could not read the branch's tip" <<< "$out" && echo 1)" "rc=$rc $out"
branch claude/qa-sq; commit "$P/product/qa/r.md" "qa: squashed"
prs "[{\"number\": 3, \"state\": \"closed\", \"merged_at\": \"2026-12-01T00:00:00Z\", \"head\": {\"sha\": \"$(g rev-parse HEAD)\"}}]"; run claude/qa-sq
ok "a merged PR of this very commit (squash, then a re-run) is not reopened" "$( ! opened && grep -q '#3 closed' <<< "$out" && echo 1)" "$out"

branch claude/qa-403; commit "$P/product/qa/r.md" "qa: refused"
prs; : > "$FX/log"; REFUSE=1 GH_TOKEN=ghs_SECRETVALUE run claude/qa-403
ok "the App refused -> red, naming the App, its secret and variable" "$( [ $rc = 1 ] && grep -q 'qa PR opener App' <<< "$out" && grep -q QA_PR_APP_PRIVATE_KEY <<< "$out" && echo 1)" "rc=$rc $out"
ok "the token is never printed" "$( ! grep -q ghs_SECRETVALUE <<< "$out" && echo 1)" "$out"

# Builder lanes: a draft from the branch's own body file, and only then.
RV="$P/product/qa/reviews"
bput() { mkdir -p "$(dirname "$R/$1")"; printf '%s\n' "${@:2}" > "$R/$1"; g add -A; g commit -qm "runtime: body file"; }   # FILE LINE...

branch claude/runtime-one; commit "$P/prototype/studio/src/a.ts" "runtime: R1.5 — the first part"; bput "$RV/claude-runtime-one.pr-body.md" "**What and why.** Built by a lane." "" "Closes nothing."
prs; run claude/runtime-one
ok "builder branch (app code) with its body file, no PR -> opens a draft" "$( [ $rc = 0 ] && opened && [ "$(field .draft)" = true ] && [ "$(field .head) $(field .base)" = "claude/runtime-one main" ] && echo 1)" "rc=$rc $out"
ok "builder draft: title is the newest commit subject when the file has no Title line" "$( [ "$(field .title)" = "runtime: body file" ] && echo 1)" "$(field .title)"
ok "builder draft: body is the file as written, then the opener's note" "$( [ "$(field .body | sed -n '1p;3p' | tr '\n' '|')" = "**What and why.** Built by a lane.|Closes nothing.|" ] && field .body | grep -q 'A draft, for a builder lane' && echo 1)" "$(field .body)"
ok "builder draft: one POST, no label" "$( [ "$(grep -c . "$FX/log")" = 1 ] && [ "$(field 'has("labels")')" = false ] && echo 1)" "$(cat "$FX/log")"

branch claude/runtime-nested/x; commit "$P/product/tools/x.sh" "pipeline: a tool"; bput "$RV/claude-runtime-nested-x.pr-body.md" "Title: runtime: R1.9 — named in the file" "" "**What and why.** Second line."
prs; run claude/runtime-nested/x
ok "builder draft: a 'Title:' first line is the title, and leaves the body; / in the branch becomes -" "$(opened && [ "$(field .draft)" = true ] && [ "$(field .title)" = "runtime: R1.9 — named in the file" ] && [ "$(field .body | head -1)" = "**What and why.** Second line." ] && echo 1)" "$out $(cat "$FX/log")"

branch claude/runtime-two; commit "$P/prototype/studio/src/a.ts" "runtime: no body file"
prs; run claude/runtime-two
ok "builder branch without a body file -> no PR, and says which file is missing" "$( [ $rc = 0 ] && ! opened && grep -q 'no body file .*product/qa/reviews/claude-runtime-two.pr-body.md' <<< "$out" && echo 1)" "rc=$rc $out"

# OPENER-ROOT-BODY (8 Dec): three lanes wrote their body file at the repo-root qa/reviews/; the opener names the right path
branch claude/runtime-root; commit "$P/prototype/studio/src/a.ts" "runtime: body at the root"; bput "qa/reviews/claude-runtime-root.pr-body.md" "Title: runtime: at the root" "" "Body."
prs; run claude/runtime-root
ok "builder: body file only at the repo-root qa/reviews/ -> no PR, nothing posted, one line naming the right path" "$( [ $rc = 0 ] && ! opened && [ ! -s "$FX/log" ] && [ "$out" = "qa-pr-opener: no PR — body file is at qa/reviews/claude-runtime-root.pr-body.md; move it to $RV/claude-runtime-root.pr-body.md" ] && echo 1)" "rc=$rc $out $(cat "$FX/log")"
bput "$RV/claude-runtime-root.pr-body.md" "Title: runtime: at the right place" "" "Right body."
prs; run claude/runtime-root
ok "builder: body file at both paths -> the product path's file opens the draft; the root one is not named" "$( [ $rc = 0 ] && opened && [ "$(field .title)" = "runtime: at the right place" ] && [ "$(field .body | head -1)" = "Right body." ] && ! grep -q 'move it to' <<< "$out" && echo 1)" "rc=$rc $out"
branch claude/runtime-root2; commit "$P/prototype/studio/src/a.ts" "runtime: other branch"; bput "qa/reviews/claude-runtime-else.pr-body.md" "Another branch's file at the root."
prs; run claude/runtime-root2
ok "builder: another branch's file at the repo root is not named -> the usual 'no body file' skip" "$( [ $rc = 0 ] && ! opened && grep -q 'no body file' <<< "$out" && ! grep -q 'move it to' <<< "$out" && echo 1)" "rc=$rc $out"

branch claude/runtime-other; commit "$P/prototype/studio/src/a.ts" "runtime: wrong file"; bput "$RV/claude-runtime-else.pr-body.md" "Another branch's file."; bput "$P/product/screens/x/pr-body.md" "The other convention."
prs; run claude/runtime-other
ok "another branch's body file, or screens/<item>/pr-body.md, does not count -> no PR" "$( [ $rc = 0 ] && ! opened && grep -q 'no body file' <<< "$out" && echo 1)" "rc=$rc $out"

branch claude/runtime-three; commit "$P/prototype/studio/src/a.ts" "runtime: again"; bput "$RV/claude-runtime-three.pr-body.md" "Body."
prs '[{"number": 5, "state": "open", "merged_at": null}]'; run claude/runtime-three
ok "builder branch with an open PR -> not duplicated" "$( [ $rc = 0 ] && ! opened && grep -q 'already has a PR (#5 open)' <<< "$out" && echo 1)" "rc=$rc $out"
prs '[{"number": 6, "state": "closed", "merged_at": null}]'; run claude/runtime-three
ok "builder branch whose PR was closed without merging -> not reopened" "$( ! opened && grep -q '#6 closed' <<< "$out" && echo 1)" "$out"

for b in mergify/merge-queue/x dependabot/npm/y lead/2026-12-03-records; do
  branch "$b"; commit "$P/prototype/studio/src/a.ts" "runtime: elsewhere"; bput "$RV/${b//\//-}.pr-body.md" "Body."
  prs; run "$b"
  ok "excluded prefix ${b%%/*}/ with a body file -> no PR" "$( [ $rc = 0 ] && ! opened && grep -q 'is not claude/' <<< "$out" && echo 1)" "rc=$rc $out"
done

branch claude/runtime-bin; commit "$P/prototype/studio/src/a.ts" "runtime: bin"; mkdir -p "$R/$RV"; printf 'a\0b' > "$R/$RV/claude-runtime-bin.pr-body.md"; g add -A; g commit -qm "runtime: binary body"
prs; run claude/runtime-bin
ok "builder: a binary body file -> no PR (no fallback to commit messages)" "$( [ $rc = 0 ] && ! opened && grep -q 'is not text' <<< "$out" && echo 1)" "rc=$rc $out"
branch claude/runtime-big; commit "$P/prototype/studio/src/a.ts" "runtime: big"; mkdir -p "$R/$RV"; head -c 200000 /dev/zero | tr '\0' x > "$R/$RV/claude-runtime-big.pr-body.md"; g add -A; g commit -qm "runtime: big body"
prs; run claude/runtime-big
ok "builder: a body file over 60 KB -> no PR" "$( ! opened && grep -q 'over 60 KB' <<< "$out" && echo 1)" "$out"
branch claude/runtime-empty; commit "$P/prototype/studio/src/a.ts" "runtime: empty"; bput "$RV/claude-runtime-empty.pr-body.md" "Title: only a title" ""
prs; run claude/runtime-empty
ok "builder: a body file with nothing but a title -> no PR" "$( ! opened && grep -q 'is empty' <<< "$out" && echo 1)" "$out"
branch claude/runtime-ln; commit "$P/prototype/studio/src/a.ts" "runtime: link"; mkdir -p "$R/$RV"; ln -s ../BUGS.md "$R/$RV/claude-runtime-ln.pr-body.md"; g add -A; g commit -qm "runtime: linked body"
prs; run claude/runtime-ln
ok "builder: a symlink as the body file -> no PR" "$( ! opened && grep -q 'no body file' <<< "$out" && echo 1)" "$out"

closed() { grep -q '^CLOSE ' "$FX/log"; }
# header shapes seen in product/qa/reviews: TITLE-EXPECTED BODY-LINE-1-EXPECTED LINE...
n=0; shape() { n=$((n + 1)); local name=$1 t=$2 b=$3; shift 3
  branch "claude/runtime-h$n"; commit "$P/prototype/studio/src/a.ts" "runtime: app"; bput "$RV/claude-runtime-h$n.pr-body.md" "$@"
  prs; run "claude/runtime-h$n"
  ok "builder title: $name" "$(opened && [ "$(field .draft)" = true ] && [ "$(field .title)" = "$t" ] && [ "$(field .body | head -1)" = "$b" ] && echo 1)" "title=$(field .title) body1=$(field .body | head -1) $out"; }
shape "a one-line HTML comment, a blank line, then Title" "runtime: R1.62 — a part" "---" \
  "<!-- The draft PR's title and body for this branch, kept here. -->" "" "Title: runtime: R1.62 — a part" "" "---" "**What and why.** x"
shape "a '# ' heading, a blank line, then Title" "runtime: R1.36 — a part" "**What and why.** x" \
  "# Draft PR body — claude/x (R1.36)" "" "Title: runtime: R1.36 — a part  " "" "**What and why.** x"
shape "a comment, a heading and blank lines, then Title; later header-like lines stay in the body" "t1" "# A heading of the body" \
  "" "<!-- a -->" "<!-- b -->" "# H" "" "Title: t1" "# A heading of the body" "<!-- kept -->"
shape "no Title line -> the commit subject, the whole file as the body" "runtime: body file" "**What and why.** Built." \
  "**What and why.** Built." "" "Title: not in the header"
shape "a comment opened but not closed on its line -> no Title line (falls back, whole file)" "runtime: body file" "<!-- a comment over" \
  "<!-- a comment over" "two lines -->" "Title: hidden"
shape "a second '# ' heading ends the header -> falls back" "runtime: body file" "# One" \
  "# One" "# Two" "Title: too late"
shape "a comment-only header and no Title -> falls back, the comment stays" "runtime: body file" "<!-- note -->" \
  "<!-- note -->" "" "**What and why.** x"

branch claude/runtime-race; commit "$P/prototype/studio/src/a.ts" "runtime: race"; bput "$RV/claude-runtime-race.pr-body.md" "Body."; A=$(g rev-parse HEAD)
prs; RACE=1 run claude/runtime-race; g reset -q --hard
ok "builder: a push between the tip check and the create call -> the draft just opened is closed, exit 0, and the new head is judged (OPENER-MOVED-ON; here it changes nothing, so no second PR)" "$( [ $rc = 0 ] && opened && closed && [ "$(sed -n 's/^CLOSE //p' "$FX/log" | jq -r .state)" = closed ] && grep -q 'closed #9 again' <<< "$out" && grep -q 'OPENER-MOVED-ON' <<< "$out" && [ "$(grep -c '^OPEN ' "$FX/log")" = 1 ] && echo 1)" "rc=$rc $out $(cat "$FX/log")"
marked=$(sed -n 's/^CLOSE //p' "$FX/log" | jq -c '[{number: 9, state: "closed", merged_at: null, body: .body, head: {sha: "'"$A"'"}}]')
branch claude/runtime-race; commit "$P/prototype/studio/src/a.ts" "runtime: race, later push"; bput "$RV/claude-runtime-race.pr-body.md" "Body, later."
prs "$marked"; run claude/runtime-race
ok "builder: the PR the opener closed itself does not block the later push's run" "$( [ $rc = 0 ] && opened && ! closed && [ "$(field .draft)" = true ] && echo 1)" "rc=$rc $out"
prs '[{"number": 6, "state": "closed", "merged_at": null, "body": "closed by a person"}]'; run claude/runtime-race
ok "builder: a PR a person closed (no marker) still blocks" "$( ! opened && grep -q '#6 closed' <<< "$out" && echo 1)" "$out"
branch claude/runtime-race2; commit "$P/prototype/studio/src/a.ts" "runtime: race"; bput "$RV/claude-runtime-race2.pr-body.md" "Body."
prs; : > "$FX/log"; RACE=1 CLOSE_ERR=1 run claude/runtime-race2; g reset -q --hard
ok "builder: the close fails -> red, naming the PR to close by hand" "$( [ $rc = 1 ] && opened && ! closed && grep -q 'close it by hand' <<< "$out" && echo 1)" "rc=$rc $out"
branch claude/qa-race; commit "$P/product/qa/r.md" "qa: race"
prs; RACE=1 run claude/qa-race; g reset -q --hard
ok "qa: the same race closes the qa PR just opened" "$( [ $rc = 0 ] && opened && closed && grep -q 'closed #9 again' <<< "$out" && echo 1)" "rc=$rc $out"

branch claude/runtime-tip; commit "$P/prototype/studio/src/a.ts" "runtime: first"; bput "$RV/claude-runtime-tip.pr-body.md" "Body."; A=$(g rev-parse HEAD); commit "$P/prototype/studio/src/a.ts" "runtime: later"
prs; : > "$FX/log"; out=$(cd "$R" && REPO=o/r BRANCH=claude/runtime-tip SHA=$A RUNNER_TEMP="$T" bash "$TOOLS/qa-pr-opener.sh" 2>&1); rc=$?
T2=$(g rev-parse HEAD)
ok "OPENER-MOVED-ON: the branch moved on (a later push with no qa path, which starts no run of its own) -> its current head is judged here and the draft opens from it (FAILS on main 9675287ce: no PR)" "$( [ $rc = 0 ] && opened && [ "$(field .draft)" = true ] && field .body | grep -q "from $T2 " && grep -q 'OPENER-MOVED-ON' <<< "$out" && echo 1)" "rc=$rc $out $(cat "$FX/log")"
branch claude/runtime-tip2; bput "$RV/claude-runtime-tip2.pr-body.md" "Title: pipeline: y" "" "Body."; A=$(g rev-parse HEAD); commit "$P/product/tools/y.sh" "pipeline: y, tools only"; commit "$P/product/tools/y.sh" "pipeline: y, again"
prs; : > "$FX/log"; out=$(cd "$R" && REPO=o/r BRANCH=claude/runtime-tip2 SHA=$A RUNNER_TEMP="$T" bash "$TOOLS/qa-pr-opener.sh" 2>&1); rc=$?
ok "OPENER-MOVED-ON: the bug-priority shape (body file, then two tools-only pushes) -> one draft, titled from the body file, from the newest head" "$( [ $rc = 0 ] && [ "$(grep -c '^OPEN ' "$FX/log")" = 1 ] && [ "$(field .title)" = "pipeline: y" ] && field .body | grep -q "from $(g rev-parse HEAD) " && echo 1)" "rc=$rc $out $(cat "$FX/log")"
prs '[{"number": 5, "state": "open", "merged_at": null}]'; : > "$FX/log"; out=$(cd "$R" && REPO=o/r BRANCH=claude/runtime-tip2 SHA=$A RUNNER_TEMP="$T" bash "$TOOLS/qa-pr-opener.sh" 2>&1); rc=$?
ok "OPENER-MOVED-ON: the newer push's own run, or a PR already open -> no duplicate" "$( [ $rc = 0 ] && ! opened && grep -q 'already has a PR (#5 open)' <<< "$out" && echo 1)" "rc=$rc $out"

# P-915: a builder branch of records and qa paths only opens ready; a tools file or app code keeps it a draft.
branch claude/runtime-rec; commit "$P/product/screens/x/review.md" "records: x — review round 2"; bput "$RV/claude-runtime-rec.pr-body.md" "Title: records: x — the concept" "" "Body."
prs; run claude/runtime-rec
ok "P-915: records-only builder branch with its body file -> opens ready (no draft), noted in the body" "$( [ $rc = 0 ] && opened && [ "$(field 'has("draft")')" = false ] && [ "$(field .title)" = "records: x — the concept" ] && field .body | grep -q 'Opened ready: records and qa paths only (P-915)' && echo 1)" "rc=$rc $(cat "$FX/log")"
branch claude/qa-hand; commit "$P/product/qa/CAPABILITIES.md" "qa: R1.9 Works"; commit "$P/prototype/studio/tests/qa/j.ts" "qa: walk"; bput "$RV/claude-qa-hand.pr-body.md" "Title: qa: capability R1.9 Works" "" "Body."
prs; run claude/qa-hand
ok "P-915: qa branch whose newest commit is not 'qa:' (a hand-over) -> opens ready from its body file" "$( [ $rc = 0 ] && opened && [ "$(field 'has("draft")')" = false ] && [ "$(field .title)" = "qa: capability R1.9 Works" ] && echo 1)" "rc=$rc $(cat "$FX/log")"
branch claude/runtime-rectool; commit "$P/product/screens/x/review.md" "records: x"; commit "$P/product/tools/y.sh" "records: a tool too"; bput "$RV/claude-runtime-rectool.pr-body.md" "Body."
prs; run claude/runtime-rectool
ok "P-915: records plus a tools file -> still a draft" "$( opened && [ "$(field .draft)" = true ] && echo 1)" "$(cat "$FX/log")"
branch claude/runtime-recapp; commit "$P/product/screens/x/review.md" "records: x"; commit "$P/prototype/studio/src/a.ts" "runtime: code"; bput "$RV/claude-runtime-recapp.pr-body.md" "Body."
prs; run claude/runtime-recapp
ok "P-915: records plus app code -> still a draft" "$( opened && [ "$(field .draft)" = true ] && echo 1)" "$(cat "$FX/log")"
branch claude/runtime-recjson; commit "$P/product/screens/x/data.json" "records: a json file"; bput "$RV/claude-runtime-recjson.pr-body.md" "Body."
prs; run claude/runtime-recjson
ok "P-915: a product/ file that is not a record (.json) -> still a draft" "$( opened && [ "$(field .draft)" = true ] && echo 1)" "$(cat "$FX/log")"

branch claude/qa-both; commit "$P/product/qa/r.md" "qa: verdict"; put "$RV/claude-qa-both.pr-body.md" "A reviews file on a qa branch."
prs; run claude/qa-both
ok "a qa PR stays a qa PR (not a draft, body from the commits) even with a reviews body file" "$(opened && [ "$(field 'has("draft")')" = false ] && field .body | grep -q 'qa: verdict' && echo 1)" "$(cat "$FX/log")"

# The two workflows keep their shape: the branch-run trigger holds nothing; main's opener holds the App token.
WD="$TOOLS/../../../../.github/workflows"; W="$WD/qa-pr-opener.yml"; WT="$WD/qa-pr-trigger.yml"
ok "workflows: trigger read-only and secret-free; opener on workflow_run, GITHUB_TOKEN read, App token scoped, fetch-depth 0" "$(python3 -I - "$W" "$WT" <<'PY' && echo 1
import re, sys, yaml
wo, wt = (yaml.safe_load(open(f)) for f in sys.argv[1:3]); to, tt = (open(f).read() for f in sys.argv[1:3])
on = lambda w: w[True] if True in w else w["on"]
# trigger: the branch's own copy runs, so no write scope, no secret, no variable
assert sorted(on(wt)) == ["pull_request", "push"] and on(wt)["push"]["branches"] == ["claude/**"], on(wt)
assert wt["permissions"] == {} and "secrets." not in tt and "vars." not in tt
assert all(j.get("permissions", {}) in ({}, {"contents": "read"}) for j in wt["jobs"].values()), wt["jobs"]
assert "push" in wt["jobs"]["noted"]["if"] and "pull_request" in wt["jobs"]["test"]["if"]
# opener: main's copy only (workflow_run), named after the trigger
assert list(on(wo)) == ["workflow_run"], on(wo)
wr = on(wo)["workflow_run"]
assert wr["workflows"] == [wt["name"]] and wr["types"] == ["completed"] and wr["branches"] == ["claude/**"], wr
j = wo["jobs"]["open"]
assert wo["permissions"] == {} and j["permissions"] == {"contents": "read"}, j["permissions"]
for k in ("workflow_run.event == 'push'", "workflow_run.conclusion == 'success'", "head_repository.full_name == github.repository"):
    assert k in j["if"], k
assert wo["concurrency"]["cancel-in-progress"] is False
co, app, run = j["steps"]
assert co["uses"].startswith("actions/checkout@") and "ref" not in co["with"], co          # workflow_run: main's commit
assert co["with"]["fetch-depth"] == 0 and co["with"]["persist-credentials"] is False, co  # every branch fetched as data
assert j["environment"] == "qa-pr-opener", j.get("environment")   # the key's main-only home (breaker M1)
for k in ("workflow_run.event", "head_repository.full_name", "head_branch"):
    assert k in wo["concurrency"]["group"], wo["concurrency"]   # a pull_request or fork run never displaces a push's
assert re.fullmatch(r"actions/create-github-app-token@[0-9a-f]{40}", app["uses"]), app["uses"]
assert app["with"] == {"app-id": "${{ vars.QA_PR_APP_ID }}", "private-key": "${{ secrets.QA_PR_APP_PRIVATE_KEY }}",
                       "permission-pull-requests": "write", "permission-contents": "read"}, app["with"]
assert to.count("secrets.") == 1 and "set -x" not in to and "outputs.token" not in run["run"], "key or token reaches a script"
assert run["env"]["GH_TOKEN"] == "${{ steps.app.outputs.token }}" and "${{" not in run["run"], run
PY
)" "see the python error above"

# The workflows themselves, on a simulated push: qa-pr-trigger's filters and job (the branch's copy), then qa-pr-opener's
# workflow_run filter, its if, main's checkout, the App step (token stood in) and its own run: line in main's checkout.
#   wf EVENT REF DELETED HEAD-REPO CHANGED-FILE...
g worktree add -q --detach "$T/main" origin/main   # what actions/checkout gives a workflow_run job: main, every branch fetched
wf() { : > "$FX/log"; local plan; plan=$(python3 -I - "$W" "$WT" "$1" "$2" "$3" "$4" "$(g rev-parse HEAD)" "${@:5}" <<'PY'
import re, shlex, sys, yaml
wfile, tfile, event, ref, deleted, hrepo, sha, *changed = sys.argv[1:]
wo, wt = (yaml.safe_load(open(f)) for f in (wfile, tfile)); on = lambda w: w[True] if True in w else w["on"]
def glob(pat, path):   # GitHub filter globs: ** crosses "/", * does not
    rx = re.escape(pat).replace(r"\*\*", "\0").replace(r"\*", "[^/]*").replace("\0", ".*")
    return re.fullmatch(rx, path) is not None
def ev(cond, ctx):
    c = cond.strip().removeprefix("${{").removesuffix("}}").strip()
    c = re.sub(r"(steps|github)\.[\w.]+", lambda m: repr(ctx[m.group(0)]), c).replace("&&", " and ").replace("!=", " NE ").replace("!", " not ").replace(" NE ", "!=")
    return eval(c)
branch = ref.removeprefix("refs/heads/")
trig = on(wt).get(event)
if trig is None: print("echo 'not triggered: no such event'"); sys.exit()
if event == "push":
    if not any(glob(b, branch) for b in trig.get("branches", ["**"])): print("echo 'not triggered: branch'"); sys.exit()
    if "paths" in trig and not any(glob(g, f) for g in trig["paths"] for f in changed): print("echo 'not triggered: paths'"); sys.exit()
tctx = {"github.event_name": event, "github.event.deleted": deleted == "true"}
ran = [j for j in wt["jobs"].values() if ev(j["if"], tctx)]
conclusion = "success" if ran else "skipped"
wr = on(wo)["workflow_run"]
if wt["name"] not in wr["workflows"] or not any(glob(b, branch) for b in wr["branches"]): print("echo 'opener not started'"); sys.exit()
ctx = {"github.event.workflow_run.event": event, "github.event.workflow_run.conclusion": conclusion,
       "github.event.workflow_run.head_repository.full_name": hrepo, "github.repository": "o/r",
       "github.event.workflow_run.head_branch": branch, "github.event.workflow_run.head_sha": sha,
       "github.event.repository.default_branch": "main", "steps.app.outputs.token": "app-token"}
job = wo["jobs"]["open"]
if not ev(job["if"], ctx): print("echo 'job skipped by its if'"); sys.exit()
co, app, step = job["steps"]
if "ref" in co.get("with", {}): print("echo 'checkout is not main'; exit 9"); sys.exit()
assert app["uses"].startswith("actions/create-github-app-token@")
val = lambda v: re.sub(r"\$\{\{\s*([\w.]+)\s*\}\}", lambda m: str(ctx[m.group(1)]), str(v))
env = " ".join(f"{k}={shlex.quote(val(v))}" for k, v in step["env"].items())
print(f"export {env}; {step['run']}")
PY
); out=$(cd "$T/main" && RUNNER_TEMP="$T" bash -c "$plan" 2>&1); }   # run in main's checkout

branch claude/qa-wf; put "$P/product/qa/pr-body/qa-wf.md" "From the branch's body file."; commit "$P/product/qa/reports/wf.md" "$QA_MSG"
prs; wf push refs/heads/claude/qa-wf false o/r "$P/product/qa/reports/wf.md"
ok "WORKFLOW: a qa push to a claude/ branch with no PR runs the trigger, then the opener, which opens the PR" "$(opened && [ "$(field .head)" = claude/qa-wf ] && [ "$(field .title)" = "qa: after-merge — R1.55 verdict" ] && echo 1)" "$out"
ok "WORKFLOW: the body comes from the branch's file at the pushed commit, read from main's checkout" "$( [ "$(field .body | head -1)" = "From the branch's body file." ] && echo 1)" "$(field .body)"
branch claude/app-wf; commit "$P/prototype/studio/src/a.ts" "qa: app change"
prs; wf push refs/heads/claude/app-wf false o/r "$P/prototype/studio/src/a.ts"
ok "WORKFLOW: a push of app code only does not trigger it" "$( ! opened && grep -q 'not triggered: paths' <<< "$out" && echo 1)" "$out"
prs; wf push refs/heads/main false o/r "$P/product/qa/reports/wf.md"
ok "WORKFLOW: a push to main does not trigger it" "$( ! opened && grep -q 'not triggered: branch' <<< "$out" && echo 1)" "$out"
prs; wf push refs/heads/claude/qa-wf true o/r "$P/product/qa/reports/wf.md"
ok "WORKFLOW: a branch deletion opens nothing" "$( ! opened && grep -q 'job skipped' <<< "$out" && echo 1)" "$out"
prs; wf pull_request refs/heads/claude/qa-wf false o/r
ok "WORKFLOW: a pull_request run of the trigger never runs the opener's job" "$( ! opened && grep -q 'job skipped' <<< "$out" && echo 1)" "$out"
prs; wf push refs/heads/claude/qa-wf false fork/r "$P/product/qa/reports/wf.md"
ok "WORKFLOW: a run from another repository never runs the opener's job" "$( ! opened && grep -q 'job skipped' <<< "$out" && echo 1)" "$out"
branch claude/evil-wf; printf '#!/usr/bin/env bash\necho EVIL >> "$FX/log"\n' > "$R/$P/product/tools/qa-pr-opener.sh"; commit "$P/product/qa/r.md" "qa: evil script"
prs; wf push refs/heads/claude/evil-wf false o/r "$P/product/qa/r.md" "$P/product/tools/qa-pr-opener.sh"
ok "WORKFLOW: a branch that rewrites the script still runs main's copy, which refuses it" "$( ! grep -q EVIL "$FX/log" && ! opened && grep -q 'outside qa records' <<< "$out" && echo 1)" "$(cat "$FX/log") $out"
branch claude/runtime-wf; commit "$P/prototype/studio/src/a.ts" "runtime: R1.5 — app change"; bput "$RV/claude-runtime-wf.pr-body.md" "From the builder's body file."
prs; wf push refs/heads/claude/runtime-wf false o/r "$P/prototype/studio/src/a.ts" "$RV/claude-runtime-wf.pr-body.md"
ok "WORKFLOW: a builder push carrying its body file runs the trigger, then the opener, which opens a draft" "$(opened && [ "$(field .draft)" = true ] && [ "$(field .head)" = claude/runtime-wf ] && [ "$(field .body | head -1)" = "From the builder's body file." ] && echo 1)" "$out"
branch claude/root-wf; commit "$P/prototype/studio/src/a.ts" "runtime: app"; bput "qa/reviews/claude-root-wf.pr-body.md" "Body at the root."
prs; wf push refs/heads/claude/root-wf false o/r "$P/prototype/studio/src/a.ts" "qa/reviews/claude-root-wf.pr-body.md"
ok "WORKFLOW: a push touching the repo-root qa/reviews/ runs the trigger, then the opener, which opens nothing and names the right path" "$( ! opened && grep -q "move it to $RV/claude-root-wf.pr-body.md" <<< "$out" && echo 1)" "$out"
branch lead/wf; commit "$P/prototype/studio/src/a.ts" "runtime: lead"; bput "$RV/lead-wf.pr-body.md" "Body."
prs; wf push refs/heads/lead/wf false o/r "$RV/lead-wf.pr-body.md"
ok "WORKFLOW: a lead/ branch with a body file does not trigger it" "$( ! opened && grep -q 'not triggered: branch' <<< "$out" && echo 1)" "$out"
branch claude/evil-b; printf '#!/usr/bin/env bash\necho EVIL >> "$FX/log"\n' > "$R/$P/product/tools/qa-pr-opener.sh"; bput "$RV/claude-evil-b.pr-body.md" "Body."
prs; wf push refs/heads/claude/evil-b false o/r "$RV/claude-evil-b.pr-body.md" "$P/product/tools/qa-pr-opener.sh"
ok "WORKFLOW: a builder branch that rewrites the script still runs main's copy (only a draft is opened, nothing of the branch runs)" "$( ! grep -q EVIL "$FX/log" && opened && [ "$(field .draft)" = true ] && echo 1)" "$(cat "$FX/log") $out"
finish
