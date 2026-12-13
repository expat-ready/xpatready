#!/usr/bin/env bash
# ready-opener.sh (P-917) on fixtures: a stand-in gh answered from files, every write call logged. Proves: a draft
# claude/ PR whose last reviewer verdict is "Reviewer: Approve <full current head>" is marked ready (one GraphQL call,
# nothing else: no label, no approval, no merge); an Approve of an older head, a short SHA, a later Request changes, a
# line not starting with "Reviewer:", or an Approve by a non-member does not; a gate file (.github, .claude, tools,
# Mergify, CODEOWNERS, settings, and every path .claude/approvals.yml blocks, a rename's old side too) keeps it a draft
# and says the founder is needed; a Lead-read path (migration, money, permission) needs "Lead read the diff: <full
# head>" by a member, never edited, outside code; a head that moved before the call changes nothing, and one that moved
# during it goes back to draft; not a draft, closed, a fork, another branch, an incomplete file list: no change; a
# refused App fails red naming both causes, never printing the token; an approved draft authored by a person (not a
# Bot) gets a warning and no call, a Bot's is marked ready. Then ready-opener.yml's shape.
#   bash product/tools/check-ready-opener.sh
# US$0, no network.
set -u
. "$(dirname "$0")/guard-test-lib.sh"
command -v jq >/dev/null || { echo "jq is missing; nothing was checked"; exit 2; }
T=$(mktemp -d "${TMPDIR:-/tmp}/ready.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/fx"
cat > "$T/bin/gh" <<'G'
#!/usr/bin/env bash
# gh api [-X M] [--paginate] PATH [-f k=v]... [--jq Q]
[ "$1" = api ] || { echo "unexpected gh $*" >> "$FX/log"; exit 1; }; shift
m=GET; p=""; q="."; query=""
while [ $# -gt 0 ]; do case "$1" in -X) m=$2; shift;; --input) shift;; --paginate) ;; -f) case "$2" in query=*) query=${2#query=};; esac; shift;; --jq) q=$2; shift;; *) p=$1;; esac; shift; done
case "$m $p" in
  "GET repos/o/r/pulls/7")
    n=$(( $(cat "$FX/reads" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$FX/reads"
    if [ "$n" -ge 2 ] && [ -n "${MOVE_TO:-}" ]; then jq --arg h "$MOVE_TO" '.head.sha = $h' "$FX/pr.json" | jq -r "$q"
    else jq -r "$q" "$FX/pr.json"; fi;;
  "GET repos/o/r/pulls/7/files?per_page=100"|"GET repos/o/r/pulls/7/files?per_page=100&page=1")
    [ -n "${FAIL_FILES:-}" ] && { echo 'gh: Server Error (HTTP 502)' >&2; exit 1; }; jq -c "$q" "$FX/files.json";;
  "GET repos/o/r/issues/7/comments?per_page=100"|"GET repos/o/r/issues/7/comments?per_page=100&page=1") jq -c "$q" "$FX/comments.json";;
  "GET repos/o/r/commits/"*"/check-runs?check_name=reviewer-gate&app_id=99&filter=latest")   # LAB-AUT-1: the App's run on the head
    if [ -s "$FX/runs.json" ]; then cat "$FX/runs.json"; else echo '{"check_runs": []}'; fi;;
  "POST repos/o/r/check-runs"|"PATCH repos/o/r/check-runs/"*) echo "$m $p $(cat)" >> "$FX/log"; echo '{}';;
  "GET repos/o/r/pulls/7/reviews?per_page=100&page=1") if [ -s "$FX/reviews.json" ]; then cat "$FX/reviews.json"; else echo '[]'; fi;;   # reviewer-gate.py (P-964)
  "GET repos/o/r/commits/"*) c="$FX/commit-${p#repos/o/r/commits/}.json"   # PIPE-247c: a commit of its own, else the shared one, else one parent
    if [ -s "$c" ]; then cat "$c"; elif [ -s "$FX/commit.json" ]; then cat "$FX/commit.json"; else echo '{"parents": [{"sha": "0000000000000000000000000000000000000001"}], "files": []}'; fi;;
  "GET repos/o/r/compare/"*) c="$FX/cmp-${p#repos/o/r/compare/}.json"; [ -s "$c" ] || { echo 'gh: Not Found (HTTP 404)' >&2; exit 1; }; cat "$c";;
  "GET repos/o/r/contents/"*) [ -s "$FX/staged.md" ] || { echo 'gh: Not Found (HTTP 404)' >&2; exit 1; }
    jq -n --arg c "$(base64 -w0 < "$FX/staged.md")" '{encoding: "base64", content: $c}';;
  "GET graphql")   # gh api graphql with -f defaults to POST; the stand-in reads it here
    [ -n "${REFUSE:-}" ] && { echo 'gh: Resource not accessible by integration (HTTP 403)' >&2; exit 1; }
    case "$query" in
      *markPullRequestReadyForReview*) echo "READY" >> "$FX/log"
        h=${ANSWER_HEAD:-$(jq -r .head.sha "$FX/pr.json")}
        jq -n --arg h "$h" '{data: {markPullRequestReadyForReview: {pullRequest: {isDraft: false, headRefOid: $h}}}}' | jq -r "$q";;
      *convertPullRequestToDraft*) echo "DRAFT" >> "$FX/log"
        echo '{"data": {"convertPullRequestToDraft": {"pullRequest": {"isDraft": true}}}}' | jq -r "$q";;
      *) echo "unexpected graphql $query" >> "$FX/log"; exit 1;;
    esac;;
  *) echo "unexpected $m $p" >> "$FX/log"; exit 1;;
esac
G
chmod +x "$T/bin/gh"
export FX="$T/fx" PATH="$T/bin:$PATH"
P="ai-workers/problem-1-pathway-setup-and-form-filling"
H=$(printf 'a1%.0s' {1..20}); OLD=$(printf 'b2%.0s' {1..20}); NEW=$(printf 'c3%.0s' {1..20})   # full 40-hex heads
APP="$P/prototype/studio/web/src/features/x/page.tsx"

# pr [draft] [state] [head repo] [branch] [changed_files]
pr() { jq -n --argjson d "${1:-true}" --arg s "${2:-open}" --arg r "${3:-o/r}" --arg b "${4:-claude/runtime-x}" --arg h "$H" --arg n "${5:-}" \
  --arg al "${AUTHOR:-qa-pr-opener[bot]}" --arg at "${AUTHOR_TYPE:-Bot}" \
  '{state: $s, draft: $d, node_id: "PR_node7", base: {ref: "main"}, user: {login: $al, type: $at}, head: {sha: $h, ref: $b, repo: {full_name: $r}}, changed_files: 0} | .changed_files = (if $n == "" then null else ($n|tonumber) end)' > "$FX/pr.json"; }
files() { printf '%s\n' "$@" | jq -R . | jq -s 'map({filename: .})' > "$FX/files.json"; fixn; }
fixn() { [ "$(jq -r .changed_files "$FX/pr.json")" = null ] && jq --argjson n "$(jq length "$FX/files.json")" '.changed_files = $n' "$FX/pr.json" > "$FX/pr.tmp" && mv "$FX/pr.tmp" "$FX/pr.json"; return 0; }
: > "$FX/comments.json.list"
cm() { jq -n --arg b "$1" --arg a "${2:-OWNER}" --arg u "${3:-}" '{body: $b, author_association: $a, created_at: "2026-12-05T02:40:00Z", updated_at: (if $u == "" then "2026-12-05T02:40:00Z" else $u end), user: {login: "x"}}'; }
comments() { if [ $# = 0 ]; then echo '[]'; else printf '%s\n' "$@" | jq -s .; fi > "$FX/comments.json"; }
run() { : > "$FX/log"; rm -f "$FX/reads"; out=$(RUNNER_TEMP="$T" REPO=o/r PR=7 bash "$TOOLS/ready-opener.sh" 2>&1); rc=$?; }
ready() { [ $rc = 0 ] && [ "$(cat "$FX/log")" = READY ]; }
none() { [ $rc = 0 ] && [ ! -s "$FX/log" ]; }
said() { grep -q -- "$1" <<< "$out"; }

pr; files "$APP"; comments "$(cm "Reviewer: Approve $H")"; run
ok "Approve on the exact head, app code -> marked ready" "$(ready && said 'marked ready' && echo 1)" "rc=$rc $out $(cat "$FX/log")"
ok "one GraphQL call, nothing else (no label, no approval, no merge)" "$( [ "$(grep -c . "$FX/log")" = 1 ] && echo 1)" "$(cat "$FX/log")"
comments "$(cm "**Reviewer: Approve** \`$H\`.")"; run
ok "markdown around the Approve line is ignored, as queue-blocked.py reads it" "$(ready && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $OLD")"; run
ok "Approve on an older head -> stays a draft" "$(none && said 'no .Reviewer: Approve' && echo 1)" "rc=$rc $out"
comments "$(cm "Reviewer: Approve ${H:0:9}")"; run
ok "Approve naming a short SHA of the head -> stays a draft" "$(none && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H")" "$(cm "Reviewer: Request changes $H — round 2")"; run
ok "a later Request changes on the head outranks the Approve -> stays a draft" "$(none && said 'last: Reviewer: Request changes' && echo 1)" "$out"
comments "$(cm "Reviewer: Request changes $OLD")" "$(cm "Reviewer: Approve $H")"; run
ok "Request changes on an older head does not block the Approve on this one" "$(ready && echo 1)" "$out"
comments "$(cm "Fine by me. Reviewer: Approve $H")"; run
ok "an Approve not starting its line -> stays a draft" "$(none && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H" NONE)"; run
ok "an Approve by a non-member (NONE) -> stays a draft" "$(none && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H" CONTRIBUTOR)"; run
ok "an Approve by a CONTRIBUTOR -> stays a draft" "$(none && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H" MEMBER)"; run
ok "an Approve by a MEMBER counts" "$(ready && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H" COLLABORATOR)"; run
ok "an Approve by a COLLABORATOR counts" "$(ready && echo 1)" "$out"

comments "$(cm "Reviewer: Approve $H")"
for f in .github/workflows/x.yml .githooks/pre-push .claude/settings.json "$P/.claude/skills/a/SKILL.md" "$P/product/tools/x-guard.sh" "$P/product/tools/stop-check.sh" \
         .mergify.yml CODEOWNERS docs/CODEOWNERS CLAUDE.md "$P/AGENTS.md" REVIEW.md "$P/prototype/studio/.vscode/settings.json" \
         "$P/prototype/studio/tools/gate-b.mjs"; do
  pr; files "$APP" "$f"; run
  ok "gate file $f -> stays a draft, the founder is needed" "$(none && said 'gate files need the founder' && echo 1)" "rc=$rc $out"
done
jq -n --arg a "$APP" '[{filename: $a, previous_filename: ".github/workflows/old.yml"}]' > "$FX/files.json"; pr; fixn; run
ok "a rename out of a gate file counts as a gate file" "$(none && said 'gate files need the founder' && echo 1)" "$out"
# LAB-AUT-0: a product/tools/ helper that approvals.yml does not block is not a gate file (it takes the reviewed path)
pr; files "$APP" "$P/product/tools/flow-report.py"; comments "$(cm "Reviewer: Approve $H")" "$(cm "Lead read the diff: $H")"; run
ok "a tools helper approvals.yml does not block -> marked ready with the Lead's read, no founder (LAB-AUT-0)" "$(ready && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H")"

# Every path .claude/approvals.yml blocks is a gate file here too (the list cannot drift silently).
if python3 -c 'import yaml' 2>/dev/null; then
  ex=$(python3 -I - "$TOOLS/../../../../.claude/approvals.yml" <<'PY'
import sys, yaml
for r in yaml.safe_load(open(sys.argv[1]))["rules"]:
    if (r.get("verdict") or {}).get("claude") == "blocks":
        for g in r.get("paths") or []:
            if not g.startswith("!"):
                print(g.replace("**/", "a/b/").replace("**", "c/d.txt").replace("*", "e-guard-f"))
PY
)
  nb=0; miss=""
  while IFS= read -r f; do [ -n "$f" ] || continue; nb=$((nb + 1)); pr; files "$APP" "$f"; run; none && said 'gate files need the founder' || miss="$miss $f"; done <<< "$ex"
  ok "every path approvals.yml blocks ($nb examples) keeps the PR a draft" "$( [ "$nb" -gt 20 ] && [ -z "$miss" ] && echo 1)" "missed:$miss (n=$nb)"
else
  ok "PyYAML for the approvals.yml cross-check" 0 "PyYAML is missing (pip install pyyaml==6.0.2)"
fi

# The glob parser cannot fail open: a stray quote in a comment loses no path, and the inline paths: [..] form is read
# (review of dd2b6a20, finding 2). It runs the opener's own blocked_globs() on a copy of approvals.yml.
pq=$(python3 -I - "$TOOLS/ready-opener.sh" "$TOOLS/../../../../.claude/approvals.yml" <<'PY'
import os, re, sys, tempfile, fnmatch
src = open(sys.argv[1]).read(); code = src[src.index("def blocked_globs"):src.index("BLOCKED = blocked_globs()")]
real = open(sys.argv[2]).read()
def run(txt):
    t = tempfile.mkdtemp(); os.makedirs(t + "/.claude"); here = t + "/a/b/c/d"; os.makedirs(here)
    open(t + "/.claude/approvals.yml", "w").write(txt); g = {"re": re, "os": os, "here": here}; exec(code, g); return g["blocked_globs"]() or []
base = run(real)
bad = run(re.sub(r"(\n\s*# LAB-AUT-0 \(founder)", r'\1 "', real, count=1))
inl = run(real.replace('paths: ["**/.claude/**"]', 'paths: ["**/.claude/**", "x/y.sh"]'))
odd = run(real.replace('      - "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/ready-opener.sh"', "      - 'ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/ready-opener.sh'", 1))
ok = len(base) > 20 and sorted(bad) == sorted(base) and "x/y.sh" in inl and odd == []
print(1 if ok else 0, len(base), len(bad))
PY
)
ok "a stray quote in a comment drops no blocked path; the inline form is read; an unreadable list line fails closed" "$( [ "${pq%% *}" = 1 ] && echo 1)" "$pq"

# Caller evidence (review of dd2b6a20 finding 1; of 958a5f16 findings 1-3): every product/tools file that a
# workflow, .mergify.yml, a settings hook or .githooks names (comments dropped), and every callee of those or of a
# blocked script followed to the end, is blocked by approvals.yml. The exemption is by role, not by name: only a test
# that a .github workflow names directly (check-*, test-*) stays on the reviewed path, and it is not followed; a file
# reached as a callee is required whatever its name (sle-watch.py runs in the Stop hook through question-gate.py,
# check-glossary.py fails ci through check-docs.sh). TEXT_ONLY lists names that appear in a blocked file only as text.
cat > "$T/callers.py" <<'PY'
import glob, os, re, sys, fnmatch
T, Y = sys.argv[1], sys.argv[2]; R = os.path.normpath(T + "/../../../..")
P = "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/"
TEXT_ONLY = {  # mentioned, never run or imported, by the blocked file named; one line of reason each
    "lead-watch.sh": "lead-check-guard.sh and app-view.js name it in messages and comments only",
    "lane-start-watch.py": "lead-check-guard.sh and app-view.js name it in messages and comments only",
    "check-select-suites.sh": "ci-and-lists.mjs names it inside test strings only",
    "gh_graphql.py": "sle-watch.py loads it only in fetch(), which lead-watch.sh runs; question-gate.py uses ts, QUESTION, ANSWER",
}
tools = {f for f in os.listdir(T) if os.path.isfile(os.path.join(T, f))}
NAME = re.compile(r"(?<![\w.-])(" + "|".join(sorted(map(re.escape, tools), key=len, reverse=True)) + r")(?![\w-])")
def text(f):  # comments and docstrings dropped: a "Test: check-x.sh" note there is text, not a call
    s = open(f, encoding="utf-8", errors="ignore").read()
    if f.endswith(".py"): s = re.sub(r'(?s)("""|\'\'\').*?\1', "", s)
    if f.endswith((".js", ".mjs", ".ts")): s = re.sub(r"(?s)/\*.*?\*/", "", re.sub(r"(^|\s)//.*", "", s, flags=re.M))
    return "\n".join(re.sub(r"(^|\s)#.*", "", l) for l in s.split("\n"))
def names(f): return set(NAME.findall(text(f)))
wf = glob.glob(R + "/.github/workflows/*.yml")
hooks = [R + "/.mergify.yml", R + "/.claude/settings.json"] + glob.glob(R + "/.githooks/*")
ci_named = set().union(*[names(f) for f in wf if os.path.exists(f)])
hook_named = set().union(*[names(f) for f in hooks if os.path.exists(f)])
y = open(Y).read(); gl = []
for r in re.split(r"\n  - purpose:", y)[1:]:
    if re.search(r"verdict:\s*\{\s*claude:\s*blocks\s*\}", r): gl += re.findall(r'^\s*-\s*"([^"\n]+)"', r, re.M) + re.findall(r'"([^"\n]+)"', (re.search(r"paths:\s*\[([^\]\n]*)\]", r) or re.match("", "")).group(1) if re.search(r"paths:\s*\[", r) else "")
blocked = {t for t in tools if any(fnmatch.fnmatchcase(P + t, g) for g in gl)}
ci_test = {f for f in ci_named - hook_named - blocked if re.match(r"(check|test)-", f)}  # role: a test ci runs
front, done = (ci_named | hook_named | blocked) - ci_test, set()
while front - done:  # follow callees to the end: what a named or blocked script runs decides too
    s = (front - done).pop(); done.add(s)
    front |= names(os.path.join(T, s)) - set(TEXT_ONLY)
print(" ".join(sorted(f for f in front if f not in blocked)))
PY
ce=$(python3 -I "$T/callers.py" "$TOOLS" "$TOOLS/../../../../.claude/approvals.yml")
ok "every tools file the pipeline or a hook names or runs is blocked by approvals.yml (callees followed whatever their name; only tests a workflow names directly excepted)" "$( [ -z "$ce" ] && echo 1)" "unblocked: $ce"
# Fixtures: unblock each file found by review of 958a5f16 in a copy of approvals.yml; the test must name it.
for f in sle-watch.py check-glossary.py; do
  grep -v "product/tools/$f\"" "$TOOLS/../../../../.claude/approvals.yml" > "$T/approvals-$f.yml"
  cf=$(python3 -I "$T/callers.py" "$TOOLS" "$T/approvals-$f.yml")
  ok "fixture: $f taken off approvals.yml is caught by the caller test" "$( [ "$cf" = "$f" ] && echo 1)" "got: $cf"
done

MIG="$P/prototype/studio/api/prisma/migrations/20261205_x/migration.sql"
MONEY="$P/prototype/studio/api/src/features/fees/fee-table.ts"
PERM="$P/prototype/studio/api/src/features/permissions/keys.ts"
for f in "$MIG" "$MONEY" "$PERM"; do
  pr; files "$APP" "$f"; comments "$(cm "Reviewer: Approve $H")"; run
  ok "Lead-read path $(basename "$(dirname "$f")")/$(basename "$f") without a Lead read -> stays a draft" "$(none && said 'Lead-read path' && echo 1)" "rc=$rc $out"
  comments "$(cm "Reviewer: Approve $H")" "$(cm "Lead read the diff: $H")"; run
  ok "... with 'Lead read the diff: <head>' -> marked ready" "$(ready && said 'Lead read' && echo 1)" "rc=$rc $out"
done
files "$APP" "$MIG"
comments "$(cm "Reviewer: Approve $H")" "$(cm "Lead read the diff: $OLD")"; run
ok "a Lead read of an older head -> stays a draft" "$(none && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H")" "$(cm "Lead read the diff: ${H:0:9}")"; run
ok "a Lead read naming a short SHA -> stays a draft" "$(none && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H")" "$(cm "Lead read the diff $H.")"; run
ok "colon-less 'Lead read the diff <head>.' counts (queue-blocked.py's form)" "$(ready && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H")" "$(cm "Lead read: OK $H")"; run
ok "'Lead read: OK <head>' counts (queue-blocked.py's form)" "$(ready && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H")" "$(cm "Read it. Lead read the diff: $H")"; run
ok "a Lead read not alone on its line -> stays a draft" "$(none && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H")" "$(cm $'```\nLead read the diff: '"$H"$'\n```')"; run
ok "a Lead read inside a code block -> stays a draft" "$(none && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H")" "$(cm "<!-- Lead read the diff: $H -->")"; run
ok "a Lead read inside an HTML comment -> stays a draft" "$(none && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H")" "$(cm "Lead read the diff: $H" OWNER "2026-12-05T02:50:00Z")"; run
ok "an edited Lead read comment -> stays a draft" "$(none && echo 1)" "$out"
comments "$(cm "Reviewer: Approve $H")" "$(cm "Lead read the diff: $H" NONE)"; run
ok "a Lead read by a non-member -> stays a draft" "$(none && echo 1)" "$out"
comments "$(cm "Lead read the diff: $H")"; run
ok "a Lead read with no Approve -> stays a draft" "$(none && echo 1)" "$out"

# PIPE-GATE-BOT (reviewer-gate.py, founder 12 Dec option (b)): no comment line; claude[bot]'s APPROVED review on the
# exact head passes alone; the .approve file is not read, whatever it holds.
rv() { jq -n --arg h "$1" --arg s "${2:-APPROVED}" '[{user: {login: "claude[bot]", type: "Bot"}, state: $s, commit_id: $h, submitted_at: "2026-12-08T10:00:00Z"}]' > "$FX/reviews.json"; }
pr; files "$APP"; comments; rv "$H"; rm -f "$FX/staged.md"; run
ok "PIPE-GATE-BOT: claude[bot] APPROVED on the head, no .approve file -> marked ready" "$(ready && said 'claude.bot. APPROVED' && echo 1)" "rc=$rc $out"
printf 'Fresh review done.\n\nReviewer: Changes %s\n' "$H" > "$FX/staged.md"; run
ok "PIPE-GATE-BOT: a malformed .approve file is ignored -> marked ready" "$(ready && echo 1)" "rc=$rc $out"
rv "$OLD"; run
ok "PIPE-GATE-BOT: claude[bot]'s approval on an older commit -> stays a draft" "$(none && echo 1)" "rc=$rc $out"
rv "$H" CHANGES_REQUESTED; printf 'Reviewer: Approve %s\n' "$H" > "$FX/staged.md"; run
ok "PIPE-GATE-BOT: claude[bot] requested changes on the head, a staged line does not help -> stays a draft" "$(none && echo 1)" "rc=$rc $out"
rm -f "$FX/reviews.json" "$FX/staged.md" "$FX/commit.json"

# PIPE-247c (P-973 (c)): a head that only merges main into the approved parent keeps the parent's Approve.
PAR=$(printf 'd4%.0s' {1..20}); MC=$(printf 'e5%.0s' {1..20}); MB=$(printf 'f6%.0s' {1..20})
fl() { if [ $# = 0 ]; then echo '[]'; else printf '%s\n' "$@" | jq -R 'split(":") | {filename: .[0], status: "modified", sha: .[1]}' | jq -s .; fi; }
merge() {   # merge <pr files> <main files> <merge files> [parents order: pm|mp] [main status]
  local a=$PAR b=$MC; [ "${4:-pm}" = mp ] && { a=$MC; b=$PAR; }
  jq -n --arg a "$a" --arg b "$b" '{parents: [{sha: $a}, {sha: $b}], files: []}' > "$FX/commit-$H.json"
  for x in "$PAR" "$MC"; do jq -n --arg s "${5:-ahead}" '{status: (if $x == "on" then $s else "diverged" end)}' --arg x "$( [ "$x" = "$MC" ] && echo on)" > "$FX/cmp-$x...main.json"; done
  jq -n --arg m "$MB" '{merge_base_commit: {sha: $m}, files: []}' > "$FX/cmp-$a...$b.json"
  jq -n --argjson f "$1" '{status: "ahead", files: $f}' > "$FX/cmp-$MB...$PAR.json"
  jq -n --argjson f "$2" '{status: "ahead", files: $f}' > "$FX/cmp-$MB...$MC.json"
  jq -n --argjson f "$3" '{status: "ahead", files: $f}' > "$FX/cmp-$PAR...$H.json"; }
M1=docs/main-change.md:aaa1
pr; files "$APP"; comments "$(cm "Reviewer: Approve $PAR")"; merge "$(fl "$APP:bbb1")" "$(fl $M1)" "$(fl $M1)"; run
ok "PIPE-247c: Approve on the parent, head only merges main -> marked ready, the parent's Approve kept" "$(ready && said 'kept because the head merges main' && said "approved on $PAR" && echo 1)" "rc=$rc $out $(cat "$FX/log")"
merge "$(fl "$APP:bbb1")" "$(fl $M1)" "$(fl $M1 "$APP:bbb2")"; run
ok "PIPE-247c: the merge commit also changes a PR file -> stays a draft" "$(none && said 'not main.s change alone' && echo 1)" "rc=$rc $out"
merge "$(fl "$APP:bbb1")" "$(fl $M1)" "$(fl docs/main-change.md:aaa9)"; run
ok "PIPE-247c: the merge commit's copy of main's file differs from main's -> stays a draft" "$(none && said 'not main.s change alone' && echo 1)" "rc=$rc $out"
merge "$(fl "$APP:bbb1")" "$(fl $M1)" "$(fl)"; run
ok "PIPE-247c: the merge drops main's change -> stays a draft" "$(none && said 'not main.s change alone' && echo 1)" "rc=$rc $out"
merge "$(fl "$APP:bbb1")" "$(fl $M1 "$APP:ccc1")" "$(fl $M1 "$APP:ccc1")"; run
ok "PIPE-247c: the PR and main both change a file (a resolution nobody reviewed) -> stays a draft" "$(none && said 'both change' && echo 1)" "rc=$rc $out"
merge "$(fl "$APP:bbb1")" "$(fl $M1)" "$(fl $M1)" pm diverged; run
ok "PIPE-247c: the second parent is not on main -> stays a draft" "$(none && said 'is not on main' && echo 1)" "rc=$rc $out"
merge "$(fl "$APP:bbb1")" "$(fl $M1)" "$(fl $M1)" mp; run
ok "PIPE-247c: parents the other way round (main first) -> stays a draft" "$(none && said 'not on main' && echo 1)" "rc=$rc $out"
merge "$(fl "$APP:bbb1")" "$(fl $M1)" "$(fl $M1)"; comments "$(cm "Reviewer: Approve $PAR")" "$(cm "Reviewer: Changes $H")"; run
ok "PIPE-247c: a writer's Changes on the merge head itself -> stays a draft, the parent's Approve not used" "$(none && said 'last verdict on this head is not an Approve' && echo 1)" "rc=$rc $out"
comments "$(cm "Reviewer: Approve $PAR")" "$(cm "Reviewer: Request changes $PAR")"; run
ok "PIPE-247c: the parent's last verdict is not an Approve -> stays a draft" "$(none && said 'parent .* is not approved either' && echo 1)" "rc=$rc $out"
comments "$(cm "Reviewer: Approve $OLD")"; run
ok "PIPE-247c: an Approve on neither the head nor its parent -> stays a draft" "$(none && said 'not approved either' && echo 1)" "rc=$rc $out"
big=$(for i in $(seq 1 300); do echo "docs/m$i.md:a$i"; done | jq -R 'split(":") | {filename: .[0], status: "modified", sha: .[1]}' | jq -s .)
comments "$(cm "Reviewer: Approve $PAR")"; merge "$(fl "$APP:bbb1")" "$big" "$big"; run
ok "PIPE-247c: a compare listing 300 files (maybe cut) -> stays a draft" "$(none && said 'too many to prove' && echo 1)" "rc=$rc $out"
pr; files "$APP" "$MIG"; merge "$(fl "$APP:bbb1" "$MIG:ddd1")" "$(fl $M1)" "$(fl $M1)"; comments "$(cm "Reviewer: Approve $PAR")"; run
ok "PIPE-247c: a Lead-read path with no Lead read -> stays a draft" "$(none && said 'Lead-read path' && echo 1)" "rc=$rc $out"
comments "$(cm "Reviewer: Approve $PAR")" "$(cm "Lead read the diff: $PAR")"; run
ok "PIPE-247c: ... the Lead read of the approved parent is kept with it -> marked ready" "$(ready && echo 1)" "rc=$rc $out"
pr; files "$APP"; jq '.base.ref = "claude/other"' "$FX/pr.json" > "$FX/pr.tmp" && mv "$FX/pr.tmp" "$FX/pr.json"
merge "$(fl "$APP:bbb1")" "$(fl $M1)" "$(fl $M1)"; jq -n '{status: "identical"}' > "$FX/cmp-$MC...claude%2Fother.json"; comments "$(cm "Reviewer: Approve $PAR")"; run
ok "PIPE-247c: a PR whose base is another branch (retargeted) -> stays a draft, main is pinned" "$(none && said 'base is claude/other, not main' && echo 1)" "rc=$rc $out"
jq '.base.ref = "we+ird@{x}"' "$FX/pr.json" > "$FX/pr.tmp" && mv "$FX/pr.tmp" "$FX/pr.json"; comments "$(cm "Reviewer: Approve $H")"; run
ok "PIPE-247c: an odd base branch name does not turn an approved head red -> marked ready" "$(ready && echo 1)" "rc=$rc $out"
pr; files "$APP"; comments "$(cm "Reviewer: Approve $PAR")"; rv "$H" CHANGES_REQUESTED; run
ok "PIPE-247c: claude[bot] requested changes on the merge head -> stays a draft" "$(none && said 'claude.bot. requested changes' && echo 1)" "rc=$rc $out"
rv "$H" APPROVED; jq '.[0].submitted_at = "2026-12-08T09:00:00Z"' "$FX/reviews.json" > "$FX/r1"; rv "$H" CHANGES_REQUESTED; jq -s '.[0] + .[1]' "$FX/r1" "$FX/reviews.json" > "$FX/r2"; mv "$FX/r2" "$FX/reviews.json"; run
ok "PIPE-247c: ... its newest review on the head counts (an older APPROVED, newer Changes) -> stays a draft" "$(none && said 'requested changes' && echo 1)" "rc=$rc $out"
rm -f "$FX/reviews.json" "$FX/r1"
rm -f "$FX"/commit-*.json "$FX"/cmp-*.json
pr; files "$APP"; comments "$(cm "Reviewer: Approve $PAR")"; jq -n --arg p "$PAR" '{parents: [{sha: $p}], files: []}' > "$FX/commit-$H.json"; run
ok "PIPE-247c: a one-parent head with an Approve on its parent -> stays a draft (not a merge)" "$(none && said 'not a merge commit' && echo 1)" "rc=$rc $out"
rm -f "$FX"/commit-*.json

# READY-RECORDS-TAIL (founder via Desk 26, 12 Dec, "Yes, build it"): the newest writer Approve names A, and every commit
# from A to the head changes only this branch's own product/qa/reviews/<branch>.* files -> judged at A.
T1=$(printf '1a%.0s' {1..20}); OTHER=$(printf '9f%.0s' {1..20}); RV="$P/product/qa/reviews/claude-runtime-x"
cmt() {   # cmt <sha> <parents, comma-separated> [file | old=>new]...
  local s=$1 ps=$2; shift 2
  printf '%s\n' "$@" | jq -R 'select(. != "") | if test("=>") then split("=>") | {filename: .[1], previous_filename: .[0], status: "renamed"} else {filename: ., status: "modified"} end' \
    | jq -s --arg ps "$ps" '{parents: ($ps | split(",") | map(select(. != "") | {sha: .})), files: .}' > "$FX/commit-$s.json"; }
tail2() { cmt "$H" "$T1" "$RV.pr-body.md" "$@"; cmt "$T1" "$PAR" "$RV.review.md" "$RV.pr-comments.md"; }
pr; files "$APP" "$RV.pr-body.md" "$RV.review.md"; comments "$(cm "Reviewer: Approve $PAR")"; tail2; run
ok "TAIL: two commits after A change only qa/reviews/<branch>.* -> marked ready, judged at A, log line" "$(ready && said "judged at $PAR via records tail (2 commits)" && echo 1)" "rc=$rc $out $(cat "$FX/log")"
tail2 "$APP"; run
ok "TAIL: the same tail plus one code line -> stays a draft" "$(none && said 'more than this branch.s qa/reviews files' && echo 1)" "rc=$rc $out"
cmt "$H" "$T1" "$RV.pr-body.md=>$RV.handover.md"; run
ok "TAIL: a rename between two own records files counts" "$( [ "$(jq -r '.files[0].previous_filename' "$FX/commit-$H.json")" = "$RV.pr-body.md" ] && ready && echo 1)" "rc=$rc $out"
cmt "$H" "$T1" "$APP=>$RV.pr-body.md"; run
ok "TAIL: a rename out of a code file (old side not a records file) -> stays a draft" "$(none && echo 1)" "rc=$rc $out"
tail2; comments "$(cm "Reviewer: Approve $OTHER")"; prev=$PAR; for i in $(seq 1 18); do s="c$(printf '%02x' "$i")$(printf 'c%.0s' {1..37})"; cmt "$prev" "$s" "$RV.pr-body.md"; prev=$s; done; run
ok "TAIL: an Approve on a SHA that is not an ancestor (records-only history) -> stays a draft, A never reached" "$(none && said "Approve on ${OTHER:0:12}" && said 'not within 20 records commits' && echo 1)" "rc=$rc $out"
rm -f "$FX"/commit-*.json
comments "$(cm "Reviewer: Approve $PAR")" "$(cm "Reviewer: Changes $PAR")"; run
ok "TAIL: a Changes verdict after A -> stays a draft" "$(none && said 'last writer verdict is not an Approve' && echo 1)" "rc=$rc $out"
comments "$(cm "Reviewer: Approve $PAR")" "$(cm "Reviewer: Changes — round 3 open")"; run
ok "TAIL: a Changes verdict naming no SHA after A -> stays a draft" "$(none && echo 1)" "rc=$rc $out"
comments "$(cm "Reviewer: Approve $PAR")" "$(cm "Reviewer: Approve $PAR" NONE)"; tail2 "$P/product/qa/reviews/claude-runtime-y.pr-body.md"; run
ok "TAIL: a tail touching another branch's review file -> stays a draft" "$(none && said 'claude-runtime-y' && echo 1)" "rc=$rc $out"
tail2 "$RV.y.pr-body.md"; run
ok "TAIL: a file of branch claude/runtime-x.y (<slug>.y.pr-body.md) is not this branch's -> stays a draft" "$(none && echo 1)" "rc=$rc $out"
tail2 "$RV.d/pr-body.md"; run
ok "TAIL: a file in a folder under the branch prefix -> stays a draft" "$(none && echo 1)" "rc=$rc $out"
cmt "$H" "$T1" "$RV.pr-body.md"; cmt "$T1" "$PAR,$MC" "$RV.review.md"; run
ok "TAIL: a merge commit in the tail -> stays a draft" "$(none && said 'has 2 parents' && echo 1)" "rc=$rc $out"
pr; files "$APP" "$MIG" "$RV.pr-body.md"; tail2; comments "$(cm "Reviewer: Approve $PAR")"; run
ok "TAIL: a Lead-read path with no Lead read -> stays a draft" "$(none && said 'Lead-read path' && echo 1)" "rc=$rc $out"
comments "$(cm "Reviewer: Approve $PAR")" "$(cm "Lead read the diff: $PAR")"; run
ok "TAIL: ... a Lead read naming A, not the head -> stays a draft (rule 4 needs its head line)" "$(none && said 'Lead-read path' && echo 1)" "rc=$rc $out"
comments "$(cm "Reviewer: Approve $PAR")" "$(cm "Lead read the diff: $H")"; run
ok "TAIL: ... a Lead read naming the head -> marked ready" "$(ready && said 'records tail' && echo 1)" "rc=$rc $out"
pr; files "$APP"; tail2; comments "$(cm "Reviewer: Approve $PAR")"; rv "$H" CHANGES_REQUESTED; run
ok "TAIL: claude[bot] requested changes on the head -> stays a draft" "$(none && said 'requested changes' && echo 1)" "rc=$rc $out"
rm -f "$FX/reviews.json"
comments "$(cm "Reviewer: Approve $PAR")" "$(cm "Reviewer: Changes $H")"; run
ok "TAIL: a writer's verdict on the head itself that is not an Approve -> stays a draft" "$(none && echo 1)" "rc=$rc $out"
comments "$(cm "Reviewer: Approve $H")"; run
ok "TAIL: a stale exact-head rule is unchanged: Approve on the head -> marked ready, no records tail" "$(ready && ! said 'records tail' && echo 1)" "rc=$rc $out"
comments "$(cm "Reviewer: Approve $OLD")"; rm -f "$FX"/commit-*.json; run
ok "TAIL: ... an Approve on an older head with no records tail -> stays a draft as before" "$(none && echo 1)" "rc=$rc $out"
cmt "$H" "$T1" "$RV.pr-body.md"; prev=$T1; for i in $(seq 1 20); do n=$(printf '%02x' "$i"); s="e$(printf "$n%.0s" {1..19})0"; cmt "$prev" "$s" "$RV.pr-body.md"; prev=$s; done
comments "$(cm "Reviewer: Approve $prev")"; run
ok "TAIL: an Approve more than 20 records commits back -> stays a draft" "$(none && said 'not within 20 records commits' && echo 1)" "rc=$rc $out"
rm -f "$FX"/commit-*.json
# Mutation: drop the path check in a copy of reviewer-gate.py -> the code-line case passes, so the test above must fail.
M="$T/mut"; mkdir -p "$M"; cp "$TOOLS/ready-opener.sh" "$TOOLS/lead-read-paths.txt" "$M/"
sed 's/if x and not tail_file(x, branch)\]/if x and False]/' "$TOOLS/reviewer-gate.py" > "$M/reviewer-gate.py"
pr; files "$APP"; comments "$(cm "Reviewer: Approve $PAR")"; tail2 "$APP"
: > "$FX/log"; rm -f "$FX/reads"; out=$(RUNNER_TEMP="$T" REPO=o/r PR=7 bash "$M/ready-opener.sh" 2>&1); rc=$?
ok "TAIL mutation: without the path check the code-line case is marked ready (so the code-line test catches it)" "$( ! cmp -s "$TOOLS/reviewer-gate.py" "$M/reviewer-gate.py" && ready && echo 1)" "rc=$rc $out"
rm -f "$FX"/commit-*.json

pr; files "$APP"; comments "$(cm "Reviewer: Approve $H")"
: > "$FX/log"; rm -f "$FX/reads"; out=$(MOVE_TO="$NEW" RUNNER_TEMP="$T" REPO=o/r PR=7 bash "$TOOLS/ready-opener.sh" 2>&1); rc=$?
ok "head moved before the mark-ready call -> no change" "$(none && said 'changed while judged' && echo 1)" "rc=$rc $out $(cat "$FX/log")"
: > "$FX/log"; rm -f "$FX/reads"; out=$(ANSWER_HEAD="$NEW" RUNNER_TEMP="$T" REPO=o/r PR=7 bash "$TOOLS/ready-opener.sh" 2>&1); rc=$?
ok "head moved during the call (GitHub's answer names another head) -> back to draft" "$( [ $rc = 0 ] && [ "$(tr '\n' ' ' < "$FX/log")" = "READY DRAFT " ] && said 'back to draft' && echo 1)" "rc=$rc $out $(cat "$FX/log")"

pr false; files "$APP"; run
ok "not a draft -> no change" "$(none && said 'not a draft' && echo 1)" "$out"
pr true closed; files "$APP"; run
ok "closed -> no change" "$(none && said 'closed' && echo 1)" "$out"
pr true open fork/r; files "$APP"; run
ok "head in another repository -> no change" "$(none && said 'another repository' && echo 1)" "$out"
pr true open o/r feature/x; files "$APP"; run
ok "branch outside claude/ -> no change" "$(none && said 'not claude/' && echo 1)" "$out"
pr true open o/r claude/runtime-x 5; files "$APP"; run
ok "fewer files listed than the PR changes -> no change" "$(none && said 'files could be read' && echo 1)" "$out"
pr; files "$APP"; : > "$FX/log"; rm -f "$FX/reads"; out=$(REFUSE=1 GH_TOKEN=ghs_SECRETVALUE RUNNER_TEMP="$T" REPO=o/r PR=7 bash "$TOOLS/ready-opener.sh" 2>&1); rc=$?
ok "the App refused -> red, naming the App, its key and the author cause" "$( [ $rc = 1 ] && said 'qa PR opener App' && said QA_PR_APP_PRIVATE_KEY && said 'author is not the App' && echo 1)" "rc=$rc $out"
ok "the token is never printed" "$( ! said ghs_SECRETVALUE && echo 1)" "$out"
AUTHOR=founder-acct AUTHOR_TYPE=User pr; files "$APP"; comments "$(cm "Reviewer: Approve $H")"; run
ok "a person's approved draft -> no mark-ready call, one warning naming the author, rc 0" "$(none && said '::warning title=ready-opener::#7 is authored by founder-acct, not the qa PR opener App' && [ "$(grep -c '::warning' <<< "$out")" = 1 ] && echo 1)" "rc=$rc $out $(cat "$FX/log")"
AUTHOR=founder-acct AUTHOR_TYPE=User pr; files "$APP"; comments "$(cm "Reviewer: Approve $OLD")"; run
ok "a person's draft not approved on the head -> no warning, the usual reason" "$(none && ! said '::warning' && said 'no .Reviewer: Approve' && echo 1)" "rc=$rc $out"
AUTHOR='qa-pr-opener[bot]' AUTHOR_TYPE=Bot pr; files "$APP"; comments "$(cm "Reviewer: Approve $H")"; run
ok "a Bot's approved draft -> marked ready as before" "$(ready && said 'marked ready' && ! said '::warning' && echo 1)" "rc=$rc $out $(cat "$FX/log")"
out=$(RUNNER_TEMP="$T" REPO=o/r PR='7;x' bash "$TOOLS/ready-opener.sh" 2>&1); rc=$?
ok "a PR value that is not a number -> red, nothing read" "$( [ $rc = 1 ] && echo 1)" "rc=$rc $out"

# LAB-AUT-1 step A: reviewer-gate.py --post-check, the same judge_pr() as above, posts ONE check run on the head.
post() { : > "$FX/log"; out=$(APP_ID=${APPID-99} python3 -I "$TOOLS/reviewer-gate.py" --repo o/r --pr 7 --post-check 2>&1); rc=$?; }
posted() { sed -n "s|^$1 ||p" "$FX/log" | jq -e --arg h "$H" --arg c "$2" "select(.conclusion == \$c and .status == \"completed\")${3:-}" >/dev/null; }
pr; files "$APP"; comments "$(cm "Reviewer: Approve $H")"; rm -f "$FX/runs.json"; post
ok "check: approved head, no run yet -> one POST reviewer-gate success on the head" "$( [ $rc = 0 ] && [ "$(grep -c . "$FX/log")" = 1 ] && posted "POST repos/o/r/check-runs" success ' | select(.name == "reviewer-gate" and .head_sha == $h)' && echo 1)" "rc=$rc $out $(cat "$FX/log")"
echo '{"check_runs": [{"id": 555, "app": {"id": 99}}]}' > "$FX/runs.json"; post
ok "check: the App's run already on the head -> PATCHed, never a second run" "$( [ $rc = 0 ] && posted "PATCH repos/o/r/check-runs/555" success && ! grep -q '^POST' "$FX/log" && echo 1)" "rc=$rc $out $(cat "$FX/log")"
echo '{"check_runs": [{"id": 556, "app": {"id": 1}}]}' > "$FX/runs.json"; post
ok "check: a run of that name by another App is not ours -> a POST of our own" "$( [ $rc = 0 ] && posted "POST repos/o/r/check-runs" success && echo 1)" "rc=$rc $out $(cat "$FX/log")"
rm -f "$FX/runs.json"; comments "$(cm "Reviewer: Approve $OLD")"; post
ok "check: no Approve on the head -> failure with the reason" "$( [ $rc = 0 ] && posted "POST repos/o/r/check-runs" failure ' | select(.output.summary | test("no .Reviewer: Approve"))' && echo 1)" "rc=$rc $out $(cat "$FX/log")"
pr; files "$APP" "$MIG"; comments "$(cm "Reviewer: Approve $H")"; post
ok "check: a Lead-read path with no Lead read -> failure (P-823 is in the check from step A)" "$( [ $rc = 0 ] && posted "POST repos/o/r/check-runs" failure ' | select(.output.summary | test("Lead-read path"))' && echo 1)" "rc=$rc $out"
pr; files "$APP" .github/workflows/x.yml; comments "$(cm "Reviewer: Approve $H")" "$(cm "Lead read the diff: $H")"; post
ok "check: a gate file reviewed and Lead-read -> success (the founder's merge is Claude Approvals' rule, not this check's)" "$( [ $rc = 0 ] && posted "POST repos/o/r/check-runs" success && echo 1)" "rc=$rc $out"
pr; files "$APP"; comments "$(cm "Reviewer: Approve $H")"; FAIL_FILES=1 post
ok "check: GitHub unreadable -> failure 're-run', never success" "$( [ $rc = 0 ] && posted "POST repos/o/r/check-runs" failure ' | select(.output.title | test("re-run"))' && echo 1)" "rc=$rc $out $(cat "$FX/log")"
pr true open fork/r claude/x; files "$APP"; comments "$(cm "Reviewer: Approve $H")"; post
ok "check: a fork's claude/x head -> skipped, nothing posted" "$( [ $rc = 0 ] && [ ! -s "$FX/log" ] && grep -q skipped <<< "$out" && echo 1)" "rc=$rc $out $(cat "$FX/log")"
pr true open o/r dependabot/x; files "$APP"; comments "$(cm "Reviewer: Approve $H")"; post   # as reached by issue_comment or workflow_run
ok "check: a non-claude branch (issue_comment / workflow_run path) -> skipped, nothing posted" "$( [ $rc = 0 ] && [ ! -s "$FX/log" ] && grep -q skipped <<< "$out" && echo 1)" "rc=$rc $out $(cat "$FX/log")"
pr; files "$APP"; comments "$(cm "Reviewer: Approve $H")"
APPID= post
ok "check: no APP_ID -> exit 2, nothing posted" "$( [ $rc = 2 ] && [ ! -s "$FX/log" ] && echo 1)" "rc=$rc $out"
RG="$TOOLS/../../../../.github/workflows/reviewer-gate.yml"
ok "reviewer-gate.yml: main-copy events only, environment, checkout of main, App token naming exactly checks: write + reads, PR through env:, observe only" "$(python3 -I - "$RG" "$TOOLS/../../../../.mergify.yml" <<'PY' && echo 1
import re, sys, yaml
w = yaml.safe_load(open(sys.argv[1])); on = w[True] if True in w else w["on"]
assert set(on) == {"issue_comment", "workflow_run", "check_run", "schedule", "workflow_dispatch"}, on   # RG-NO-PRT: no pull_request_target
assert w["permissions"] == {} and w["concurrency"]["cancel-in-progress"] is False, w
(name, j), = w["jobs"].items()
assert j["environment"] == "qa-pr-opener" and j["permissions"] == {"contents": "read"}, j
co, app, step = j["steps"]
assert co["with"] == {"ref": "main", "persist-credentials": False}, co
assert {k: v for k, v in app["with"].items() if k.startswith("permission-")} == {"permission-checks": "write", "permission-pull-requests": "read", "permission-contents": "read"}, app
assert "${{" not in step["run"] and "--post-check" in step["run"] and not re.search(r"comment\.body|head\.ref|head_branch", str(step["env"])), step
assert "'Claude Approvals'" in j["if"], j["if"]
assert "pull_request_target" not in j["if"] and "github.event.pull_request." not in open(sys.argv[1]).read().split("\nname:")[1], "RG-NO-PRT: pull_request_target is back"   # blocked on public repos; secrets on untrusted heads
m = open(sys.argv[2]).read()   # step A is observe only, and a queue run never moves a PR's head (design note §2.2)
assert "reviewer-gate" not in m, "a .mergify.yml condition names reviewer-gate: that is step B"
assert re.search(r"(?m)^  mode: parallel", m) and not re.search(r"allow_inplace_checks:\s*true", m), "in-place queue checks became possible"
PY
)" "see the python error above"

# The workflow's shape: main's copy (issue_comment), no PR code, the App token scoped, the PR number through env:.
W="$TOOLS/../../../../.github/workflows/ready-opener.yml"
ok "ready-opener.yml: issue_comment created + ci's workflow_run + the 20-min sweep + workflow_dispatch, permissions {}, environment, scoped App token, no PR text in run:" "$(python3 -I - "$W" <<'PY' && echo 1
import re, sys, yaml
w = yaml.safe_load(open(sys.argv[1])); t = open(sys.argv[1]).read()
on = w[True] if True in w else w["on"]
assert set(on) == {"issue_comment", "workflow_dispatch", "workflow_run", "schedule"} and on["issue_comment"]["types"] == ["created"], on
assert on["workflow_run"] == {"workflows": ["ci"], "types": ["completed"]}, on   # P-964: main's copy, after a PR's ci
assert "github.event.workflow_run.event == 'pull_request'" in w["jobs"]["ready"]["if"], w["jobs"]["ready"]["if"]
assert w["permissions"] == {} and w["concurrency"]["cancel-in-progress"] is False, w
(name, j), = w["jobs"].items()
assert j["environment"] == "qa-pr-opener" and j["permissions"] == {"contents": "read"}, j
for k in ("github.event.issue.pull_request", "author_association", "Reviewer: Approve", "Lead read"):
    assert k in j["if"], k
co, app, step = j["steps"]
assert re.match(r"actions/checkout@[0-9a-f]{40} # v", t.split("uses: ", 1)[1]) and "ref" not in co["with"] and co["with"]["persist-credentials"] is False, co
assert app["uses"].startswith("actions/create-github-app-token@") and app["with"]["permission-pull-requests"] == "write" and app["with"]["permission-contents"] == "read", app
assert "${{" not in step["run"] and step["env"]["PR"] == "${{ github.event.issue.number || inputs.pr || github.event.workflow_run.pull_requests[0].number }}", step
assert not re.search(r"comment\.body|issue\.(title|body)", step["run"] + str(step["env"])), step
PY
)" "see the python error above"

finish
