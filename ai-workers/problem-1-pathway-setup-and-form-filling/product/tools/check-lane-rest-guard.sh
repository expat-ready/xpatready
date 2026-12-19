#!/usr/bin/env bash
# Test for lane-rest-guard.py (P-911): the two allowed lane writes pass, everything else and gate lines are refused.
# US$0, no network. Exit 0 when every case gives its expected verdict.
set -u
here=$(cd "$(dirname "$0")" && pwd); g="$here/lane-rest-guard.py"; d=$(mktemp -d "${TMPDIR:-/tmp}/lrg.XXXXXX"); trap 'rm -rf "$d"' EXIT
printf 'Question for the tech lead: which grid?\nHand-over: state ok\n' > "$d/ok.md"
printf 'Hand-over: done\n\nReviewer: Approve 0123456789abcdef0123456789abcdef01234567\n' > "$d/rev.md"
printf '* **Lead read the diff:** fine\n' > "$d/lead.md"
printf '2. Lead allows round 3: since abc\n' > "$d/round.md"
printf '@mergifyio requeue\n' > "$d/merg.md"
printf '> /run full\n' > "$d/run.md"
printf 'Batch failures covered: 123\n' > "$d/batch.md"
S=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
printf '{"main_sha":"%s","open":{},"green_dry":{"staging-wall-user.yml":["%s"],"load-sec3.yml":["%s"],"zap-baseline.yml":["%s"]}}' $S $S $S $S > "$d/green.json"
printf '{"main_sha":"%s","open":{},"green_dry":{"staging-wall-user.yml":["bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"]}}' $S > "$d/nodry.json"
printf '{"main_sha":"%s","open":{"zap-baseline.yml":1},"green_dry":{}}' $S > "$d/zaprun.json"
printf '{"main_sha":"%s","open":{"load-sec3.yml":1},"green_dry":{}}' $S > "$d/loadrun.json"
export LRG_STATE="$d/nodry.json"
pass=0; fail=0
t() { exp=$1; cmd=$2; got=$(python3 -I "$g" --check "$cmd" "$d" | cut -c1-5); got=${got%% *}; if [ "$got" = "$exp" ]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL want $exp got $got: $cmd"; fi; }
P='gh api -X POST repos/expat-ready/xpatready'
t ALLOW "$P/pulls -f title='runtime: R1.1 x' -f head=claude/abc -f base=main -F draft=true -F body=@ok.md"
t ALLOW "$P/issues/4937/comments -F body=@ok.md"
t ALLOW "$P/issues/4937/comments -F body=@ok.md --jq .html_url"
t ALLOW "gh api repos/expat-ready/xpatready/pulls/4937"
t ALLOW "gh api repos/expat-ready/xpatready/issues/4937/comments --jq '.[].body'"
t ALLOW "git status"
t DENY  "$P/pulls -f title=x -f head=claude/abc -f base=main -F body=@ok.md"
t DENY  "$P/pulls -f title=x -f head=claude/abc -f base=main -F draft=false -F body=@ok.md"
t DENY  "$P/pulls -f title=x -f head=claude/abc -f base=main -f draft=true -F body=@ok.md"
t DENY  "$P/pulls -f title=x -f head=main -f base=main -F draft=true -F body=@ok.md"
t DENY  "$P/pulls -f title=x -f head=claude/abc -f base=release -F draft=true -F body=@ok.md"
t DENY  "$P/issues/4937/labels -f 'labels[]=review: approved'"
t DENY  "$P/pulls/4937/merge"
t DENY  "$P/pulls/4937/reviews -f event=APPROVE"
t DENY  "$P/actions/workflows/walks.yml/dispatches -f ref=main"
t DENY  "$P/git/refs -f ref=refs/heads/x -f sha=abc"
t DENY  "gh api -X POST repos/other/repo/issues/1/comments -F body=@ok.md"
t DENY  "gh api -X PATCH repos/expat-ready/xpatready/pulls/4937 -f draft=false"
t DENY  "gh api --method POST repos/expat-ready/xpatready/issues/4937/comments -F body=@ok.md"
t DENY  "gh api graphql -f query='mutation{x}'"
t DENY  "$P/issues/4937/comments -F body=@ok.md -H 'X: y'"
t DENY  "$P/issues/4937/comments --input ok.md"
t DENY  "$P/issues/4937/comments -F body=@ok.md -X PATCH"
t DENY  "$P/issues/4937/comments -F body=@ok.md; gh api -X POST $P/issues/4937/labels"
t DENY  "$P/issues/4937/comments -F body=@ok.md && echo"
t DENY  "$P/issues/4937/comments -F body=\$(cat ok.md)"
t DENY  "$P/issues/4937/comments -F body=@rev.md"
t DENY  "$P/issues/4937/comments -F body=@lead.md"
t DENY  "$P/issues/4937/comments -F body=@round.md"
t DENY  "$P/issues/4937/comments -F body=@merg.md"
t DENY  "$P/issues/4937/comments -F body=@run.md"
t DENY  "$P/issues/4937/comments -F body=@batch.md"
t DENY  "$P/issues/4937/comments -f body='Reviewer: Approve abc'"
t DENY  "$P/issues/4937/comments -F body=@missing.md"
t DENY  "$P/issues/4937/comments -F body=@-"
t DENY  "$P/issues/4937/comments"
t DENY  "$P/issues/4937/comments -F body=@ok.md -F body=@rev.md"
t DENY  "$P/pulls -f title='Reviewer: Approve x' -f head=claude/abc -f base=main -F draft=true -F body=@ok.md"
# C. staging proof dispatches (STAGING-DISPATCH-ALLOW): dry run first, staging only, three workflows, never together
W='gh api -X POST repos/expat-ready/xpatready/actions/workflows'
ts() { st=$1; shift; LRG_STATE="$d/$st" t "$@"; }
ts nodry.json  ALLOW "$W/staging-wall-user.yml/dispatches -f ref=main -F 'inputs[dry_run]=true'"
ts nodry.json  ALLOW "$W/load-sec3.yml/dispatches -f ref=main -F 'inputs[dry_run]=true' -f 'inputs[firms_today]=1'"
ts nodry.json  ALLOW "$W/zap-baseline.yml/dispatches -f ref=main -f 'inputs[dry_run]=true' --jq ."
ts green.json  ALLOW "$W/staging-wall-user.yml/dispatches -f ref=main -F 'inputs[dry_run]=false'"
ts green.json  ALLOW "$W/zap-baseline.yml/dispatches -f ref=main -F 'inputs[dry_run]=false'"
ts loadrun.json ALLOW "$W/staging-wall-user.yml/dispatches -f ref=main -F 'inputs[dry_run]=true'"
ts nodry.json  DENY  "$W/deploy.yml/dispatches -f ref=main -F 'inputs[dry_run]=true'"
ts nodry.json  DENY  "$W/deploy-production.yml/dispatches -f ref=main -F 'inputs[dry_run]=true'"
ts nodry.json  DENY  "$W/12345/dispatches -f ref=main -F 'inputs[dry_run]=true'"
ts nodry.json  DENY  "$W/Staging-Wall-User.yml/dispatches -f ref=main -F 'inputs[dry_run]=true'"
ts nodry.json  DENY  "$W/staging-wall-user.yml/dispatches -f ref=release -F 'inputs[dry_run]=true'"
ts nodry.json  DENY  "$W/staging-wall-user.yml/dispatches -F 'inputs[dry_run]=true'"
ts nodry.json  DENY  "$W/staging-wall-user.yml/dispatches -f ref=main -F 'inputs[dry_run]=true' -f 'inputs[environment]=production'"
ts nodry.json  DENY  "$W/zap-baseline.yml/dispatches -f ref=main -F 'inputs[dry_run]=true' -f 'inputs[target]=https://app.expatready.com'"
ts nodry.json  DENY  "$W/load-sec3.yml/dispatches -f ref=main -F 'inputs[dry_run]=true' -f 'inputs[firms_today]=prod'"
ts nodry.json  DENY  "$W/load-sec3.yml/dispatches -f ref=main -F 'inputs[dry_run]=true' -f 'inputs[firms_today]=0'"
ts nodry.json  DENY  "$W/staging-wall-user.yml/dispatches -f ref=main"
ts nodry.json  DENY  "$W/staging-wall-user.yml/dispatches -f ref=main -F 'inputs[dry_run]=maybe'"
ts nodry.json  DENY  "$W/staging-wall-user.yml/dispatches -f ref=main -F 'inputs[dry_run]=false'"
ts nodry.json  DENY  "$W/load-sec3.yml/dispatches -f ref=main -F 'inputs[dry_run]=false'"
ts zaprun.json DENY  "$W/load-sec3.yml/dispatches -f ref=main -F 'inputs[dry_run]=true'"
ts loadrun.json DENY "$W/zap-baseline.yml/dispatches -f ref=main -F 'inputs[dry_run]=true'"
ts nodry.json  DENY  "$W/staging-wall-user.yml/dispatches -f ref=main -F 'inputs[dry_run]=true' -f sha=abc"
ts nodry.json  DENY  "$W/staging-wall-user.yml/dispatches -f ref=main -F 'inputs[dry_run]=true' -f ref=main"
ts nodry.json  DENY  "$W/staging-wall-user.yml/dispatches -f ref=main -F 'inputs[dry_run]=true'; gh api -X POST $W/deploy.yml/dispatches -f ref=main"
ts missing.json DENY "$W/staging-wall-user.yml/dispatches -f ref=main -F 'inputs[dry_run]=true'"
ts nodry.json  DENY  "$W/staging-wall-user.yml/disable"
ts nodry.json  DENY  "gh api -X POST repos/other/repo/actions/workflows/zap-baseline.yml/dispatches -f ref=main -F 'inputs[dry_run]=true'"
# the refusal names its reason (a production value in an allowed input is refused as production, not only as a bad value)
r=$(LRG_STATE="$d/nodry.json" python3 -I "$g" --check "$W/staging-wall-user.yml/dispatches -f ref=main -F 'inputs[dry_run]=prod-true'" "$d")
case "$r" in *"names production"*) pass=$((pass+1));; *) fail=$((fail+1)); echo "FAIL production reason: $r";; esac
r=$(LRG_STATE="$d/zaprun.json" python3 -I "$g" --check "$W/load-sec3.yml/dispatches -f ref=main -F 'inputs[dry_run]=true'" "$d")
case "$r" in *"never run together"*) pass=$((pass+1));; *) fail=$((fail+1)); echo "FAIL together reason: $r";; esac
# through the hook (LRG_STATE ignored there): a fake gh on PATH that fails, answers bad JSON or is slow -> refused (fail closed)
for k in fail badjson slow; do mkdir -p "$d/gh-$k"; done
printf '#!/bin/sh\necho "HTTP 502" >&2\nexit 1\n' > "$d/gh-fail/gh"
printf '#!/bin/sh\necho "not json"\n' > "$d/gh-badjson/gh"
printf '#!/bin/sh\nsleep 9\necho aaaa\n' > "$d/gh-slow/gh"
chmod +x "$d"/gh-*/gh
hk() { exp=$1; ghdir=$2; cmd=$3; ev=$(python3 -c 'import json,sys;print(json.dumps({"tool_input":{"command":sys.argv[1]},"cwd":sys.argv[2]}))' "$cmd" "$d")
  s0=$(date +%s); r=$(printf '%s' "$ev" | PATH="$ghdir:$PATH" LRG_STATE="$d/green.json" python3 -I "$g" --hook); el=$(( $(date +%s) - s0 ))
  case "$r" in *'"deny"'*) got=DENY;; "") got=ALLOW;; *) got=OTHER;; esac
  if [ "$got" = "$exp" ] && [ "$el" -lt 9 ]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL hook want $exp got $got in ${el}s: $cmd"; fi; }
hk DENY "$d/gh-fail"    "$W/zap-baseline.yml/dispatches -f ref=main -f inputs[dry_run]=true"
hk DENY "$d/gh-badjson" "$W/zap-baseline.yml/dispatches -f ref=main -f inputs[dry_run]=true"
hk DENY "$d/gh-slow"    "$W/zap-baseline.yml/dispatches -f ref=main -f inputs[dry_run]=true"
hk DENY "$d/gh-fail"    "$W/staging-wall-user.yml/dispatches -f ref=main -f inputs[dry_run]=false"
# the read itself refuses (not only the hook's crash wrapper): --check with no LRG_STATE and the failing fake gh
PATH="$d/gh-fail:$PATH" LRG_STATE= t DENY "$W/zap-baseline.yml/dispatches -f ref=main -f inputs[dry_run]=true"
PATH="$d/gh-badjson:$PATH" LRG_STATE= t DENY "$W/zap-baseline.yml/dispatches -f ref=main -f inputs[dry_run]=true"
# the crash wrapper: a comment body that is not UTF-8 makes the guard raise; the hook still refuses
printf 'caf\351\n' > "$d/latin1.md"
hk DENY "$d/gh-fail"    "$P/issues/4937/comments -F body=@latin1.md"
hk ALLOW "$d/gh-fail"   "$P/issues/4937/comments -F body=@ok.md"
# attached flag forms gh also takes (review Important 1): read as the plain ones, so these are writes and refused
ts nodry.json DENY "gh api repos/expat-ready/xpatready/actions/workflows/deploy-production.yml/dispatches -fref=main"
ts nodry.json DENY "gh api repos/expat-ready/xpatready/actions/workflows/deploy.yml/dispatches -Fref=main"
ts nodry.json DENY "gh api repos/expat-ready/xpatready/actions/workflows/deploy.yml/dispatches --field=ref=main"
ts nodry.json DENY "gh api repos/expat-ready/xpatready/actions/workflows/deploy.yml/dispatches --raw-field=ref=main"
ts nodry.json DENY "gh api repos/expat-ready/xpatready/issues/1/labels --input=x.json"
ts nodry.json DENY "gh api -XPOST repos/expat-ready/xpatready/pulls/4937/merge"
ts nodry.json DENY "gh api --method=POST repos/expat-ready/xpatready/pulls/4937/merge"
ts nodry.json DENY "gh api repos/expat-ready/xpatready/actions/workflows/deploy.yml/dispatches -ifref=main"
ts nodry.json DENY "$W/staging-wall-user.yml/dispatches -fref=release -f 'inputs[dry_run]=true'"
ts nodry.json ALLOW "$W/staging-wall-user.yml/dispatches -fref=main '-finputs[dry_run]=true'"
ts nodry.json ALLOW "gh api repos/expat-ready/xpatready/pulls/4937 --jq=.title"
# other commands' flags in a read are not gh's (17 Dec: `| head -30`, `; grep -rn` refused ordinary reads); a second gh api is still checked
ts nodry.json ALLOW "gh api repos/expat-ready/xpatready/pulls/4937 --jq .title | head -30"
ts nodry.json ALLOW "gh api repos/expat-ready/xpatready/pulls/4937 --jq .title; grep -rn x .github && tail -20 y"
ts nodry.json DENY "gh api repos/expat-ready/xpatready/pulls/4937 | head -30; gh api repos/expat-ready/xpatready/actions/workflows/deploy.yml/dispatches -ifref=main"
ts nodry.json DENY "gh api repos/expat-ready/xpatready/pulls/4937 && gh api repos/expat-ready/xpatready/pulls/1/merge -iXPUT"
ts nodry.json DENY "gh api repos/expat-ready/xpatready/pulls/4937 | xargs gh api repos/expat-ready/xpatready/actions/workflows/deploy.yml/dispatches -ifref=main"
# gh hidden behind backticks, a path, a variable, $(which gh) or a newline: every word checked (fresh review Important 1, 8e3d8cf750)
R=repos/expat-ready/xpatready
ts nodry.json DENY "gh api $R/pulls/1 | cat \`gh api -iXPUT $R/pulls/1/merge\`"
ts nodry.json DENY "gh api $R/pulls/1 | /usr/bin/gh api -iXPUT $R/pulls/1/merge"
ts nodry.json DENY "gh api $R/pulls/1 | xargs /usr/bin/gh api -iXPUT $R/pulls/1/merge"
ts nodry.json DENY "gh api $R/pulls/1; G=gh; \$G api -iXPUT $R/pulls/1/merge"
ts nodry.json DENY "gh api $R/pulls/1; \"\$(which gh)\" api -iXPUT $R/pulls/1/merge"
ts nodry.json DENY "gh api $R/pulls/1"$'\n'"gh api -iXPUT $R/pulls/1/merge"
ts nodry.json DENY "gh api $R/pulls/1 | cat \`/usr/bin/gh api $R/actions/workflows/deploy-production.yml/dispatches -ifref=main\`"
ts nodry.json ALLOW "gh api $R/pulls/1 --jq .title | jq -r .x | sort -u | head -5"
# a quoted flag, or gh under another name (fresh review round 2 on 6e4816b712): still refused
ts nodry.json DENY "gh api $R/pulls/1 | cat \`gh api '-iXPUT' $R/pulls/1/merge\`"
ts nodry.json DENY "gh api $R/pulls/1 | cat \$(gh api \"-iXPUT\" $R/pulls/1/merge)"
ts nodry.json DENY "gh api $R/pulls/1 && \$(which gh) api '-ifref=main' $R/actions/workflows/deploy-production.yml/dispatches"
ts nodry.json DENY "gh api $R/pulls/1; ln -sf /usr/bin/gh ./g; ./g api -iXPUT $R/pulls/1/merge"
ts nodry.json DENY "gh api $R/pulls/1; cp /usr/bin/gh /tmp/x; /tmp/x api -iXPUT $R/pulls/1/merge"
ts nodry.json DENY "gh api $R/pulls/1; gh.exe api -iXPUT $R/pulls/1/merge"
ts nodry.json ALLOW "gh api $R/pulls/1 --jq .title | head -n 30"
ts nodry.json ALLOW "gh api $R/pulls/1 -q.title | jq '\$x'"
# what C reads from GitHub's runs list: open runs, and green dry runs dispatched from main (title "dry run: true")
cat > "$d/runs.json" <<'J'
{"workflow_runs":[
 {"status":"completed","conclusion":"success","event":"workflow_dispatch","head_branch":"main","head_sha":"s1","display_title":"staging-wall-user dry run: true"},
 {"status":"completed","conclusion":"success","event":"workflow_dispatch","head_branch":"main","head_sha":"s2","display_title":"staging-wall-user dry run: false"},
 {"status":"completed","conclusion":"failure","event":"workflow_dispatch","head_branch":"main","head_sha":"s3","display_title":"staging-wall-user dry run: true"},
 {"status":"completed","conclusion":"success","event":"workflow_dispatch","head_branch":"x","head_sha":"s4","display_title":"staging-wall-user dry run: true"},
 {"status":"completed","conclusion":"success","event":"push","head_branch":"main","head_sha":"s5","display_title":"dry run: true"},
 {"status":"completed","conclusion":"success","event":"workflow_dispatch","head_branch":"main","head_sha":"s6","display_title":"staging-wall-user"},
 {"status":"in_progress","conclusion":null,"event":"workflow_dispatch","head_branch":"main","head_sha":"s7","display_title":"dry run: true"},
 {"status":"queued","conclusion":null,"event":"workflow_dispatch","head_branch":"main","head_sha":"s8","display_title":"dry run: true"},
 {"status":"waiting","conclusion":null,"event":"workflow_dispatch","head_branch":"main","head_sha":"s9","display_title":"dry run: true"}]}
J
got=$(python3 -I "$g" --runs "$d/runs.json")
if [ "$got" = '[3, ["s1"]]' ]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL runs summary: want [3, [\"s1\"]] got $got"; fi
echo "lane-rest-guard: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
