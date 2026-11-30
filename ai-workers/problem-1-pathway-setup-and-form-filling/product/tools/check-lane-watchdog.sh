#!/usr/bin/env bash
# Throughput panel change 4 (30 Nov, lab lane L2): the test of product/tools/lane-watchdog.py and its routine prompt
# (ops/lane-watchdog-routine.md). Fixture PRs at a fixed clock; a stand-in gh logs the posts. US$0, no network.
#   bash product/tools/check-lane-watchdog.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
LW="$TOOLS/lane-watchdog.py"; RT="$TOOLS/../ops/lane-watchdog-routine.md"
W=$(mktemp -d "${TMPDIR:-/tmp}/lwd.XXXXXXXX") && [ -d "$W" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$W"' EXIT
NOW=1764500000; iso() { python3 -c "import datetime,sys; print(datetime.datetime.fromtimestamp($NOW - int(sys.argv[1]) * 60, datetime.timezone.utc).isoformat().replace('+00:00','Z'))" "$1"; }
A=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa; B=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb; C=cccccccccccccccccccccccccccccccccccccccc
cat > "$W/prs.json" <<J
[{"number": 101, "title": "runtime: R1.9 part 2", "headRefName": "claude/quiet-lane", "headSha": "$A", "pushedAt": "$(iso 91)", "labels": []},
 {"number": 102, "title": "screens: R1.8", "headRefName": "claude/busy-lane", "headSha": "$B", "pushedAt": "$(iso 30)", "labels": []},
 {"number": 103, "title": "lead: records", "headRefName": "lead/2026-11-30", "headSha": "$C", "pushedAt": "$(iso 300)", "labels": []},
 {"number": 104, "title": "forms: queued", "headRefName": "claude/queued-lane", "headSha": "$C", "pushedAt": "$(iso 300)", "labels": ["queued"]},
 {"number": 105, "title": "runtime: red", "headRefName": "claude/red-lane", "headSha": "$C", "pushedAt": "$(iso 200)", "labels": ["review: approved"], "failed": ["fast", "packs (3)"]},
 {"number": 106, "title": "runtime: approved", "headRefName": "claude/approved-lane", "headSha": "$C", "pushedAt": "$(iso 200)", "labels": ["review: approved"]},
 {"number": 107, "title": "screens: woken", "headRefName": "claude/woken-lane", "headSha": "$B", "pushedAt": "$(iso 500)", "labels": [], "woken": ["$B"]}]
J
mkdir -p "$W/bin"; printf '#!/usr/bin/env bash\nprintf "%%s\\n" "$*" >> "%s"\n[ -z "${FAKE_FAIL:-}" ] || exit 1\necho "{}"\n' "$W/log" > "$W/bin/gh"; chmod +x "$W/bin/gh"
run() { : > "$W/log"; LANE_WATCHDOG_GH="$W/bin/gh" python3 -I "$LW" --prs "$W/prs.json" --now "$NOW" --app-view "$W/none" "$@" > "$W/out" 2>&1; echo $?; }

rc=$(run)
ok "done when: a lane PR with no push for 91 min (#101) is named" "$([ "$rc" = 0 ] && grep -q '^QUIET #101 .*no push for 1 h 31 min on aaaaaaaaa' "$W/out" && echo 1 || echo 0)" "rc $rc; $(cat "$W/out")"
ok "done when: one pushed 30 min ago (#102) is not" "$(grep -q '#102' "$W/out" && echo 0 || echo 1)" "$(cat "$W/out")"
ok "a records branch (lead/...), a queued PR and an approved PR with nothing failed are not lane work to wake (#103 #104 #106)" "$(grep -qE '#10(3|4|6)\b' "$W/out" && echo 0 || echo 1)" "$(cat "$W/out")"
ok "an approved PR whose head has failed parts is named with them (#105)" "$(grep -q '^QUIET #105 .*failed: fast, packs (3)' "$W/out" && echo 1 || echo 0)" "$(grep 105 "$W/out")"
ok "without --post nothing is posted; the summary counts 4 lane PRs, 3 quiet" "$([ ! -s "$W/log" ] && grep -q '^lane-watchdog: 4 lane PRs open, 3 with no push for 90 min or more, 0 woken$' "$W/out" && echo 1 || echo 0)" "$(tail -1 "$W/out"); $(cat "$W/log")"
rc=$(run --post)
ok "--post: one comment on each quiet head not yet woken (#101, #105), none on #107 (its head named before) or #102" "$([ "$rc" = 0 ] && [ "$(grep -c 'issues/.*/comments' "$W/log")" = 2 ] && grep -q 'issues/101/comments' "$W/log" && grep -q 'issues/105/comments' "$W/log" && grep -q '^QUIET #107 .*already woken for this head' "$W/out" && echo 1 || echo 0)" "$(cat "$W/log"; cat "$W/out")"
ok "--post: a head with failed parts gets \"/rerun failed\" as the comment's first line (comment-run.yml); a green one does not" "$(grep -q 'issues/105/comments -f body=/rerun failed$' "$W/log" && ! grep -A0 'issues/101/comments' "$W/log" | grep -q 'rerun' && echo 1 || echo 0)" "$(cat "$W/log")"
ok "--post: the comment names the head commit in full (the memory a fresh session reads back)" "$(grep -q "$A" "$W/log" && echo 1 || echo 0)" "$(cat "$W/log")"
rc=$(run --post --max 1)
ok "--max 1: one post, the next quiet PR named but not woken" "$([ "$(grep -c 'comments' "$W/log")" = 1 ] && grep -q 'not woken (1 posts this run already)' "$W/out" && echo 1 || echo 0)" "$(cat "$W/out")"
rc=$(FAKE_FAIL=1 run --post)
ok "a failed post is an ACT on the line, never \"woken\"; the run still ends 0" "$([ "$rc" = 0 ] && grep -q 'ACT: the wake comment failed' "$W/out" && grep -q ', 0 woken$' "$W/out" && echo 1 || echo 0)" "$(cat "$W/out")"
rc=$(run --quiet 20)
ok "--quiet 20 names #102 (30 min) too" "$(grep -q '^QUIET #102' "$W/out" && echo 1 || echo 0)" "$(cat "$W/out")"
printf '{"not": "a list"}' > "$W/bad.json"; rc=$(LANE_WATCHDOG_GH="$W/bin/gh" python3 -I "$LW" --prs "$W/bad.json" --now "$NOW" > "$W/out" 2>&1; echo $?)
ok "unreadable input: exit 2, said (ACT), nothing judged" "$([ "$rc" = 2 ] && grep -q '^ACT   lane-watchdog: the open PRs could not be read' "$W/out" && echo 1 || echo 0)" "rc $rc; $(cat "$W/out")"
ok "merge-wake.py stays a script (its main runs only when run, so lane-watchdog can import its helpers)" "$(grep -q '^if __name__ == "__main__":' "$TOOLS/merge-wake.py" && grep -q 'merge-wake.py' "$LW" && echo 1 || echo 0)" ""

# The routine prompt passes routine-check.py (turn cap and run log, LR-104), as an enabled 30-minute routine.
python3 - "$RT" "$W/routines.json" <<'PY'
import json, re, sys
t = open(sys.argv[1]).read(); m = re.search(r"## The prompt\s*\n```\n(.*?)\n```", t, re.S)
json.dump({"data": [{"name": "Lane watchdog", "enabled": True, "cron_expression": "*/30 * * * *", "prompt": m.group(1) if m else ""}]}, open(sys.argv[2], "w"))
PY
python3 -I "$TOOLS/routine-check.py" "$W/routines.json" > "$W/out" 2>&1; rc=$?
ok "done when: routine-check.py exits 0 on the routine prompt (a turn cap, a run log)" "$([ "$rc" = 0 ] && grep -q '^routine Lane watchdog (\*/30 \* \* \* \*): ok$' "$W/out" && echo 1 || echo 0)" "rc $rc; $(cat "$W/out")"
ok "the prompt runs lane-watchdog.py --fetch --post from origin/main and does nothing else" "$(grep -q 'lane-watchdog.py --fetch --post' "$RT" && grep -q 'git checkout -q origin/main' "$RT" && grep -q 'Do nothing else' "$RT" && echo 1 || echo 0)" ""
finish
