#!/usr/bin/env bash
# Ready opener (P-917, founder 5 Dec ~08:1x IST, word for word "Yes, with those conditions (Recommended)"): a lane's
# app-code PR opens as a DRAFT (qa-pr-opener.sh's builder rule), and until now waited for someone to press "Ready for
# review". This marks such a draft ready by itself when ALL hold, else says why not and exits 0:
#   1. the PR is open and a draft, its head is a branch of this repository and the branch is claude/**;
#   2. the head is reviewed by reviewer-gate.py's one rule (P-964): the last "Reviewer:" verdict that can be about the
#      head is an Approve naming the FULL current head ("Reviewer: Approve <40-hex head>" starting its line), OR
#      claude[bot]'s APPROVED review on that head together with the fresh reviewer's "Reviewer: Approve" line staged
#      as the whole of qa/reviews/<branch>.approve at that head (or naming its parent from a staging-only commit);
#   3. no changed file (either side of a rename) is a gate file: .github/, .githooks/, any .claude/ folder, the product/tools/
#      scripts approvals.yml blocks (LAB-AUT-0: a helper or report script there is not a gate file; all of tools/ when the
#      policy cannot be read),
#      .mergify.yml, CODEOWNERS, CLAUDE.md/AGENTS.md/REVIEW.md, a settings*.json, studio/tools/, and every path
#      .claude/approvals.yml blocks (check-ready-opener.sh proves each blocked path is caught here). Gate files need the
#      founder: such a PR stays a draft;
#   4. when a changed file matches lead-read-paths.txt (its lines before "# --- read-after public", as
#      proof-read-watch.py read_paths() reads them: permissions, money, migrations, and the read-first lines), a
#      "Lead read the diff: <40-hex head>" line on that exact head (queue-blocked.py lead_read(): a line of its own,
#      outside code blocks and HTML comments, in a comment never edited; "Lead read: OK <head>" counts too);
#      PIPE-247c (P-973 (c)): a head that ONLY merges the base branch into a parent that passes 2 keeps that Approve
#      (reviewer-gate.py main_merge_parent: no path changed by both sides, the merge's diff exactly main's; one level;
#      only for a PR whose base is main; never when a writer's verdict names the head itself or claude[bot]'s newest
#      review on the head requests changes); rule 4's Lead read may then name that parent too;
#      READY-RECORDS-TAIL (founder via Desk 26, 12 Dec, "Yes, build it"): else a head whose only commits after the
#      newest writer Approve's commit A change this branch's own product/qa/reviews/<branch>.* files is judged at A
#      (reviewer-gate.py records_tail(); one parent each, no other path); rule 4's Lead read must then name the head;
#      it logs "ready-opener: #N judged at A via records tail (k commits)";
#   5. the head, re-read right before the call, still equals the head judged (a push in between: no change; the next
#      Approve comment judges the new head). GitHub's answer to the call names the head again: if it moved anyway,
#      the PR goes back to draft.
# Author rule: GitHub lets the App mark ready only drafts it authored; a draft by a person (user.type not Bot) that passes 1-5 gets one ::warning (the desk marks it Ready) and no call.
# Only comments by OWNER, MEMBER or COLLABORATOR count (author_association). It never labels, approves or merges: the
# merge still needs ci, pr-suites and Claude Approvals (.mergify.yml), unchanged; this only turns draft into ready.
# Rules 2 and 4 are reviewer-gate.py judge_pr(), shared with the reviewer-gate check (LAB-AUT-1); rule 3 stays here.
# Run by .github/workflows/ready-opener.yml (issue_comment, so MAIN's copy of that file and of this script) with the
# qa PR opener App's token. The PR is read only through the API, as data; none of its code runs.
#   REPO=owner/name PR=<number> GH_TOKEN=<token> bash product/tools/ready-opener.sh
# Needs gh, jq, python3. It never prints the token. Tested by check-ready-opener.sh. US$0.
set -u
: "${REPO:?REPO}" "${PR:?PR}"
HERE="$(cd "$(dirname "$0")" && pwd)"
T=$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/ready-opener.XXXXXXXX") || { echo "ready-opener: no temp dir"; exit 1; }
trap 'rm -rf "$T"' EXIT
skip() { echo "ready-opener: #$PR stays as it is — $*"; exit 0; }
[[ "$PR" =~ ^[1-9][0-9]{0,8}$ ]] || { echo "ready-opener: PR is not a number"; exit 1; }

gh api "repos/$REPO/pulls/$PR" > "$T/pr.json" || { echo "ready-opener: could not read #$PR"; exit 1; }
IFS=$'\t' read -r state draft hrepo href head node nfiles alogin atype bref < <(jq -r '[.state, (.draft|tostring), (.head.repo.full_name // "-"),
  .head.ref, .head.sha, .node_id, (.changed_files|tostring), (.user.login // "-"), (.user.type // "-"), (.base.ref // "-")] | @tsv' "$T/pr.json") || { echo "ready-opener: #$PR unreadable"; exit 1; }
[ "$state" = open ] || skip "it is $state"
[ "$draft" = true ] || skip "it is not a draft"
[ "$hrepo" = "$REPO" ] || skip "its head is in another repository ($hrepo)"
case "$href" in claude/*) ;; *) skip "branch $href is not claude/**";; esac
[[ "$head" =~ ^[0-9a-f]{40}$ ]] || { echo "ready-opener: #$PR head is not a full commit id"; exit 1; }

gh api --paginate "repos/$REPO/pulls/$PR/files?per_page=100" --jq '.[]' > "$T/files.raw" \
  || { echo "ready-opener: could not read #$PR's files"; exit 1; }
gh api --paginate "repos/$REPO/issues/$PR/comments?per_page=100" --jq '.[]' > "$T/comments.raw" \
  || { echo "ready-opener: could not read #$PR's comments"; exit 1; }
jq -s . "$T/files.raw" > "$T/files.json" && jq -s . "$T/comments.raw" > "$T/comments.json" \
  || { echo "ready-opener: #$PR's files or comments are not JSON"; exit 1; }

verdict=$(python3 -I - "$T/pr.json" "$T/files.json" "$T/comments.json" "$HERE" "$REPO" "$PR" <<'PY'
import fnmatch, importlib.util, json, os, re, sys
pf, ff, cf, here, repo, pr = sys.argv[1:]
P = "ai-workers/problem-1-pathway-setup-and-form-filling/"
p, files, comments = json.load(open(pf)), json.load(open(ff)), json.load(open(cf))
names = [x for f in files for x in (f.get("filename"), f.get("previous_filename")) if x]

# LAB-AUT-0 (founder 9 Dec, "Yes, shrink it"): in product/tools/ only the scripts .claude/approvals.yml blocks (the guards
# and what the hooks and checks decide with) need the founder; a helper or report script takes the reviewed path. Read
# from main's checkout with no YAML library: the quoted paths of each rule whose verdict is `claude: blocks`. Fewer than
# 20 patterns, or no file: every tools file stays a gate file (fail closed).
def blocked_globs():
    try: txt = open(os.path.join(here, "..", "..", "..", "..", ".claude", "approvals.yml"), encoding="utf-8").read()
    except OSError: return None
    out = []
    for rule in re.split(r"\n  - purpose:", txt)[1:]:
        m = re.search(r"\n\s*verdict:[^\n]*\bclaude:\s*blocks\b", rule)
        pm = re.search(r"\n\s*paths:(.*?)\n\s*(?:verdict|nested):", rule, re.S)
        if not (m and pm): continue
        # One quoted glob per list line, or the inline form paths: ["a", "b"]; comment lines are dropped first, so a
        # stray quote in a comment cannot swallow a path (review of dd2b6a20, finding 2).
        body = pm.group(1)
        inline = re.match(r'\s*\[([^\]\n]*)\]', body)
        if inline: items = re.findall(r'"([^"\n]+)"', inline.group(1))
        else:
            items = []
            for l in body.split("\n"):
                if not l.strip() or l.lstrip().startswith("#"): continue
                x = re.match(r'\s*-\s*"([^"\n]+)"\s*(?:#.*)?$', l)
                if not x: return None  # a list line this parser cannot read: hold every tools file (fail closed)
                items.append(x.group(1))
        out += [g for g in items if not g.startswith("!")]
    return out if len(out) >= 20 else None
BLOCKED = blocked_globs()
def tools_gate(p):
    return BLOCKED is None or any(fnmatch.fnmatchcase(p, g) for g in BLOCKED)

def gate(p):
    """A file the founder merges (approvals.yml blocks it, or the pipeline decides with it)."""
    base = p.rsplit("/", 1)[-1]
    return (p.startswith((".github/", ".githooks/", ".claude/", P + "prototype/studio/tools/"))
            or (p.startswith(P + "product/tools/") and tools_gate(p))
            or "/.claude/" in p or p in (".mergify.yml", ".mergify.yaml", "ai-workers/tools/prompt-log.sh")
            or base in ("CODEOWNERS", "CLAUDE.md", "AGENTS.md", "REVIEW.md")
            or re.fullmatch(r"settings(\.[\w-]+)?\.json", base) is not None)
g = [n for n in names if gate(n)]
if files and len(files) == p.get("changed_files") and g:
    print("NO gate files need the founder (%s)" % ", ".join(g[:3])); sys.exit()
# Rules 2 and 4: reviewer-gate.py judge_pr(), the one rule the reviewer-gate check posts too (LAB-AUT-1).
spec = importlib.util.spec_from_file_location("reviewer_gate", here + "/reviewer-gate.py")
rg = importlib.util.module_from_spec(spec); spec.loader.exec_module(rg)
try:
    v = rg.judge_pr(rg.gh_get, repo, pr, p, comments, files)
except (rg.Unread, FileNotFoundError) as e:
    print("ERR the reviewer gate could not read GitHub (%s)" % str(e)[:160]); sys.exit()
print(("OK " + v["how"]) if v["ok"] else ("NO " + v["why"]))
PY
) || { echo "ready-opener: the judge failed"; exit 1; }
case "$verdict" in
  "OK "*) re='judged at ([0-9a-f]{40}) via records tail \(([0-9]+) commits\)'   # READY-RECORDS-TAIL's log line
    [[ "$verdict" =~ $re ]] && echo "ready-opener: #$PR judged at ${BASH_REMATCH[1]} via records tail (${BASH_REMATCH[2]} commits)";;
  "NO "*) skip "${verdict#NO }";;
  "ERR "*) echo "ready-opener: #$PR: ${verdict#ERR }"; exit 1;;
  *) echo "ready-opener: the judge said nothing usable ($verdict)"; exit 1;;
esac

# Rule 5: the head and the state once more, right before the call.
now=$(gh api "repos/$REPO/pulls/$PR" --jq '[.head.sha, .state, (.draft|tostring)] | join(" ")') || { echo "ready-opener: could not re-read #$PR"; exit 1; }
[ "$now" = "$head open true" ] || skip "it changed while judged (now: $now; judged: $head open draft); the next Approve judges it again"

# Author rule: GitHub refuses the App's mark-ready on a draft the App did not author, so a person's draft is not tried.
if [ "$atype" != Bot ]; then
  echo "::warning title=ready-opener::#$PR is authored by $alogin, not the qa PR opener App; GitHub lets the App mark only its own drafts ready. Approve is on the head ($head): the desk marks it Ready in the browser."
  exit 0
fi

Q='mutation($id: ID!) { markPullRequestReadyForReview(input: {pullRequestId: $id}) { pullRequest { isDraft headRefOid } } }'
if ! out=$(gh api graphql -f query="$Q" -f id="$node" --jq '.data.markPullRequestReadyForReview.pullRequest | "\(.isDraft) \(.headRefOid)"' 2>&1); then
  case "$out" in
    *"Resource not accessible by integration"*|*"HTTP 401"*|*"HTTP 403"*|*FORBIDDEN*)
      echo "::error title=ready-opener::GitHub refused the qa PR opener App: #$PR (author $alogin) stays a draft; mark it ready by hand. Two possible causes: the draft's author is not the App (GitHub lets the App mark only its own drafts ready), or the App's permission or key (pull requests: write; key QA_PR_APP_PRIVATE_KEY, id QA_PR_APP_ID)."; exit 1;;
  esac
  echo "ready-opener: mark ready failed for #$PR: ${out:0:300}"; exit 1
fi
if [ "$out" != "false $head" ]; then
  Q2='mutation($id: ID!) { convertPullRequestToDraft(input: {pullRequestId: $id}) { pullRequest { isDraft } } }'
  if gh api graphql -f query="$Q2" -f id="$node" --jq '.data.convertPullRequestToDraft.pullRequest.isDraft' >/dev/null 2>&1; then
    echo "ready-opener: #$PR moved to ${out#* } while it was marked ready (judged $head): back to draft"; exit 0
  fi
  echo "::error title=ready-opener::#$PR was marked ready at $head but GitHub answered '$out' and turning it back to draft failed: make it a draft by hand."; exit 1
fi
echo "ready-opener: #$PR marked ready — ${verdict#OK } (P-917). No label, no approval; the merge still needs ci, pr-suites and Claude Approvals."
