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
# through the hook: GitHub state unreadable (LRG_STATE names a directory) -> the dispatch is refused (fail closed)
r=$(printf '%s' "{\"tool_input\":{\"command\":\"$W/zap-baseline.yml/dispatches -f ref=main -F inputs[dry_run]=true\"}}" | LRG_STATE="$d" python3 -I "$g" --hook)
case "$r" in *'"deny"'*) pass=$((pass+1));; *) fail=$((fail+1)); echo "FAIL hook on guard error: $r";; esac
# what C reads from GitHub's runs list: open runs, and green dry runs dispatched from main (title "dry run: true")
cat > "$d/runs.json" <<'J'
{"workflow_runs":[
 {"status":"completed","conclusion":"success","event":"workflow_dispatch","head_branch":"main","head_sha":"s1","display_title":"staging-wall-user dry run: true"},
 {"status":"completed","conclusion":"success","event":"workflow_dispatch","head_branch":"main","head_sha":"s2","display_title":"staging-wall-user dry run: false"},
 {"status":"completed","conclusion":"failure","event":"workflow_dispatch","head_branch":"main","head_sha":"s3","display_title":"staging-wall-user dry run: true"},
 {"status":"completed","conclusion":"success","event":"workflow_dispatch","head_branch":"x","head_sha":"s4","display_title":"staging-wall-user dry run: true"},
 {"status":"completed","conclusion":"success","event":"push","head_branch":"main","head_sha":"s5","display_title":"dry run: true"},
 {"status":"completed","conclusion":"success","event":"workflow_dispatch","head_branch":"main","head_sha":"s6","display_title":"staging-wall-user"},
 {"status":"in_progress","conclusion":null,"event":"workflow_dispatch","head_branch":"main","head_sha":"s7","display_title":"dry run: true"}]}
J
got=$(python3 -I "$g" --runs "$d/runs.json")
if [ "$got" = '[1, ["s1"]]' ]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL runs summary: want [1, [\"s1\"]] got $got"; fi
echo "lane-rest-guard: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
