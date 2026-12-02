#!/usr/bin/env bash
# Queue gate (B194, founder 16 Nov: "concretely fix this problem"; P-502, P-610). Two jobs before a PR joins the queue,
# run by .github/workflows/queue-gate.yml (main's copy; the PR's code is never checked out or run):
#   label  — puts `review: approved` on once (a) a PR comment line "Reviewer: Approve <the head's full 40-hex SHA>" is
#            by the repository owner's account or a login in REVIEWERS (space-separated; the repository variable, so no
#            name sits in a file), author association OWNER, MEMBER or COLLABORATOR, and it is the last "Reviewer:"
#            line naming that head (a later "Changes needed" on it wins); (b) the check "ci" on that head is green; (b2) the
#            check "pr-suites" (pr-suites.yml's job, the PR's affected suites; P-822) is "success" on that exact head, from
#            pr-suites.yml's own pull_request run: missing, pending, skipped, neutral, cancelled or red all refuse (a PR
#            whose plan picks no suite gets "success" from that job, so "skipped" is never needed; a head whose only run
#            predates that job counts when its job "parts" was skipped, noparts below, OS-82; SUITES_GATE below
#            blocks on landing: the founder's ruling of 25 Nov 11:3x IST waives P-717 (b)'s 24 h warn for it); (c) no changed path
#            matches lead-read-paths.txt (.github/, .mergify.yml, the guards, schema, migrations, money,
#            permissions; a screenshot, an image or .txt under product/, or a records-only PR sets off only the guard
#            lines, never money or permissions: B206 part 3).
#            P-823 (founder, 25 Nov): only the "read first" paths refuse (workflows, the guards, permissions, and a
#            destructive migration or schema change, judged on the PR's patch: destructive()); money, additive
#            migrations and public routes are labelled as any other and owe the Lead's read after (afterlabel() before the label, afterline() after it:
#            "Lead after-read owed: ..." and the label after-read: money / other; after-read-owed.sh lists them).
#            No more waiting for a sleeping lane to wake and label. A refusal is commented only when the Approve comment
#            itself started the run. label-sweep.sh keeps a github-actions[bot] label only when `eligible` passes.
#            P-893 (founder A578, 2 Dec): on a records-only or tooling PR, claude[bot]'s GitHub review APPROVED on the exact
#            head (claude-approve.sh) counts as (a) when no verdict of the owner's account or a known reviewer is about the
#            head; never for app code. Such a PR also gets the commit status "claude-approve" (claudestatus, on every label
#            pass and in the sweep), which .mergify.yml's records and pipeline queues take in place of the label.
#   fresh  — the commit status "queue-fresh" that Mergify's product queue needs for a PR touching prototype/
#            (.mergify.yml). Measured in design/merge-queue-causes-2026-11-16.md: when main merged a PR touching one of
#            the same app files, or both add migrations, after this PR's green ci started, the PR failed in the queue 35%
#            of the time (60% for two migrations), against 17% otherwise; plain age does not predict it. Such a PR gets
#            "failure" and, when labelled, its ci run is re-run (a re-run tests today's main, D6; this script never
#            cancels a run, P-371; the head is read again first, since a re-run of an older head would supersede the
#            newer head's ci, SPD-2 item 5); the re-run's green sets "success". A queued PR is left success: its batch is built on today's main.
#            After 3 attempts it is success (the batch checks it). An unlabelled PR is "pending": the verdict is made
#            when the label goes on (label() decides it before labelling; a person's label starts a run), so a label
#            never meets an old success (review M2). Every 30 minutes the labelled PRs are judged again (a refused re-run), or by hand (workflow_dispatch).
#   full run — CI-PRE (P-731), narrowed by P-743 (founder 19 Nov 23:5x IST: no full run on every PR, P-733 (4)): only a
#            PR that a failed merge batch held (held(): the newest ended mergify[bot] batch PR naming it ended failure)
#            needs one green full run on the head before the label; any other PR needs none (every batch runs every
#            suite, P-651). The full run:
#            a run of main's ci.yml by workflow_dispatch (comment-run.yml's "/run full"), named "full-run PR #<n> <head>"
#            by its own inputs, on a commit of main's first-parent chain (so its jobs were main's, not a PR's), ended success. A red
#            or missing one refuses the label and names the failing parts (the run's failed jobs) and the batch run that
#            asked for it. A records-only PR
#            (records-only.sh, main's one definition) is exempt. FULL_RUN_FROM is no longer read (B206 part 2).
#            The full run starts by itself (start; B206 part 2, P-751): when Mergify puts "dequeued" on a PR a failed batch
#            held (its `review: approved` comes off first, so a fix rejoins only through the label, which asks the full run
#            and the covered line), and when a reviewer approves a new head of such a PR.
#            After a failed merge batch (a mergify[bot] batch PR naming this PR whose ci ended failure; the newest one),
#            the label goes on again only when a PR comment line by someone with write access,
#            "Batch failures covered: <that run's id>: <part>, <part>", names every failed job of that run.
#            OS-05 (Lead 3, 27 Nov): or, from run data, every failed part of that run passed in a green full run on the
#            PR's head; the gate then writes that line itself (autocover). A person writes it only for a part still red.
#   proof  — for label-guard.sh: exit 0 when the full-run rule holds for one of HEADS (the head, back to its approved
#            commit) and, with RELABEL=1 (the label was just put on) or on a PR carrying "dequeued", the batch rule too;
#            with RELABEL=1, pr-suites green on the head too (P-822: a person's label as the gate's own);
#            exit 1 and the reason if not.
#   start  — the full run on the PR's head when a failed batch held it, the head is this repository's, open, not a draft,
#            based on main, its ci not red, approved, and no full run is on it yet; a comment says so. Never a cancel (P-371).
#   ready  — A567 (Lead 19, 2 Dec): marks a draft ready (GraphQL, READY_TOKEN: queue-gate.yml's App token) once the
#            reviewer's Approve names its head; `label` hands such drafts over in READY_LIST. The Approve may also be the
#            line a reviewer committed on review/<PR> (A552; review-branch.sh), here and in label-guard.sh. `event` on
#            schedule/workflow_dispatch also sweeps open unlabelled drafts and PRs with a review/<PR> branch (sweep()).
#   eligible — exit 0 when `label` would label this PR now (the label aside); used by label-sweep.sh.
#   event  — reads GITHUB_EVENT_NAME / GITHUB_EVENT_PATH and runs the above for the PR(s) concerned.
# Env: GH_TOKEN, REPO (owner/name), PR (label, fresh, eligible, proof, start); REVIEWERS; QG_POLL (start: tries to see its run listed, default 10); HEADS, RELABEL (proof); LABELED_AT (eligible); API (default https://api.github.com);
# MAIN_REF (default origin/main; a git copy holding main's history). Exit 0 judged; 1 refused (eligible); 2 error; 3 (eligible)
# the full runs or the merge batches could not be read inside the full-run rule (label-sweep.sh keeps the label, tries again).
# Test: check-queue-gate.sh.
set -uo pipefail
API="${API:-https://api.github.com}"; MAIN_REF="${MAIN_REF:-origin/main}"; LABEL="review: approved"; CTX="queue-fresh"
HERE=$(cd "$(dirname "$0")" && pwd)
for v in GH_TOKEN REPO; do [ -n "${!v:-}" ] || { echo "queue-gate: $v is not set"; exit 2; }; done
H=$(mktemp); trap 'rm -f "$H" "$H.v" "$H.p" "$H.f" "$H.m" "$H.hard" "$H.soft" "$H.fj" "$H".k.*' EXIT; chmod 600 "$H"   # the token in a file, not on curl's command line (seen by ps)
printf 'Authorization: Bearer %s\nAccept: application/vnd.github+json\n' "$GH_TOKEN" > "$H"
api() { curl -sS --fail-with-body -H @"$H" "$@"; }
pages() { local p=1 all='[]' one sep='?'; case "$1" in *\?*) sep='&';; esac
  while [ "$p" -le 30 ]; do one=$(api "$API/$1${sep}per_page=100&page=$p") || return 1
    all=$(jq -s '.[0] + .[1]' <(echo "$all") <(echo "$one")); [ "$(echo "$one" | jq length)" -lt 100 ] && break; p=$((p + 1))
  done; echo "$all"; }
OWNER="${REPO%%/*}"
CODE='/prototype/'; DOCS='\.(md|txt|png|jpe?g|gif|webp|svg|pdf)$'; MIG='/prisma/migrations/'

load() {  # PR → pr, head, files, labels
  pr=$(api "$API/repos/$REPO/pulls/$PR") || { echo "#$PR: cannot read the PR"; return 2; }
  head=$(echo "$pr" | jq -r .head.sha); labels=$(echo "$pr" | jq -r '[.labels[].name] | join("\n")')
  # A renamed file counts under both names (Devin on #1861): a later main change to the old path still overlaps.
  pages "repos/$REPO/pulls/$PR/files" > "$H.fj" && files=$(jq -r '.[] | .filename, (.previous_filename // empty)' "$H.fj") || { echo "#$PR: cannot read its files"; return 2; }; }
has() { grep -qxF "$1" <<< "$labels"; }
ci() {  # the check "ci" on $head → ci_state (success|pending|failure), run_id, run_started, run_attempt, run_status
  local c; c=$(api "$API/repos/$REPO/commits/$head/check-runs?check_name=ci&per_page=100") || { ci_state=failure; return; }
  c=$(echo "$c" | jq -c '[.check_runs[] | select(.app.slug == "github-actions")] | sort_by(.started_at) | last // empty')
  [ -n "$c" ] || { ci_state=pending; return; }
  case "$(echo "$c" | jq -r '.status + " " + (.conclusion // "")')" in "completed success") ci_state=success;; completed*) ci_state=failure;; *) ci_state=pending;; esac
  run_id=$(echo "$c" | jq -r '.details_url // ""' | sed -n 's|.*/actions/runs/\([0-9]*\).*|\1|p')
  local r; r=$(api "$API/repos/$REPO/actions/runs/$run_id" 2>/dev/null) || r='{}'
  run_started=$(echo "$r" | jq -r '.run_started_at // empty'); run_attempt=$(echo "$r" | jq -r '.run_attempt // 1'); run_status=$(echo "$r" | jq -r '.status // ""'); }

# --- P-822 (founder, 25 Nov ~08:1x IST): "`pr-suites` (the PR's affected suites) becomes required before the label".
# It blocks on landing (founder's ruling, 25 Nov ~11:3x IST, relayed by the tech lead on #3632: "blocks on landing, with no
# 24 h warn period: P-717 (b) is waived for this check"). warn stays only as the kill switch; the one line the
# Lead changes to make it block (QG_SUITES_GATE: the test's stand-in only; queue-gate.yml never sets it):
SUITES_GATE="${QG_SUITES_GATE:-block}"   # block | warn (the kill switch; any other value blocks)
suites() {  # a commit → suites_state (success | missing | pending | <the conclusion> | unread), suites_why. The newest
  # check run "pr-suites" on it decides, counted only when it is pr-suites.yml's own pull_request run of THIS PR, based on
  # main, on this very commit, the check run in that run's own check suite, and the run itself ended success (breaker
  # M1: a check run made by another workflow's token, pointing at a real run, or a run of a PR into a side branch whose
  # pr-suites.yml is that branch's, never counts; a job of that name in another workflow needs a .github/ change anyway).
  local s=$1 c rid r st co url cs ok; suites_state=missing; suites_why="no pr-suites run of pr-suites.yml on it yet"; suites_inflight=""
  c=$(api "$API/repos/$REPO/commits/$s/check-runs?check_name=pr-suites&filter=latest&per_page=100") || { suites_state=unread; suites_why="its check runs cannot be read"; return; }
  while IFS=$'\t' read -r st co url cs; do
    rid=$(sed -n 's|.*/actions/runs/\([0-9]*\).*|\1|p' <<< "$url"); [[ "$rid" =~ ^[0-9]+$ && "$cs" =~ ^[0-9]+$ ]] || continue
    r=$(api "$API/repos/$REPO/actions/runs/$rid" 2>/dev/null) || { suites_state=unread; suites_why="the pr-suites run $rid cannot be read"; return; }
    ok=$(jq -r --arg s "$s" --argjson n "$PR" --argjson cs "$cs" '((.path // "") | split("@")[0]) == ".github/workflows/pr-suites.yml" and .event == "pull_request"
      and .head_sha == $s and .check_suite_id == $cs and any(.pull_requests[]?; .number == $n and .base.ref == "main")' <<< "$r" 2>/dev/null)
    [ "$ok" = true ] || continue
    if [ "$st $co" = "completed success" ]; then
      [ "$(jq -r '.status + " " + (.conclusion // "")' <<< "$r")" = "completed success" ] && { suites_state=success; suites_why="green on ${s:0:9}"; return; }
      suites_state=pending; suites_why="its run $rid has not ended green ($url)"; return; fi
    [ "$st" = completed ] && suites_state=$co || suites_state=pending; suites_why="$suites_state on ${s:0:9} ($url)"
    [ "$suites_state" = skipped ] && break   # LR-169: a draft's skipped run decides only if no later run of this head is on its way (below)
    return   # the newest decides (breaker m2)
  done < <(jq -r '[.check_runs[]? | select(.app.slug == "github-actions")] | sort_by(.started_at) | reverse | .[] | [.status, (.conclusion // "none"), (.details_url // ""), (.check_suite.id // "" | tostring)] | @tsv' <<< "$c")
  [ "$suites_state" = missing ] && noparts "$s"
  case "$suites_state" in missing|skipped) dispatched "$s";; esac
  case "$suites_state" in missing|skipped) prpending "$s";; esac; return 0; }
prpending() {  # LR-169 (founder A455, #4019): a head pushed while a draft has only a skipped "pr-suites"; marking the PR ready
  # starts pr-suites.yml's own pull_request run on it, whose job "pr-suites" appears minutes later. While such a run of THIS
  # PR into main on this very head has not ended, the head's pr-suites is pending, not skipped (a label put on meanwhile is
  # kept; the run's end judges it, queue-gate.sh event). A run of another PR, head, base or workflow is not this one.
  local s=$1 rs n
  rs=$(api "$API/repos/$REPO/actions/workflows/pr-suites.yml/runs?event=pull_request&head_sha=$s&per_page=100") || { suites_state=unread; suites_why="its pr-suites runs cannot be read"; return; }
  # Only a run started under QG_INFLIGHT_MIN (120) min ago: pr-suites' jobs time out within ~90 min, so an older one that
  # never ended (waiting, stuck) holds no label (breaker of LR-169, D).
  n=$(jq -r --arg s "$s" --argjson n "$PR" --argjson since "$(( ${QG_NOW:-$(date +%s)} - ${QG_INFLIGHT_MIN:-120} * 60 ))" '[.workflow_runs[]? | select(((.path // "") | split("@")[0]) == ".github/workflows/pr-suites.yml" and .event == "pull_request"
    and .head_sha == $s and .status != "completed" and any(.pull_requests[]?; .number == $n and .base.ref == "main")
    and (((.created_at // "") | sub("\\.[0-9]+"; "") | try fromdateiso8601 catch 0) >= $since))] | sort_by(.created_at // "") | last | .id // empty' <<< "$rs" 2>/dev/null)
  [[ "$n" =~ ^[0-9]+$ ]] || return 0
  suites_state=pending; suites_inflight=1; suites_why="its pr-suites run $n on ${s:0:9} (the PR marked ready after a draft push) has not ended (LR-169)"; }
dispatched() {  # OS-87 (Lead 2, 26 Nov): a head with no pr-suites run of its own, or a skipped one (pushed while a draft),
  # counts the run suitesstart below started: pr-suites.yml by workflow_dispatch on main (so main's copy of the file, never
  # a branch's), named "pr-suites PR #<n> <head>" from its inputs. The newest such run decides: unfinished → pending; its
  # job "pr-suites" decides how it ended. A run on another ref, of another PR or head, is not this one.
  local s=$1 rs r="" rid jj p=1
  while [ "$p" -le 5 ] && [ -z "$r" ]; do   # up to 500 dispatch runs, newest first (review m2 of #3843: never only the newest 50)
    rs=$(api "$API/repos/$REPO/actions/workflows/pr-suites.yml/runs?event=workflow_dispatch&branch=main&per_page=100&page=$p") || { suites_state=unread; suites_why="its dispatched pr-suites runs cannot be read"; return; }
    r=$(jq -c --arg t "pr-suites PR #$PR $s" '[.workflow_runs[]? | select(.display_title == $t and ((.path // "") | split("@")[0]) == ".github/workflows/pr-suites.yml"
      and .event == "workflow_dispatch" and .head_branch == "main")] | sort_by(.created_at // "") | last // empty' <<< "$rs" 2>/dev/null)
    [ "$(jq '.workflow_runs | length' <<< "$rs" 2>/dev/null)" = 100 ] || break; p=$((p + 1))
  done
  [ -n "$r" ] || return 0
  rid=$(jq -r '.id // empty' <<< "$r"); [[ "$rid" =~ ^[0-9]+$ ]] || return 0
  [ "$(jq -r .status <<< "$r")" = completed ] || { suites_state=pending; suites_why="its pr-suites run $rid (started by the queue gate) has not ended"; return; }
  jj=$(api "$API/repos/$REPO/actions/runs/$rid/jobs?filter=latest&per_page=100") || { suites_state=unread; suites_why="the jobs of pr-suites run $rid cannot be read"; return; }
  suites_state=$(jq -r '[.jobs[]? | select(.name == "pr-suites")] | first | .conclusion // "missing"' <<< "$jj" 2>/dev/null)
  [ -n "$suites_state" ] || suites_state=missing
  [ "$suites_state" = success ] && suites_why="green on ${s:0:9}: its pr-suites run $rid (started by the queue gate, OS-87)" \
    || suites_why="$suites_state on ${s:0:9}: its pr-suites run $rid (started by the queue gate, OS-87)"; }
NOPARTS_BEFORE="2026-11-25T19:16:45Z"   # #3632 (the job "pr-suites" in pr-suites.yml) merged into main
noparts() {  # OS-82 (OS-PM 4, 26 Nov; #3693 lost its label at 05:43 UTC): a commit with no "pr-suites" check run → success
  # when its newest pr-suites.yml run is this PR's own pull_request run into main on this very commit, ended success, and
  # holds no job "pr-suites" (the run predates #3632, which added that job), its job "plan" succeeded with no "pr-suites"
  # warning (the old plan's only way to say it failed), and every job "parts" was skipped: the change reaches no suite.
  # A run with a job "pr-suites", parts that ran, a red or unfinished run, another PR or head: stays missing (fails closed).
  # Review round 1 (#3810): the old plan could also end green with parts skipped when change-kind.sh crashed (it read
  # "unknown" as no suite) or the step died before its warning, so: no changed app file (under prototype/ or packages/,
  # not a doc), no warning or failure annotation of any title on plan, and only a run created before #3632 merged
  # (NOPARTS_BEFORE): every later run has the job "pr-suites", so this fallback retires itself.
  local s=$1 rs rid j pid a
  [ -z "$(grep -E '/prototype/|^packages/' <<< "${files:-}" | grep -viE "$DOCS"; true)" ] || return 0
  rs=$(api "$API/repos/$REPO/actions/workflows/pr-suites.yml/runs?event=pull_request&head_sha=$s&per_page=100") || { suites_state=unread; suites_why="its pr-suites runs cannot be read"; return; }
  rid=$(jq -r --arg s "$s" --argjson n "$PR" '[.workflow_runs[]? | select(((.path // "") | split("@")[0]) == ".github/workflows/pr-suites.yml" and .event == "pull_request"
    and .head_sha == $s and any(.pull_requests[]?; .number == $n and .base.ref == "main"))] | sort_by(.run_started_at // .created_at // "") | last
    | select(.status == "completed" and .conclusion == "success" and (.created_at // "9") < $before) | .id // empty' --arg before "$NOPARTS_BEFORE" <<< "$rs" 2>/dev/null)
  [[ "$rid" =~ ^[0-9]+$ ]] || return 0
  j=$(api "$API/repos/$REPO/actions/runs/$rid/jobs?filter=latest&per_page=100") || { suites_state=unread; suites_why="the jobs of pr-suites run $rid cannot be read"; return; }
  pid=$(jq -r '[.jobs[]?] as $j | if ($j | any(.name == "pr-suites")) then empty
    elif ([$j[] | select(.name | test("^parts( |$)"))] | length > 0 and all(.conclusion == "skipped")) | not then empty
    else ([$j[] | select(.name == "plan" and .conclusion == "success")] | first | .id // empty) end' <<< "$j" 2>/dev/null)
  [[ "$pid" =~ ^[0-9]+$ ]] || return 0
  a=$(api "$API/repos/$REPO/check-runs/$pid/annotations?per_page=100") || { suites_state=unread; suites_why="the plan of pr-suites run $rid cannot be read"; return; }
  jq -e 'type == "array" and (any(.[]; ((.title // "") | startswith("pr-suites")) or .annotation_level == "warning" or .annotation_level == "failure") | not)' <<< "$a" >/dev/null 2>&1 || return 0
  suites_state=success; suites_why="green on ${s:0:9}: its pr-suites run $rid picked no suite (job parts skipped, OS-82)"; }
suitesok() {  # a commit → 0 when pr-suites is green on it, or SUITES_GATE=warn (suites_warn says why); 1 with why.
  # suites_retry=1 (eligible exits 3: the sweep keeps the label, tries again) only when this refusal is an unreadable or
  # unfinished pr-suites (review m2, m3: a re-run in progress never strips a good label; warn never leaks into exit 3).
  suites_warn=""; suites_retry=""; suites "$1"; [ "$suites_state" = success ] && return 0
  local w="pr-suites is not green on ${1:0:9}: $suites_why (P-822)"
  [ "$SUITES_GATE" = warn ] && { suites_warn=$w; return 0; }
  case "$suites_state" in unread|pending) suites_retry=1;; esac
  why=$w; return 1; }

# --- CI-PRE (P-731): the full run and the failed batch
FULL_WF=".github/workflows/ci.yml"; TEAM='.author_association == "OWNER" or .author_association == "MEMBER" or .author_association == "COLLABORATOR"'
# A job's name may hold a matrix value worked out from a PR's files: letters, digits and a few plain marks only, so no
# markup, mention, link or "#n" reference reaches a comment (sanl: a comment line, which keeps its colons).
tick() { sed 's/.*/`&`/'; }   # a name in a comment sits in a code span: "www.x" never becomes a link
san() { LC_ALL=C tr -cd 'A-Za-z0-9 ().,_\n-'; }; sanl() { LC_ALL=C tr -cd 'A-Za-z0-9 ().,_:\n-'; }
# Records-only: main's one definition on the PR's file names AND the label "records" that records-label.yml sets from a
# full checkout (this job's checkout holds the tools only, where no suite is seen reading a product/ .md; breaker M1).
records() { has records && [ "$(printf '%s\n' "$files" | (cd "$HERE" && bash "${RECORDS_ONLY:-$HERE/records-only.sh}" is-records --files) 2>/dev/null)" = yes ]; }
leadread() {  # stdin: changed paths → "<kind><TAB><path>" for each that keeps the Lead's read (P-423, lead-read-paths.txt):
  # kind "first" (before the label) for the lines before "# --- read-after money" and for a destructive migration or schema
  # change (destructive(), P-823); "money", "migration" or "public" (after the label, P-823) for its read-after sections,
  # and "public" for an API file whose patch changes a line with OpenRead( (a door opened or closed without sign-in).
  # Lines after "# --- records-exempt" are not set off by a screenshot (*.png under screens/), an image or .txt under
  # product/ (never product/tools/; select-suites.mjs reads none as data), or any file of a records-only PR (records():
  # main's records-only.sh AND the "records" label set from a full checkout, as this job's checkout holds the tools only
  # and would call a suite-read .md a record; part 3 review M1). B206 part 3. Fails closed: an unreadable list is "first".
  local f k all="${LEAD_READ_PATHS:-$HERE/lead-read-paths.txt}" rec=0   # LEAD_READ_PATHS: the test's stand-in
  local mk; for mk in records-exempt "read-after money" "read-after migration" "read-after public"; do   # every marker, or fail closed (#3661 review m6)
    [ -r "$all" ] && grep -q "^# --- $mk" "$all" || { printf 'first\t%s\n' "lead-read-paths.txt unreadable or without its marker \"$mk\""; return; }; done
  awk '/^# --- records-exempt/ {exit} !/^#/ && NF' "$all" > "$H.hard"
  awk -v o="$H.k." '/^# --- records-exempt/ {k = "first"} /^# --- read-after money/ {k = "money"} /^# --- read-after migration/ {k = "migration"}
    /^# --- read-after public/ {k = "public"} k && !/^#/ && NF {print > (o k)}' "$all"
  records && rec=1
  while IFS= read -r f; do [ -n "$f" ] || continue
    if grep -qiEf "$H.hard" <<< "$f"; then printf 'first\t%s\n' "$f"; continue; fi
    [ "$rec" = 1 ] && continue
    grep -qiE '(^|/)screens/([^/]+/)*[^/]+\.png$' <<< "$f" && continue
    grep -qiE '/product/tools/' <<< "$f" || ! grep -qE '^ai-workers/problem-1-pathway-setup-and-form-filling/product/([^/]+/)*[^/]+\.(png|jpe?g|gif|webp|svg|txt)$' <<< "$f" || continue
    for k in first money migration public; do
      [ -s "$H.k.$k" ] && grep -qiEf "$H.k.$k" <<< "$f" || continue
      if [ "$k" = migration ] && destructive "$f"; then printf 'first\t%s (%s)\n' "$f" "$dwhy"; else printf '%s\t%s\n' "$k" "$f"; fi
    done
    grep -qE "$API_SRC" <<< "$f" && opens "$f" && printf 'public\t%s (OpenRead)\n' "$f"
  done; rm -f "$H.hard" "$H".k.*; true; }
# P-823: "destructive migrations (drop, rename, delete) still wait for the Lead's read first". Judged on the PR's patch as
# GitHub gives it with the file list (the PR's code is never fetched), never on the file name. A migration file is
# additive only when the PR adds it (an edit or removal of a migration main may have applied is not) and every statement
# of its added lines is on migration-additive.py's allowlist (CREATE TABLE / INDEX / SEQUENCE / TYPE AS ENUM / TRIGGER,
# ALTER TABLE ... ADD, ALTER TYPE ... ADD VALUE, COMMENT ON, INSERT INTO; review of #3661, Blocker 1-2: a word list let a
# DROP inside a block comment or a DO $$ body, GRANT, DISABLE TRIGGER, UPDATE ... SET through). A schema file is additive
# only when its patch removes no line. A file whose patch GitHub does not give (too large) is destructive (fails closed).
API_SRC='/prototype/studio/api/src/.*\.[cm]?[jt]sx?$'
destructive() {  # a changed path → 0 (and dwhy) when its change is destructive
  local v; v=$(jq -r --arg f "$1" 'first(.[] | select(.filename == $f or .previous_filename == $f)) // {} | . as $x
    | (($x.patch // "") | split("\n")) as $l
    | if ($x.patch // "") == "" then "its patch is not given (too large, or a removal)"
      elif ($f | test("/prisma/schema/"; "i")) then (if any($l[]; startswith("-")) then "a schema change that removes or changes a line" else "" end)
      elif $x.status != "added" then "an edit, rename or removal of a migration main may have applied"
      else "SQL" end' "$H.fj" 2>/dev/null) || v="its patch cannot be read"
  if [ "$v" = SQL ]; then   # a new migration file: additive only by the allowlist (migration-additive.py; review of #3661, Blocker 1-2)
    v=$(jq -r --arg f "$1" 'first(.[] | select(.filename == $f or .previous_filename == $f)) | .patch' "$H.fj" | python3 -I "$HERE/migration-additive.py" 2>/dev/null) || v="no: the allowlist could not run"
    case "$v" in yes) v="";; no:*) v="a migration that is not additive (${v#no: })";; *) v="the allowlist gave no answer";; esac
  fi
  dwhy="$v: read first, P-823"; [ -n "$v" ]; }
opens() {  # an API path → 0 when its patch changes a line with OpenRead( (or GitHub gives no patch for it)
  [ "$(jq -r --arg f "$1" 'first(.[] | select(.filename == $f or .previous_filename == $f)) // {} | if (.patch // "") == "" then (if (.changes // 0) > 0 or .status == "added" or .status == "removed" then "yes" else "no" end)
    elif any(.patch | split("\n")[]; test("^[+-]") and test("OpenRead\\s*\\(")) then "yes" else "no" end' "$H.fj" 2>/dev/null)" != no ]; }
failing() {  # a run's id [all] → its failed jobs' names, one a line (the summary job "ci" only when nothing else failed); nothing when unreadable. all: in any attempt
  api "$API/repos/$REPO/actions/runs/$1/jobs?filter=${2:-latest}&per_page=100" 2>/dev/null \
    | jq -r '[.jobs[]? | select(.conclusion == "failure" or .conclusion == "timed_out" or .conclusion == "cancelled") | .name | select(. != "retry-comment")] | (map(select(. != "ci")) | if length > 0 then . else empty end) // . | .[]' 2>/dev/null | san | cut -c1-120 | grep .; true; }
comments() { [ -n "${cs:-}" ] || cs=$(pages "repos/$REPO/issues/$PR/comments"); }
full() {  # $@ commits → full_state (success|failure|pending|none), full_why
  local p=1 one c t id st co url sha first=""; : > "$H.f"; full_state=none; full_why="no full run on ${1:0:9} yet: comment \`/run full\` on the PR (every suite a merge batch runs; P-731)"
  while [ "$p" -le 3 ]; do   # the 300 newest runs started by hand or by "/run full"
    one=$(api "$API/repos/$REPO/actions/workflows/ci.yml/runs?event=workflow_dispatch&per_page=100&page=$p") || { full_state=unread; full_why="the full runs cannot be read"; return; }
    # One slim line a run, kept in a file: a page is too large for a command line (breaker R2-M1).
    jq -c --arg r "$REPO" --arg wf "$FULL_WF" '.workflow_runs[] | select(.event == "workflow_dispatch" and ((.path // "") | split("@")[0]) == $wf
      and .head_branch == "main" and .head_repository.full_name == $r) | {id, status, conclusion, html_url, head_sha, title: (.display_title // "")}' <<< "$one" >> "$H.f" || { full_state=unread; full_why="the full runs cannot be read"; return; }
    [ "$(jq '.workflow_runs | length' <<< "$one")" -lt 100 ] && break; p=$((p + 1))
  done
  for c in "$@"; do t="full-run PR #$PR $c"
    while IFS=$'\t' read -r id st co url sha; do
      [[ "$id" =~ ^[0-9]+$ && "$sha" =~ ^[0-9a-f]{40}$ ]] || continue
      # The run's workflow file was main's own: its commit is on main's first-parent chain (the merges main itself holds).
      # An ancestor is not enough: an intermediate commit of any merged PR is one, with its own ci.yml (breaker R3-M2).
      [ -s "$H.m" ] || git rev-list --first-parent "$MAIN_REF" > "$H.m" 2>/dev/null
      grep -qx "$sha" "$H.m" || continue
      if [ "$st $co" = "completed success" ]; then full_state=success; full_rid=$id; full_why="full run $id green on ${c:0:9}"; return; fi
      [ -n "$first" ] || first="$id"$'\t'"$st"$'\t'"$url"$'\t'"$c"
    done < <(jq -r --arg t "$t" 'select(.title == $t) | [.id, .status, (.conclusion // "none"), .html_url, .head_sha] | @tsv' "$H.f")
  done
  [ -n "$first" ] || return 0
  IFS=$'\t' read -r id st url c <<< "$first"
  if [ "$st" != completed ]; then full_state=pending; full_why="the full run on ${c:0:9} has not ended ($url)"; return; fi
  full_state=failure; full_why="the full run on ${c:0:9} failed: $(failing "$id" | tick | paste -sd ';' - | sed 's/;/; /g; s/^$/its failed parts cannot be read/') ($url). Fix and push, then \`/run full\` on the new head; \`/run full\` on this head re-runs only the failed parts"; }
fullproof() {  # $@ the commits a full run may be on → 0, or 1 with $why
  records && return 0
  # P-743: the full run is asked only of a PR a failed merge batch held. Unreadable batches: refused, and eligible exits
  # 3 (label-sweep.sh keeps the label and tries again), as for unreadable full runs.
  held || { full_state=unread; return 1; }
  # No failed batch held it: no full run is asked (P-743), but one that exists on the head and ended red still refuses
  # (review M1: a known-red head never joins a batch); none, pending or unreadable passes, as nothing is asked.
  if [ "$held_state" != failed ]; then   # no failed batch held it (P-743)
    full "$@"; [ "$full_state" = failure ] && { why=$full_why; return 1; }; full_state=""; return 0; fi
  full "$@"; [ "$full_state" = success ] && return 0
  why="$full_why (asked because the merge batch run $held_rid failed with this PR in it, P-743)"; return 1; }
held() {  # the newest ended merge batch naming this PR → held_state (none|passed|failed), held_rid (its ci run when failed);
  # read once per PR (covered() and fullproof() share it); 1 with $why when the batches cannot be read
  [ "${held_pr:-}" = "$PR" ] && return 0
  local one p=1 sha c; held_pr=""; held_state=none; held_rid=""; : > "$H.p"
  # Every PR opened after this one, newest first (a batch that held it is one of them); 30 pages at most, else refused.
  while :; do
    [ "$p" -le 30 ] || { why="more than 3000 pull requests were opened after this one: its merge batches cannot all be read (ask the tech lead)"; return 1; }
    one=$(api "$API/repos/$REPO/pulls?state=all&sort=created&direction=desc&per_page=100&page=$p") && jq -e 'type == "array"' <<< "$one" >/dev/null || { why="the merge batches cannot be read"; return 1; }
    # One slim line a PR, kept in a file: a page of pull requests is far too large for a command line (breaker R2-M1).
    jq -c '.[] | {number, title: (.title // ""), body: (.body // ""), login: .user.login, ref: (.head.ref // ""), repo: (.head.repo.full_name // ""), sha: (.head.sha // "")}' <<< "$one" >> "$H.p" || { why="the merge batches cannot be read"; return 1; }
    [ "$(jq --argjson n "$PR" 'length < 100 or any(.[]; .number <= $n)' <<< "$one")" = true ] && break; p=$((p + 1))
  done
  # Mergify's batch PRs naming this PR, newest first: "#n" in the title (merge-queue-causes.py members()) and the body's
  # "pull_requests:" numbers together (flaky.mjs targets(); the title can leave members out, gate-b.mjs). The newest
  # that ended decides: failed, or passed (merged).
  for sha in $(jq -rs --arg r "$REPO" --argjson n "$PR" '[.[] | select(.login == "mergify[bot]" and (.ref | startswith("mergify/merge-queue/")) and .repo == $r)
      | select(([(.title // "") | scan("#([0-9]+)") | .[0] | tonumber] + [(.body // "") | scan("(?m)^\\s*-\\s*number:\\s*([0-9]+)\\s*$") | .[0] | tonumber]) | index($n))
      | .sha | select(test("^[0-9a-f]{40}$"))][0:10][]' "$H.p"); do
    # LR-192 review I2: one query per check (a batch commit has up to ~100 check runs, skeleton late on page 1).
    c=$(api "$API/repos/$REPO/commits/$sha/check-runs?check_name=ci&filter=all&per_page=100") && sk=$(api "$API/repos/$REPO/commits/$sha/check-runs?check_name=skeleton&filter=all&per_page=100") \
      && c=$(jq -s '{check_runs: ([.[].check_runs[]?] | unique_by([.id, .name, .details_url] | tostring))}' <<< "$c$sk") || { why="a merge batch's checks cannot be read"; return 1; }
    # Every attempt counts (filter=all): a batch that failed stays failed, whatever a later re-run of its run says, and
    # the time is its first failure's (breaker R3-M1: anyone with write access can re-run a finished run).
    # LR-192 (#4203 review, Lead 16): every check a batch must pass counts, not only "ci": .mergify.yml's merge_conditions
    # are ci (every queue) and skeleton (product, by paths); xfa-engine and guards are queue_conditions on the PR, never a
    # batch's (guards fails on batches Mergify merges). A cancelled one is a failed batch, as a timed-out one is. Passed
    # still needs ci's success. A skeleton failure is never covered by OS-05's run data (ci.yml has no skeleton job): a
    # person writes its covered line.
    c=$(jq -r '[.check_runs[] | select(.app.slug == "github-actions" and .status == "completed" and ((.name // "") | IN("ci", "skeleton")))] as $a | ([$a[] | select(.conclusion == "failure" or .conclusion == "timed_out" or .conclusion == "cancelled")] | sort_by(.completed_at // "0") | first) as $f
      | if $f then ["failed", ($f.completed_at // "0"), ($f.details_url // "-")] elif any($a[]; .name == "ci" and .conclusion == "success") then ["passed", "-", "-"] else ["other", "-", "-"] end | @tsv' <<< "$c")
    # LABELED_AT (the sweep: when the label now on the PR was put on): a batch that failed after it is not a relabel's
    # business (the batch's other PRs keep their label); one that failed before it is.
    if [ -n "${LABELED_AT:-}" ]; then case "$c" in failed*) [[ "$(cut -f2 <<< "$c")" < "$LABELED_AT" ]] || continue;; esac; fi
    case "$c" in passed*) held_state=passed; break;; failed*) held_state=failed; held_rid=$(sed -n 's|.*/actions/runs/\([0-9]*\).*|\1|p' <<< "$c"); break;; esac
  done
  [ "$held_state" != failed ] || [ -n "$held_rid" ] || { why="a failed merge batch's run cannot be read"; return 1; }
  held_pr=$PR; return 0; }
covered() {  # 0 when no failed merge batch held this PR, or a comment line covers the newest one's failed parts; else 1 with $why
  local rid names lines n miss=""; cov_unread=""; cov_why=""   # LR-191: set when the answer is "cannot be read", not "not covered"
  held || { cov_unread=1; return 1; }
  [ "$held_state" = failed ] || return 0
  rid=$held_rid
  comments || { why="its comments cannot be read"; cov_unread=1; return 1; }
  names=$(failing "$rid" all | sort -u); [ -n "$names" ] || { why="it was in the failed merge batch run $rid, whose failed parts cannot be read now"; cov_unread=1; return 1; }
  lines=$(jq -r ".[] | select($TEAM) | .body // \"\"" <<< "$cs" | tr -d '\r' | sanl | grep -E "^ *Batch failures covered: *$rid *:"; true)
  autocover "$rid" "$names" && return 0   # OS-05: every failed part passed in a green full run on the head
  [ -n "$lines" ] || { why="it was in the failed merge batch run $rid (failed: $(tick <<< "$names" | paste -sd ';' - | sed 's/;/; /g')) and no PR comment line \"Batch failures covered: $rid: <every failed part>\" by someone with write access names them (P-731 (4))"; return 1; }
  # A whole name: "kindly" does not name the part "kind", nor "shard (30)" the part "shard (3)".
  while IFS= read -r n; do [ -z "$n" ] || grep -qE -- "(^|[^A-Za-z0-9_-])$(sed 's/[().]/\\&/g' <<< "$n")([^A-Za-z0-9_-]|\$)" <<< "$lines" || miss="$miss${miss:+; }\`$n\`"; done <<< "$names"
  [ -z "$miss" ] || { why="the line \"Batch failures covered: $rid:\" does not name every failed part of that merge batch run: missing $miss (P-731 (4))"; return 1; }
  return 0; }

# OS-05 (Lead 3's ruling on #3902 and #3898, 27 Nov; the founder gave the lab its approvals, A420): the covered line is
# valid from run data when every part that failed the merge batch run $1 passed in a green full run on this PR's head:
# the full run (full(): main's ci.yml by /run full, on main's first-parent chain, titled for this PR and head) ended
# success and each failed part's job in it ended success. Then the gate counts it covered itself, and `label` posts the
# line "Batch failures covered: <run>: `<part>` (<job link>), ..." once. A person writes the line only when a part is
# still red, missing from the full run, or needs judgment. $2: the failed parts, one a line. 0 and $auto_line, else 1.
autocover() {
  local rid=$1 names=$2 h="${head:-}" js n url line=""; auto_line=""
  [ -n "$h" ] || h=$(awk '{print $1}' <<< "${HEADS:-}")
  [[ "$h" =~ ^[0-9a-f]{40}$ ]] || return 1
  # LR-193: a full run's jobs that cannot be read is a read error for covered() (cov_unread), not "not covered"
  full_rid=""; full "$h"; [ "$full_state" = success ] && [ -n "$full_rid" ] || return 1   # unread: the dequeued branch reads full_state
  js=$(api "$API/repos/$REPO/actions/runs/$full_rid/jobs?filter=latest&per_page=100" 2>/dev/null) || { cov_unread=1; cov_why="the green full run $full_rid's jobs cannot be read"; return 1; }
  while IFS= read -r n; do [ -n "$n" ] || continue
    url=$(jq -r '.jobs[]? | select(.conclusion == "success") | [.name, (.html_url // "")] | @tsv' <<< "$js" 2>/dev/null \
      | while IFS=$'\t' read -r jn ju; do [ "$(printf '%s' "$jn" | san | cut -c1-120)" = "$n" ] && { printf '%s\n' "${ju:-run $full_rid}"; break; }; done)
    [ -n "$url" ] || return 1   # this part did not pass in the full run: a person decides
    line="$line${line:+, }\`$n\` ($url)"
  done <<< "$names"
  [ -n "$line" ] || return 1
  auto_line="Batch failures covered: $rid: $line"; return 0; }
autoline() {  # label: post the gate's own covered line once (never twice: the comments already hold it)
  [ -n "${auto_line:-}" ] || return 0
  grep -qF -- "$auto_line" <<< "$(jq -r '.[].body // ""' <<< "${cs:-[]}")" && return 0
  api -X POST "$API/repos/$REPO/issues/$PR/comments" -d "$(jq -n --arg b "$auto_line

**Queue gate (OS-05):** written from run data: every part that failed merge batch run ${auto_line#Batch failures covered: } passed in the green full run $full_rid on \`${head:0:9}\` (the Lead's ruling of 27 Nov on P-731 (4)). A person writes the line only when a part is still red or needs judgment.

---
_Generated by [Claude Code](https://claude.ai/code)_" '{body: $b}')" >/dev/null || true; }
why=""
approved() {  # the last "Reviewer:" verdict about $head by the owner's account or a known reviewer is an Approve naming it; else 1 with $why
  local who all br; cs=""; appr_ok=0; comments || { why="its comments cannot be read"; return 1; }
  who=$(printf '%s\n' "$OWNER" ${REVIEWERS:-} | jq -Rn '[inputs | select(length > 0)]')
  # A552 (Lead 19, 2 Dec): the verdict a reviewer committed on review/<PR> (review-branch.sh: the tip's added "Reviewer:"
  # lines, as a comment by the account that pushed it, at the push's time) counts as one more comment; comments and that
  # push are put in time order (a stable sort), so the last verdict about the head still decides. Unreadable: none counted.
  # A branch that cannot be read refuses (and `eligible` exits 3: the sweep keeps a label and tries again), as unreadable
  # comments do: an error never hides a "Changes requested" committed there (fresh review of A568, I1).
  # $1 = comments: comment lines only (start/suitesstart: the runs they dispatch, ci.yml, pr-suites.yml, check a comment
  # Approve only; a branch-only Approve would start a run that fails at once: fresh review 2 of A568, I1).
  # One read of review/<PR> per PR and head in a run (rb_key): approved() is asked several times per PR (review 2, N2).
  rb_unread=""
  if [ "${1:-}" = comments ]; then br='[]'
  elif [ "${rb_key:-}" = "$PR $head" ]; then br=$rb_cache
  elif { br=$(PR=$PR HEAD_SHA=$head bash "${REVIEW_BRANCH:-$HERE/review-branch.sh}" 2>/dev/null) && jq -e 'type == "array"' <<< "$br" >/dev/null 2>&1; }; then rb_key="$PR $head"; rb_cache=$br
  else rb_unread=1; why="its branch review/$PR cannot be read"; return 1; fi
  all=$(jq -s '(.[0] + .[1]) | sort_by(.created_at // "")' <(echo "$cs") <(echo "$br")) || { why="its comments cannot be read"; return 1; }
  echo "$all" | jq -r --argjson who "$who" '.[] | select((.user.login as $l | $who | index($l)) and (.author_association == "OWNER" or .author_association == "MEMBER" or .author_association == "COLLABORATOR")) | .body' \
    | tr -d '*_`' | grep -iE '^[[:space:]]*reviewer:' > "$H.v"; true
  # The last verdict that can be about this head decides: a line naming the head (or a prefix of it), or naming no SHA
  # at all ("Reviewer: Changes requested: fix M1", round 2 m2). A SHA has a digit and a letter: a run id, a date or a
  # word like "defaced" is not one, so such a line still counts (round 3 m1, fails closed). It must be an Approve
  # naming the full head. (tr, not ${x,,}: the Mac's bash 3.2.)
  local l x last="" keep; while IFS= read -r l; do keep=1
    for x in $(grep -oiE '\b[0-9a-f]{7,40}\b' <<< "$l" | tr A-F a-f | grep '[0-9]' | grep '[a-f]'; true); do keep=0; case "$head" in "$x"*) keep=1; break;; esac; done
    [ "$keep" = 1 ] && last=$l; done < "$H.v"; rm -f "$H.v"
  appr_by="\"Reviewer: Approve ${head:0:9}\" names the head"
  if ! grep -qiE "^[[:space:]]*reviewer:[[:space:]]*approve[sd]?[[:space:]]+$head\b" <<< "$last"; then
    # P-893 (founder A578, 2 Dec): on a records-only or tooling PR, claude[bot]'s GitHub review APPROVED on this exact head
    # counts as the Approve line (claude-approve.sh: the REST reviews, the PR's file list). Only when no verdict of the
    # owner's account or a known reviewer is about this head: their "Changes requested" on it still wins. App code: never.
    if [ -z "$last" ] && claude_ok; then appr_by="claude[bot]'s GitHub review APPROVED the head (P-893)"; appr_ok=1; return 0; fi
    why="the last \"Reviewer:\" verdict about $head from the owner's account or a known reviewer is not an Approve naming it${cla_why:+ ($cla_why)}"; return 1
  fi
  appr_ok=1; return 0; }
claude_ok() {  # P-893: claude-approve.sh check on $PR and $head, asked once per PR and head in a run; why not in $cla_why
  [ "${cla_key:-}" = "$PR $head" ] || { cla_key="$PR $head"; cla_rc=0
    cla_why=$(PR=$PR HEAD_SHA=$head bash "${CLAUDE_APPROVE:-$HERE/claude-approve.sh}" check 2>&1) || cla_rc=$?; }
  [ "$cla_rc" = 0 ]; }
CLA_CTX="claude-approve"
claudestatus() {  # P-893: the commit status .mergify.yml's records and pipeline queues read (with approved-reviews-by
  # claude[bot]) in place of the label: success on this exact head when claude_ok, posted once; never failure (a new
  # push has no status, so a new head waits for a new approval). Errors are said, never fatal: the label route is unchanged.
  claude_ok || return 0
  local cur; cur=$(api "$API/repos/$REPO/commits/$head/status" 2>/dev/null | jq -r --arg c "$CLA_CTX" '[.statuses[]? | select(.context == $c)][0].state // ""' 2>/dev/null)
  [ "$cur" = success ] && return 0
  api -X POST "$API/repos/$REPO/statuses/$head" -d "$(jq -n --arg c "$CLA_CTX" '{state: "success", description: "claude[bot] APPROVED this exact head of a records-only or tooling PR (P-893)", context: $c}')" >/dev/null \
    && echo "#$PR ${head:0:9}: $CLA_CTX success ($cla_why)" || echo "#$PR: could not set $CLA_CTX"; return 0; }
readyable() {  # A567 (Lead 19, 2 Dec): a draft whose head has the reviewer's Approve is marked ready by the job "ready" of
  # queue-gate.yml (an App token: a ready made with GITHUB_TOKEN starts no ci, and a draft's ci is skipped). 0, or 1 with $why.
  [ "$(echo "$pr" | jq -r .state)" = open ] || { why="the PR is not open"; return 1; }
  [ "$(echo "$pr" | jq -r .draft)" = true ] || { why="the PR is not a draft"; return 1; }
  [ "$(echo "$pr" | jq -r .base.ref)" = main ] || { why="its base is not main"; return 1; }
  case "$(echo "$pr" | jq -r .head.ref)" in mergify/*) why="a merge-queue batch"; return 1;; esac
  [ "$(echo "$pr" | jq -r '.head.repo.full_name // ""')" = "$REPO" ] || { why="a fork's head"; return 1; }
  approved; }
judge() {  # eligibility for the label; reason in $why
  [ "$(echo "$pr" | jq -r .state)" = open ] || { why="the PR is not open"; return 1; }
  [ "$(echo "$pr" | jq -r .draft)" = false ] || { why="the PR is a draft"; return 1; }
  [ "$(echo "$pr" | jq -r .base.ref)" = main ] || { why="its base is not main"; return 1; }
  case "$(echo "$pr" | jq -r .head.ref)" in mergify/*) why="a merge-queue batch"; return 1;; esac
  approved || return 1
  local bad
  local kinds; kinds=$(leadread <<< "$files")
  bad=$(awk -F'\t' '$1 == "first" {print $2}' <<< "$kinds" | head -3 | sed 's/.*/`&`/' | paste -sd ' ' -)
  [ -z "$bad" ] || { why="it touches a path that keeps the Lead's read first (P-423, P-823): $bad"; return 1; }
  after=$(awk -F'\t' 'NF == 2 {print $1}' <<< "$kinds" | sort -u | paste -sd ' ' -)   # P-823: read after the label
  ci; [ "$ci_state" = success ] || { why="ci on ${head:0:9} is $ci_state"; return 1; }
  suitesok "$head" || return 1   # P-822: the PR's affected suites green on this exact head
  fullproof "$head" || return 1   # CI-PRE (P-731, P-743): after a failed merge batch, one green full run on this exact head
  return 0; }

status() {  # state description
  api -X POST "$API/repos/$REPO/statuses/$head" -d "$(jq -n --arg s "$1" --arg d "${2:0:139}" --arg c "$CTX" '{state: $s, description: $d, context: $c}')" >/dev/null \
    && echo "#$PR ${head:0:9}: $CTX $1 ($2)" || { echo "#$PR: could not set $CTX"; return 2; }; }

fresh() {
  load || return 2
  local mine mig m mf hit=""
  mine=$(grep -E "$CODE" <<< "$files" | grep -viE "$DOCS"; true)   # no grep -q in a pipe: pipefail + SIGPIPE (review m1)
  [ -n "$mine" ] || { status success "no app code: nothing to re-check"; return; }
  # SPD-2 fault 3 (Lead 4 on #3035, 23 Nov): a PR adding a migration folder that names no area holds no mig-<area> slot,
  # and its green ci ran a ci.yml without the slot check. A re-run keeps that ci.yml (GitHub re-runs the event's commit),
  # so it is held before the queue, the attempt count and the label: failure, no re-run, until a push renames it.
  local d
  for d in $(grep -E "$MIG" <<< "$mine" | sed -nE 's#^(.*/prisma/migrations/[^/]+)/.*#\1#p' | sort -u); do
    [[ "${d##*/}" =~ ^[0-9]{14}_[a-z0-9]+(-[a-z0-9]+)*__[A-Za-z0-9_]+$ ]] && continue
    git cat-file -e "$MAIN_REF:$d" 2>/dev/null && continue   # already on main: an edit (a checksum repair), not a new slot
    status failure "its migration ${d##*/} names no area (SPD-2): git mv it to <stamp>_<area>__<name>; ci prints the command"
    return; done
  has queued && { status success "in the queue: its batch is tested on today's main"; return; }
  # Review M2: an unlabelled PR never holds a success, so a label always waits for a verdict made at labelling time.
  has "$LABEL" || [ "${LABELLING:-}" = 1 ] || { status pending "decided when review: approved goes on"; return; }
  # LR-169 (breaker r2): while a label is kept for the PR's own pr-suites run still on its way, queue-fresh waits, so the
  # product queue cannot take it before its suites end (the pipeline queue's batch runs every suite, P-651).
  suites "$head"; [ "${suites_inflight:-}" = 1 ] && { status pending "its pr-suites run on this head has not ended (LR-169)"; return; }
  ci; [ "$ci_state" = success ] || { status pending "waiting for a green ci on this head"; return; }
  [ -n "${run_started:-}" ] || { status pending "the ci run cannot be read: tried again on the next event"; return; }
  [ "${run_attempt:-1}" -ge 3 ] && { status success "3 ci attempts: the merge-queue batch checks the rest"; return; }
  mig=$(grep -cE "$MIG" <<< "$mine")
  while read -r m ts subj; do
    [ -n "$m" ] || continue; [[ "$ts" > "$run_started" ]] || continue
    mf=$(git diff --no-renames --name-only "$m^1" "$m" 2>/dev/null)
    local both; both=$(comm -12 <(sort -u <<< "$mine") <(sort -u <<< "$mf"); true)   # no grep -q in a pipe (round 2 m1)
    if [ -n "$both" ]; then hit="$subj ($(sed -n '1s|.*/||p' <<< "$both"))"; break; fi
    # SPD-2 (P-802): only a migration of the same area (or a shared, barrier or unnamed one) re-checks; another area's
    # migration touches other tables (migration-slots.py clash; it fails closed: no answer counts as a clash).
    if [ "$mig" -gt 0 ] && grep -qE "$MIG" <<< "$mf"; then
      grep -E "$MIG" <<< "$mine" > "$H.ma"; grep -E "$MIG" <<< "$mf" > "$H.mb"
      local cl=0; python3 -I "$HERE/migration-slots.py" clash "$H.ma" "$H.mb" || cl=$?; rm -f "$H.ma" "$H.mb"
      [ "$cl" = 1 ] || { hit="$subj (a migration of the same area)"; break; }
    fi
  done < <(TZ=UTC git log --first-parent --date=format-local:%Y-%m-%dT%H:%M:%SZ --format='%H %cd %s' --since="$run_started" "$MAIN_REF" 2>/dev/null | awk '{print $1, $2, $6}')
  [ -n "$hit" ] || { status success "no merge since this ci started touches its files"; return; }
  status failure "main merged $hit after this ci started: re-check on today's main" || return 2
  if { has "$LABEL" || [ "${LABELLING:-}" = 1 ]; } && [ "$run_status" = completed ] && [ -n "$run_id" ]; then
    # SPD-2 item 5 (review m2): a re-run of an older head now cancels the newer head's running ci (one group per PR,
    # cancel-in-progress), so the head is read again just before the re-run; a moved head gets no re-run.
    local now; now=$(api "$API/repos/$REPO/pulls/$PR" | jq -r '.head.sha // empty' 2>/dev/null)
    [ -n "$now" ] || { echo "#$PR: the head could not be read again before the re-run: no re-run now (the next sweep tries again)"; return 0; }
    [ "$now" = "$head" ] || { echo "#$PR: the head moved to ${now:0:9} after ${head:0:9} was read: no re-run (the new head's ci runs by itself)"; return 0; }
    api -X POST "$API/repos/$REPO/actions/runs/$run_id/rerun" >/dev/null && echo "#$PR: ci run $run_id re-run (attempt $((run_attempt + 1)))" || echo "#$PR: the re-run was refused"
  fi; }

label() {
  load || return 2
  claudestatus   # P-893: the records and pipeline queues' claude[bot] route (exact head)
  has "$LABEL" && { echo "#$PR: already labelled"; [ "${TRIGGER:-}" = approve ] && { kick || return $?; }; return 0; }
  # A567: a draft with the Approve on its head is handed to the job "ready" (READY_LIST), which marks it ready; its ci and
  # pr-suites then run, and their end wakes this gate again for the label. No label and no refusal comment here.
  if [ "$(echo "$pr" | jq -r .draft)" = true ]; then
    if readyable; then echo "#$PR: a draft with the reviewer's Approve on ${head:0:9}: handed to the job \"ready\""; [ -z "${READY_LIST:-}" ] || echo "$PR" >> "$READY_LIST"
      [ -z "${GITHUB_STEP_SUMMARY:-}" ] || echo "- #$PR: a draft with the reviewer's Approve on $head: handed to the job \"ready\" (A567)" >> "$GITHUB_STEP_SUMMARY"; return 0; fi
    [ "${TRIGGER:-}" = sweep ] && { echo "#$PR: draft, not marked ready: $why"; return 0; }
  fi
  # CI-PRE: a relabel after a failed merge batch needs its failed parts named (decided here, as the label goes on).
  if ! { judge && covered; }; then
    echo "#$PR: not labelled: $why"
    # B206 part 2: a reviewer's Approve on a head of a PR a failed batch held starts its full run (no "/run full" by hand),
    # whatever else the label waits for; start() checks the PR, the Approve and the head's full runs itself.
    local w=$why src=0
    # OS-87: and a head with no pr-suites run of its own gets one (kick)
    # A552: the sweep's Approve read from review/<PR> starts them too (the branch push starts no run of this gate)
    if [ "${TRIGGER:-}" = approve ] || { [ "${TRIGGER:-}" = sweep ] && [ "${appr_ok:-0}" = 1 ]; }; then kick || src=$?; fi; why=$w
    # A full run that just ended says how it ended, whatever else the label waits for (CI-PRE (c)).
    if [ "${TRIGGER:-}" = full ]; then full "$head"; [ "$full_state" = success ] && why="$full_why; the label waits: $why" || why=$full_why; fi
    [[ "${TRIGGER:-}" =~ ^(approve|full)$ ]] && api -X POST "$API/repos/$REPO/issues/$PR/comments" -d "$(jq -n --arg b "**Queue gate (B194):** \`$LABEL\` not put on by itself: $why. A person labels it after the Lead's read where P-423 asks for one.

---
_Generated by [Claude Code](https://claude.ai/code)_" '{body: $b}')" >/dev/null
    return $src; fi
  autoline   # OS-05: the covered line the gate wrote itself, for the record
  LABELLING=1 fresh || return 2; did_fresh=1   # review M2: queue-fresh is decided before the label goes on
  afterlabel || return 2   # P-823: the after-read label first, so a PR owing a read never carries review: approved without it
  api -X POST "$API/repos/$REPO/issues/$PR/labels" -d "$(jq -n --arg l "$LABEL" '{labels: [$l]}')" >/dev/null || { echo "#$PR: could not label"; return 2; }
  labels="$labels"$'\n'"$LABEL"; [ -z "${suites_warn:-}" ] || echo "#$PR: warning: $suites_warn"; echo "#$PR: labelled ($head has the reviewer's Approve, a green ci, and a green full run when a failed merge batch held it (P-743); no Lead-read path)"
  api -X POST "$API/repos/$REPO/issues/$PR/comments" -d "$(jq -n --arg b "**Queue gate (B194):** \`$LABEL\` put on: $appr_by, ci is green on it, no failed merge batch held it or the full run (P-731, P-743) is green on it (or the PR is records only), and no path keeps the Lead's read first (P-423, P-823)${after:+; read after: ${after// /, }}.${suites_warn:+ **Warning:** $suites_warn: warn-only for its first 24 h (P-717 (2)); then this refuses the label.}" '{body: $b}')" >/dev/null || true
  afterline; }
# P-823: a read-after PR (money, an additive migration, a public route) is labelled as any other; the Lead reads it after:
# every money PR within the hour of its merge, the others 1 in 3, chosen by the PR's number (number mod 3 = 0). One
# comment line says which, and the label "after-read: money" or "after-read: other" marks those owed: after-read-owed.sh
# lists them for the Lead until a "Lead read the diff: <head>" line (lead-read-gate.sh's form) is on the PR.
AFTER_MONEY="after-read: money"; AFTER_OTHER="after-read: other"
afterlabel() {  # before review: approved: the after-read label, or no label at all (review of #3661, Major 3)
  aline=""; alabel=""; [ -n "${after:-}" ] || return 0
  if grep -qw money <<< "$after"; then alabel=$AFTER_MONEY; aline="Lead after-read owed: ${after// /, } #$PR $head (money: within the hour of its merge)"
  elif [ $((PR % 3)) = 0 ]; then alabel=$AFTER_OTHER; aline="Lead after-read owed: ${after// /, } #$PR $head (1 in 3: its number mod 3 is 0)"
  else return 0; fi
  api -X POST "$API/repos/$REPO/issues/$PR/labels" -d "$(jq -n --arg l "$alabel" '{labels: [$l]}')" >/dev/null \
    || { echo "#$PR: could not put $alabel on, so review: approved is not put on either (the read would be lost)"; return 1; }; }
afterline() {  # after the label: the one comment line
  [ -n "${after:-}" ] || return 0
  if [ -z "$alabel" ]; then echo "#$PR: read after (${after// /, }): not drawn (1 in 3, its number mod 3 is $((PR % 3)))"
    api -X POST "$API/repos/$REPO/issues/$PR/comments" -d "$(jq -n --arg b "**Queue gate (P-823):** read after the label (${after// /, }), not drawn for the Lead's after-read (1 in 3: its number mod 3 is $((PR % 3)), not 0)." '{body: $b}')" >/dev/null || true
    return 0; fi
  api -X POST "$API/repos/$REPO/issues/$PR/comments" -d "$(jq -n --arg b "**Queue gate (P-823):** $aline. The Lead reads the diff after the label and comments \"Lead read the diff: $head\" (after-read-owed.sh lists it until then)." '{body: $b}')" >/dev/null || echo "#$PR: the after-read line could not be posted (the label $alabel still marks it)"
  echo "#$PR: $aline"; }

start() {  # the full run (comment-run.yml's "/run full": main's ci.yml by workflow_dispatch) on $head; held_rid is the failed batch run
  [ "$(echo "$pr" | jq -r '.head.repo.full_name // ""')" = "$REPO" ] || { echo "#$PR: a fork's head: no full run (comment-run.yml refuses one too)"; return 0; }
  [ "$(echo "$pr" | jq -r .state)" = open ] || { echo "#$PR: not open: no full run"; return 0; }
  [ "$(echo "$pr" | jq -r .draft)" = false ] && [ "$(echo "$pr" | jq -r .base.ref)" = main ] || { echo "#$PR: a draft, or not based on main: no full run"; return 0; }
  [[ "$head" =~ ^[0-9a-f]{40}$ && "$PR" =~ ^[1-9][0-9]{0,6}$ ]] || { echo "#$PR: no head to run"; return 0; }
  ci; [ "$ci_state" = failure ] && { echo "#$PR: ci is red on ${head:0:9}: fix it first, no full run"; return 0; }   # ~7 job-hours on code whose fast checks fail
  approved comments || { echo "#$PR: no full run: $why (ci.yml's own check reads PR comments only: a review/<PR> Approve needs the line as a comment for the full run)"; [ "$why" = "its comments cannot be read" ] && return 2; return 0; }   # ci.yml checks the same Approve again
  full "$head"; [ "$full_state" = unread ] && { echo "#$PR: no full run started: $full_why"; return 2; }   # said: the job goes red, never a silent no-start
  [ "$full_state" = none ] || { echo "#$PR: no full run started: $full_why"; return 0; }   # running, green, or red (fix and push)
  api -X POST "$API/repos/$REPO/actions/workflows/ci.yml/dispatches" -d "$(jq -n --arg p "$PR" --arg h "$head" '{ref: "main", inputs: {pr: $p, head: $h}}')" >/dev/null \
    || { echo "#$PR: the full run could not be started (GitHub refused the dispatch)"; return 2; }
  # Wait until GitHub lists it (as comment-run.yml), so a trigger right after this job sees it and does not dispatch again.
  local i=0; while [ "$i" -lt "${QG_POLL:-10}" ]; do sleep 3; full "$head"; [ "$full_state" = none ] || break; i=$((i + 1)); done
  full_state=pending; echo "#$PR: full run started on ${head:0:9} (failed merge batch run $held_rid)"
  api -X POST "$API/repos/$REPO/issues/$PR/comments" -d "$(jq -n --arg b "**Queue gate (B206):** it was in the failed merge batch run $held_rid, so the full run (every suite a batch runs, the same run \`/run full\` starts) started by itself on ${head:0:9}: \"full-run PR #$PR $head\" on [ci's page](https://github.com/$REPO/actions/workflows/ci.yml). \`review: approved\` goes on when it is green and a comment line \"Batch failures covered: $held_rid: <every failed part>\" names the batch's failures (P-731). The queue gate posts the result when it ends.

---
_Generated by [Claude Code](https://claude.ai/code)_" '{body: $b}')" >/dev/null || true; }

suitesstart() {  # OS-87 (b): a head with no pr-suites run of its own (or a skipped one) gets one, once per head, logged on the PR
  [ "$(echo "$pr" | jq -r '.head.repo.full_name // ""')" = "$REPO" ] || { echo "#$PR: a fork's head: no pr-suites run started"; return 0; }
  [ "$(echo "$pr" | jq -r .state)" = open ] && [ "$(echo "$pr" | jq -r .draft)" = false ] && [ "$(echo "$pr" | jq -r .base.ref)" = main ] || return 0
  [[ "$head" =~ ^[0-9a-f]{40}$ && "$PR" =~ ^[1-9][0-9]{0,6}$ ]] || return 0
  records && return 0   # a records-only PR runs no suite (P-822 does not ask it)
  suites "$head"
  case "$suites_state" in missing|skipped) ;; unread) echo "#$PR: no pr-suites run started: $suites_why"; return 2;; *) return 0;; esac
  approved comments || { echo "#$PR: no pr-suites run started: $why (pr-suites.yml's own check reads PR comments only)"; [ "$why" = "its comments cannot be read" ] && return 2; return 0; }   # as start(): only a reviewed head's code runs in a run of main
  api -X POST "$API/repos/$REPO/actions/workflows/pr-suites.yml/dispatches" -d "$(jq -n --arg p "$PR" --arg h "$head" '{ref: "main", inputs: {pr: $p, head: $h}}')" >/dev/null \
    || { echo "#$PR: the pr-suites run could not be started (GitHub refused the dispatch)"; return 2; }
  local i=0; while [ "$i" -lt "${QG_POLL:-10}" ]; do sleep 3; suites "$head"; case "$suites_state" in missing|skipped) ;; *) break;; esac; i=$((i + 1)); done
  echo "#$PR: pr-suites run started on ${head:0:9} (OS-87)"
  api -X POST "$API/repos/$REPO/issues/$PR/comments" -d "$(jq -n --arg b "**Queue gate (OS-87):** the head ${head:0:9} has no pr-suites run of its own (pushed while a draft, or before the gate), so one started by itself: \"pr-suites PR #$PR $head\" on [pr-suites' page](https://github.com/$REPO/actions/workflows/pr-suites.yml). P-822 reads it as this head's pr-suites; when it ends the queue gate judges the label again (the result is on that page).

---
_Generated by [Claude Code](https://claude.ai/code)_" '{body: $b}')" >/dev/null || true; }
suitesend() {  # LR-169: $1 the event of a finished workflow run. When it is the PR's own pr-suites.yml pull_request run on
  # the PR's head now, and that head's pr-suites is not green, a label kept while it ran (label-guard.sh, exit 3) comes off
  # with the P-822 comment. Green, pending, unreadable, another head or workflow, or no label: nothing is done here.
  local e=$1
  [ "$(jq -r '(.workflow_run.path // "") | split("@")[0]' "$e")" = .github/workflows/pr-suites.yml ] && [ "$(jq -r '.workflow_run.event // ""' "$e")" = pull_request ] || return 0
  load || return 2; has "$LABEL" || return 0
  [ "$(jq -r '.workflow_run.head_sha // ""' "$e")" = "$head" ] || return 0
  # The run's own conclusion counts too (breaker r2 of LR-169): a green job "pr-suites" in a run that ended red reads
  # "pending" in suites() forever, so a run that ended not green takes the label off unless the head's pr-suites is green.
  local conc; conc=$(jq -r '.workflow_run.conclusion // ""' "$e")
  suites "$head"; case "$suites_state" in success|unread) return 0;; pending) [ "$conc" = success ] && return 0;; esac
  [ "$SUITES_GATE" = warn ] && return 0
  api -X DELETE "$API/repos/$REPO/issues/$PR/labels/review%3A%20approved" >/dev/null || { echo "#$PR: could not take the label off"; return 2; }
  labels=$(grep -vxF "$LABEL" <<< "$labels"); echo "#$PR: $LABEL taken off: pr-suites ended $suites_state on ${head:0:9} (LR-169)"
  api -X POST "$API/repos/$REPO/issues/$PR/comments" -d "$(jq -n --arg b "**Queue gate (P-822, LR-169):** \`$LABEL\` removed from the head \`${head:0:9}\`: its pr-suites run ended, and pr-suites is not green: $suites_why. To label again: fix and push, or re-run its failed parts.

---
_Generated by [Claude Code](https://claude.ai/code)_" '{body: $b}')" >/dev/null || true; }
kick() {  # OS-87 (a) and (b), on a reviewer's Approve or a review label: start what the label will need and nobody starts by
  # hand (lanes cannot post "/run full"): the full run when a failed merge batch held the PR (P-743), and a missing pr-suites run
  local w=${why:-} rc=0
  if held && [ "$held_state" = failed ]; then start || rc=$?; fi
  suitesstart || rc=$?; why=$w; return $rc; }
both() {  # label, then fresh unless label already decided it; any error → 2 (review m6)
  local rc=0; did_fresh=0; label || rc=$?; [ "$did_fresh" = 1 ] || fresh || rc=$?; return $rc; }
sweep() {  # A567/A552 (Lead 19, 2 Dec): every 30 minutes (and by hand), the open unlabelled PRs into main that are drafts or
  # have a branch review/<PR> are judged as on an Approve: a push to review/<PR> starts no run here (a push event would run
  # the branch's own copy of this file), and an Approve posted while the PR was a draft is not posted again.
  local op refs n rc=0
  op=$(pages "repos/$REPO/pulls?state=open&base=main") || { echo "queue-gate: cannot list the open PRs"; return 2; }
  # One call: matching-refs is not paginated (it answers every ref whatever page= says; breaker M3 of A567)
  refs=$(api "$API/repos/$REPO/git/matching-refs/heads/review") || { echo "queue-gate: cannot list the review/<PR> branches"; return 2; }
  refs=$(jq -r '.[]? | .ref // empty' <<< "$refs" | sed -nE 's#^refs/heads/review/([1-9][0-9]{0,6})$#\1#p')
  local cand; cand=$(jq -r --arg l "$LABEL" '.[]? | select((.head.ref | startswith("mergify/")) | not) | select(any(.labels[]?; .name == $l) | not)
      | "\(.number) \(.draft)"' <<< "$op" | while read -r n d; do { [ "$d" = true ] || grep -qx "$n" <<< "$refs"; } && echo "$n"; done)
  local nc; nc=$(grep -c . <<< "$cand"; true)
  [ "$nc" -le "${QG_SWEEP_MAX:-60}" ] || echo "queue-gate: sweep: $nc PRs qualify, the newest ${QG_SWEEP_MAX:-60} are judged now ($((nc - ${QG_SWEEP_MAX:-60})) left for a later sweep)"
  for n in $(head -n "${QG_SWEEP_MAX:-60}" <<< "$cand"); do
    # One subshell per PR (review of #A567, Important 1): label() keeps state in globals (auto_line, full_rid, held_*,
    # suites_*, cs ...) that must never carry from one PR to the next, e.g. one PR's OS-05 covered line posted on another.
    ( PR=$n; TRIGGER=sweep label ) || rc=$?; done
  # P-893: the other open unlabelled PRs (not drafts, no review/<PR> branch) only get claudestatus: an approval by
  # claude[bot] starts no run here (a pull_request_review workflow would run the PR's own copy), so the sweep finds it.
  local rest; rest=$(jq -r --arg l "$LABEL" '.[]? | select((.head.ref | startswith("mergify/")) | not) | select(any(.labels[]?; .name == $l) | not)
      | select(.draft == false) | "\(.number) \(.head.sha)"' <<< "$op" | while read -r n h; do grep -qx "$n" <<< "$cand" || echo "$n $h"; done)
  while read -r n h; do [ -n "$n" ] || continue; [[ "$h" =~ ^[0-9a-f]{40}$ ]] || continue
    ( PR=$n; head=$h; claudestatus ) || rc=$?; done <<< "$(head -n "${QG_SWEEP_MAX:-60}" <<< "$rest")"
  return $rc; }
ready() {  # A567: the job "ready" (an App token in READY_TOKEN; GH_TOKEN reads and comments): mark PR ready when readyable
  # still holds now (the head is read again). Exit 0 marked; 1 refused; 2 error.
  [ -n "${READY_TOKEN:-}" ] || { echo "queue-gate: READY_TOKEN is not set"; return 2; }
  load || return 2; readyable || { echo "#$PR: not marked ready: $why"; return 1; }
  local id rh q; id=$(echo "$pr" | jq -r '.node_id // empty'); [ -n "$id" ] || { echo "#$PR: no node id"; return 2; }
  rh=$(mktemp); chmod 600 "$rh"; printf 'Authorization: Bearer %s\n' "$READY_TOKEN" > "$rh"
  q=$(jq -n --arg id "$id" '{query: "mutation($id: ID!) { markPullRequestReadyForReview(input: {pullRequestId: $id}) { pullRequest { isDraft } } }", variables: {id: $id}}')
  if ! curl -sS --max-time 60 --fail-with-body -H @"$rh" -X POST "${GRAPHQL:-${API%/}/graphql}" -d "$q" | jq -e '.errors == null and .data.markPullRequestReadyForReview.pullRequest.isDraft == false' >/dev/null 2>&1; then
    rm -f "$rh"; echo "#$PR: GitHub did not mark it ready"; return 2; fi
  rm -f "$rh"; echo "#$PR: marked ready ($appr_by)"
  # A push between the check above and the mark: the PR is ready with an unreviewed head (the label still needs an Approve
  # on it, so nothing joins the queue); said in the log and the comment, never silent (review of A567, nit 1).
  local now moved=""; now=$(api "$API/repos/$REPO/pulls/$PR" | jq -r '.head.sha // empty' 2>/dev/null)
  [ "$now" = "$head" ] || moved=" **The head moved to \`${now:0:9}\` while it was marked ready: that head has no Approve yet, so the label waits for one.**"
  [ -z "$moved" ] || echo "#$PR: the head moved to ${now:-unreadable} while it was marked ready"
  [ -z "${GITHUB_STEP_SUMMARY:-}" ] || echo "- #$PR marked ready for review: \"Reviewer: Approve $head\" names its head (A567)" >> "$GITHUB_STEP_SUMMARY"
  api -X POST "$API/repos/$REPO/issues/$PR/comments" -d "$(jq -n --arg b "**Queue gate (A567):** marked ready for review: $appr_by. ci and pr-suites start now; when they are green the queue gate judges \`$LABEL\` as usual (every check kept).$moved

---
_Generated by [Claude Code](https://claude.ai/code)_" '{body: $b}')" >/dev/null || true; }
event() {
  local e="${GITHUB_EVENT_PATH:-/dev/null}" n rc=0
  case "${GITHUB_EVENT_NAME:-}" in
    issue_comment) jq -e '.issue.pull_request != null and (.comment.body | test("reviewer:\\s*approve|batch failures covered:"; "i"))' "$e" >/dev/null || { echo "not an Approve or covered comment on a PR"; return 0; }
      PR=$(jq -r .issue.number "$e"); TRIGGER=approve both || rc=$?;;
    workflow_run)
      if [ "$(jq -r '.workflow_run.event // ""' "$e")" = workflow_dispatch ] && [ "$(jq -r '.workflow_run.path // ""' "$e" | cut -d@ -f1)" = .github/workflows/pr-suites.yml ]; then
        # OS-87: a pr-suites run the gate started ended; its PR from its name
        n=$(jq -r '.workflow_run.display_title // ""' "$e" | sed -nE 's/^pr-suites PR #([1-9][0-9]{0,6}) [0-9a-f]{40}$/\1/p')
        [ -n "$n" ] || { echo "a pr-suites run by hand that is not the gate's"; return 0; }
        PR=$n; TRIGGER=suites both || rc=$?; return $rc
      fi
      if [ "$(jq -r '.workflow_run.event // ""' "$e")" = workflow_dispatch ]; then   # CI-PRE: a full run ended; its PR from its name
        n=$(jq -r '.workflow_run.display_title // ""' "$e" | sed -nE 's/^full-run PR #([1-9][0-9]{0,6}) [0-9a-f]{40}$/\1/p')
        [ -n "$n" ] || { echo "a run by hand that is not a full run"; return 0; }
        PR=$n; TRIGGER=full both || rc=$?; return $rc
      fi
      for n in $(jq -r '.workflow_run.pull_requests[].number' "$e"); do PR=$n; suitesend "$e" || rc=$?; both || rc=$?; done;;   # a fork PR has none: no queue-fresh (fails closed)
    pull_request_target) PR=$(jq -r .pull_request.number "$e")
      if [ "$(jq -r '.action + " " + (.label.name // "")' "$e")" = "labeled dequeued" ]; then   # B206 part 2: Mergify dequeued it
        load || return 2; held || { echo "#$PR: dequeued, but its merge batches cannot be read: $why"; return 2; }
        [ "$held_state" = failed ] || { echo "#$PR: dequeued with no failed batch (a conflict or by hand): no full run"; return 0; }
        # The label comes off (part 2 review M1): a fix pushed and approved would otherwise keep it and rejoin the queue
        # without the covered line. The way back is the label, which asks the full run and the line.
        # LR-189 (#4174, 28 Nov): Mergify writes "dequeued" again on a PR it still counts dequeued (after the label was
        # taken off by hand, or on a requeue), so this event also comes when the failed batch is already covered. A covered
        # newest failed batch (a write-access line or OS-05's green full run) with the full run green on this head keeps
        # the label: nothing is left to ask, and taking it off again only dequeues the PR. A newer failed batch is not covered.
        if has "$LABEL" && covered && fullproof "$head"; then echo "#$PR: dequeued, $LABEL kept: the failed merge batch run $held_rid is covered and nothing more is asked of ${head:0:9} (a green full run, or a records PR) (LR-189)"; return 0; fi
        # LR-191 (#4203 review): when covered() could not read the failed batch's jobs or the PR's comments, the label is
        # kept and the job is red (exit 2): covered()'s own reads never take a covered PR out of the queue unseen (autocover's
        # reads too since LR-193, and the full runs on the line below). A missing part or a missing line still takes it off.
        if has "$LABEL" && [ -n "${cov_unread:-}" ]; then echo "#$PR: dequeued, $LABEL kept: ${cov_why:-$why}; the job is red until it can be read (LR-191)"; return 2; fi
        # LR-193 (#4235 review, Lead 17): the full runs on the head cannot be read (autocover's or fullproof's full()): the same.
        if has "$LABEL" && [ "${full_state:-}" = unread ]; then echo "#$PR: dequeued, $LABEL kept: ${full_why:-the full runs cannot be read}; the job is red until it can be read (LR-193)"; return 2; fi
        if has "$LABEL"; then
          api -X DELETE "$API/repos/$REPO/issues/$PR/labels/review%3A%20approved" >/dev/null || { echo "#$PR: could not take the label off"; return 2; }
          labels=$(grep -vxF "$LABEL" <<< "$labels"); echo "#$PR: $LABEL taken off (failed merge batch run $held_rid)"
        fi
        start || rc=$?; return $rc
      fi
      # OS-87 (a): a review label put on (a person's, after the Lead's read): start what the label guard will ask for
      if [ "$(jq -r '.action + " " + (.label.name // "")' "$e")" = "labeled $LABEL" ]; then load || return 2; TRIGGER=label kick || rc=$?; fi
      fresh || rc=$?;;
    push|schedule|workflow_dispatch) local ns; ns=$(pages "repos/$REPO/issues?state=open&labels=review%3A%20approved") || { echo "queue-gate: cannot list the labelled PRs"; return 2; }
      for n in $(echo "$ns" | jq -r '.[] | select(.pull_request) | .number'); do PR=$n; fresh || rc=$?; done
      [ "${GITHUB_EVENT_NAME:-}" = push ] || sweep || rc=$?;;
    *) echo "queue-gate: event ${GITHUB_EVENT_NAME:-none} is not handled"; return 2;;
  esac; return $rc; }

case "${1:-}" in
  label|fresh|ready) "$1"; exit $?;;
  start) load || exit 2; held || { echo "$why"; exit 2; }; [ "$held_state" = failed ] || { echo "#$PR: no failed merge batch holds it: no full run"; exit 0; }; start; exit $?;;
  proof) load || exit 2; [ -n "${HEADS:-}" ] || { echo "queue-gate: HEADS is not set"; exit 2; }
    # shellcheck disable=SC2086
    fullproof $HEADS || { echo "$why"; exit 1; }
    # P-822: a label just put on (a person's, after the Lead's read) needs pr-suites green on the head itself, as the
    # gate's own does (breaker m1: never on an older commit of the walk back). HEADS starts with the head.
    # LR-169: 3 only while the PR's own pull_request pr-suites run on the head is on its way (prpending: suites_inflight), the
    # one pending whose end suitesend() judges; label-guard.sh keeps the label. Every other pending still refuses (review r1).
    # The batch rule below is still asked before a 3 (breaker of LR-169, C).
    hold=""
    if [ "${RELABEL:-}" = 1 ]; then suitesok "$(awk '{print $1}' <<< "$HEADS")" || { [ "$suites_state" = unread ] && { echo "$why"; exit 2; }; [ "${suites_inflight:-}" = 1 ] || { echo "$why"; exit 1; }; hold=$why; }; fi
    # RELABEL (the label just put on) or a PR Mergify dequeued (B206 part 2 review M1): the batch rule too.
    if [ "${RELABEL:-}" = 1 ] || has dequeued; then covered || { echo "$why"; exit 1; }; fi
    [ -n "$hold" ] && { echo "$hold"; exit 3; }; exit 0;;
  # 3, not 1, when the full runs or (inside the full-run rule, P-743) the merge batches could not be read: label-sweep.sh
  # then keeps the label and tries again. covered()'s own unreadable batches (records PRs) stay 1.
  # With LABELED_AT (label-sweep.sh: a label a workflow's token put on, which starts no label-guard run), the batch rule
  # is asked too, for a batch that failed before that label (breaker R2-M2: a side branch's workflow can label any PR).
  eligible) load || exit 2; judge && { [ -z "${LABELED_AT:-}" ] || covered; } && { echo "#$PR: eligible"; exit 0; }; echo "#$PR: not eligible: $why"; { [ "${full_state:-}" = unread ] || [ "${suites_retry:-}" = 1 ] || [ "${rb_unread:-}" = 1 ]; } && exit 3; exit 1;;
  event) event; exit $?;;
  *) echo "usage: queue-gate.sh label|fresh|ready|eligible|proof|start|event"; exit 2;;
esac
