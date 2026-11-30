#!/usr/bin/env bash
# Test of the product brake (P-863, founder A461): product-brake.py, run through a stand-in gh (its one real code path), is
# on when the median approve-to-merge of the last 6 product merges (newest merged first, first approve label) is over
# 45 min and a product PR waits; records, Mergify batches, lab titles and pipeline-only PRs are not product; it posts
# product-brake (failure on, success off) on each open labelled PR that is not product; it fails closed. Also: the
# workflow checks out main only and runs on labels and pushes, and lead-watch step 2h2 prints it. No network, US$0.
#   bash product/tools/check-product-brake.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/brake.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T" "$SWITCH_DIR"' EXIT
PB="$TOOLS/product-brake.py"; ROOTD=$(cd "$TOOLS/../../../.." && pwd)
mkdir -p "$T/bin"; cat > "$T/bin/gh" <<'EOF'
#!/usr/bin/env python3
import json, os, re, sys
D = os.environ["FIX"]; a = sys.argv[1:]
if os.path.exists(D + "/fail"): print("HTTP 502", file=sys.stderr); sys.exit(1)
if a[:3] == ["api", "-X", "POST"]:
    with open(D + "/posts", "a") as f: f.write(json.dumps({"path": a[3], **json.load(sys.stdin)}) + "\n")
    if os.path.exists(D + "/postfail"): print("HTTP 403", file=sys.stderr); sys.exit(1)
    print("{}"); sys.exit(0)
k = re.sub(r"[^A-Za-z0-9]+", "_", a[1].split("{repo}/")[1]); f = f"{D}/{k}.json"
print(open(f).read() if os.path.exists(f) else "[]")
EOF
chmod +x "$T/bin/gh"
# build from $T/spec.json: {"merged": [{n, wait, age, title?, files?, labels?, head?, relabel?}], "open": [{n, product}], "filler": N}
build() { rm -rf "$T/f"; mkdir -p "$T/f"; python3 -I - "$T/f" "$T/spec.json" <<'EOF'
import datetime, json, re, sys
D = sys.argv[1]; s = json.load(open(sys.argv[2])); A = "ai-workers/problem-1-pathway-setup-and-form-filling"
b = datetime.datetime(2026, 11, 29, tzinfo=datetime.timezone.utc); iso = lambda x: x.strftime("%Y-%m-%dT%H:%M:%SZ")
def w(k, v): json.dump(v, open(f"{D}/{re.sub(r'[^A-Za-z0-9]+', '_', k)}.json", "w"))
closed = [{"number": 9000 + i, "title": "x", "merged_at": None, "labels": [], "head": {"ref": "h"}} for i in range(s.get("filler", 0))]
for m in s["merged"]:
    at = b + datetime.timedelta(minutes=m["age"]); ap = at - datetime.timedelta(minutes=m["wait"])
    closed.append({"number": m["n"], "title": m.get("title", "runtime: R1.9 x"), "merged_at": iso(at),
                   "labels": [{"name": l} for l in m.get("labels", [])], "head": {"ref": m.get("head", f"claude/x-{m['n']}")}})
    w(f"pulls/{m['n']}/files?per_page=100&page=1", [{"filename": f} for f in m.get("files", [f"{A}/prototype/studio/api/src/x.ts"])])
    ev = [{"event": "labeled", "label": {"name": "review: approved"}, "created_at": iso(ap)}]
    if "relabel" in m: ev.append({"event": "labeled", "label": {"name": "review: approved"}, "created_at": iso(at - datetime.timedelta(minutes=m["relabel"]))})
    w(f"issues/{m['n']}/events?per_page=100&page=1", ev)
w("pulls?state=closed&base=main&sort=updated&direction=desc&per_page=100&page=1", closed[:100])   # the oldest merge listed first:
w("pulls?state=closed&base=main&sort=updated&direction=desc&per_page=100&page=2", closed[100:])   # order must come from merged_at
op = []
for o in s.get("open", []):
    op.append({"number": o["n"], "title": "runtime: R1.9 y" if o["product"] else "tooling: lab LR-1 y", "labels": [{"name": "review: approved"}], "head": {"sha": f"sha{o['n']}", "ref": "h"}, "draft": o.get("draft", False)})
    w(f"pulls/{o['n']}/files?per_page=100&page=1", [{"filename": f"{A}/prototype/studio/web/src/a.tsx" if o["product"] else f"{A}/product/tools/a.sh"}])
op.append({"number": 999, "title": "runtime: unlabelled", "labels": [], "head": {"sha": "sha999", "ref": "h"}})
w("pulls?state=open&per_page=100", op)
EOF
}
spec() { printf '%s' "$1" > "$T/spec.json"; build; }
six() { python3 -c "import json; print(json.dumps([dict(n=i, wait=$1, age=i * 100) for i in range(1, 7)]))"; }
pb() { out=$(cd "$ROOTD" && FIX="$T/f" PATH="$T/bin:$PATH" python3 -I "$PB" "$@" 2>&1); r=$?; }
posts() { [ -f "$T/f/posts" ] && jq -r '"\(.path | sub(".*/statuses/"; "")) \(.state)"' "$T/f/posts" | sort | paste -sd ' ' -; }
OPEN='[{"n": 900, "product": true}, {"n": 901, "product": false}]'
spec "{\"merged\": $(six 60), \"open\": $OPEN}"; pb --status
ok "a planted slow product median (60 min) with a product PR waiting: the brake is on, exit 1, an ACT" "$([ $r = 1 ] && grep -q '^ACT   product brake: on: median 60 min approve-to-merge over the last 6 product merges .*product PRs waiting: 1' <<<"$out" && echo 1)" "exit $r: $out"
ok "... failure is posted on the pipeline PR only (it holds it, .mergify.yml); the product PR and an unlabelled PR get none" "$([ "$(posts)" = "sha901 failure" ] && echo 1)" "$(posts)"
spec "{\"merged\": $(six 60), \"open\": [{\"n\": 901, \"product\": false}]}"; pb --status
ok "the same slow median with no product PR waiting: off (the lab crowds nobody), success posted" "$([ $r = 0 ] && grep -q 'no product PR waiting' <<<"$out" && [ "$(posts)" = "sha901 success" ] && echo 1)" "exit $r: $out / $(posts)"
spec "{\"merged\": $(six 60), \"open\": [{\"n\": 900, \"product\": true, \"draft\": true}, {\"n\": 901, \"product\": false}]}"; pb
ok "a draft product PR is not waiting: off (review round 2)" "$([ $r = 0 ] && grep -q 'product PRs waiting: 0' <<<"$out" && echo 1)" "exit $r: $out"
spec "{\"merged\": $(six 30), \"open\": $OPEN}"; pb --status
ok "a fast median (30 min): off, exit 0, success on the pipeline PR" "$([ $r = 0 ] && grep -q '^product brake: off: median 30 min' <<<"$out" && [ "$(posts)" = "sha901 success" ] && echo 1)" "exit $r: $out"
spec "{\"merged\": $(six 45), \"open\": $OPEN}"; pb
ok "exactly 45 min is not over the limit: off" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
spec "{\"merged\": $(six 30 | jq -c '. + [{n:7,wait:300,age:701,labels:["records"]},{n:8,wait:300,age:702,head:"mergify/merge-queue/x"},{n:9,wait:300,age:703,title:"tooling: lab LR-104 x"},{n:17,wait:300,age:704,files:["ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/x.sh"]}]'), \"open\": $OPEN}"; pb
ok "records, a Mergify batch, a lab title and a pipeline-only PR (newer, slow) are not product merges: still off" "$([ $r = 0 ] && grep -q 'median 30 min' <<<"$out" && ! grep -q '#7 \|#8 \|#9 \|#17' <<<"$out" && echo 1)" "exit $r: $out"
spec "{\"merged\": $(six 30 | jq -c '. + [{n:20,wait:300,age:1},{n:21,wait:300,age:2},{n:22,wait:300,age:3}]'), \"open\": $OPEN}"; pb
ok "only the 6 newest merges by merged_at count (three older slow ones are out)" "$([ $r = 0 ] && grep -q 'over the last 6 ' <<<"$out" && ! grep -q '#2[012]' <<<"$out" && echo 1)" "exit $r: $out"
spec "{\"merged\": [{\"n\":1,\"wait\":10,\"age\":1},{\"n\":2,\"wait\":20,\"age\":2},{\"n\":3,\"wait\":80,\"age\":3},{\"n\":4,\"wait\":90,\"age\":4}], \"open\": $OPEN}"; pb
ok "four merges: the median of an even count is the middle two's mean (50 min): on" "$([ $r = 1 ] && grep -q 'median 50 min .* last 4 ' <<<"$out" && echo 1)" "exit $r: $out"
spec "{\"merged\": $(six 60 | jq -c 'map(. + {relabel: 5})'), \"open\": $OPEN}"; pb
ok "a PR bounced and labelled again waited from its first approve (60 min, not 5): on" "$([ $r = 1 ] && grep -q 'median 60 min' <<<"$out" && echo 1)" "exit $r: $out"
spec "{\"merged\": $(six 60), \"open\": $OPEN, \"filler\": 100}"; pb
ok "a full first page of unmerged closed PRs: page 2 is read and the merges found" "$([ $r = 1 ] && grep -q 'median 60 min' <<<"$out" && echo 1)" "exit $r: $out"
spec "{\"merged\": [], \"open\": $OPEN}"; pb --status
ok "no product merge: off, success posted" "$([ $r = 0 ] && grep -q 'no product merge to measure' <<<"$out" && [ "$(posts)" = "sha901 success" ] && echo 1)" "exit $r: $out"
spec "{\"merged\": $(six 30), \"open\": $OPEN}"; echo '{"message":"x"}' > "$T/f/pulls_6_files_per_page_100_page_1.json"; pb --status
ok "a reply that is not a list: unreadable, exit 2, failure posted on every labelled PR (fails closed)" "$([ $r = 2 ] && grep -q '^ACT   product brake: unreadable' <<<"$out" && [ "$(posts)" = "sha900 failure sha901 failure" ] && echo 1)" "exit $r: $out / $(posts)"
spec "{\"merged\": $(six 30), \"open\": $OPEN}"; : > "$T/f/fail"; pb --status
ok "GitHub unreadable: exit 2, and it says no status could be posted either" "$([ $r = 2 ] && grep -q 'no status posted either' <<<"$out" && echo 1)" "exit $r: $out"
spec "{\"merged\": $(six 30), \"open\": $OPEN}"; : > "$T/f/postfail"; pb --status
ok "a status that cannot be posted: exit 2 (the job goes red), with an ACT" "$([ $r = 2 ] && grep -q 'could not be posted' <<<"$out" && echo 1)" "exit $r: $out"
spec "{\"merged\": $(six 30), \"open\": $OPEN}"; : > "$T/empty.yml"
out=$(cd "$ROOTD" && FIX="$T/f" PATH="$T/bin:$PATH" BRAKE_MERGIFY="$T/empty.yml" python3 -I "$PB" 2>&1); r=$?
ok "no pipeline-path pattern in .mergify.yml: exit 2, never a silent off" "$([ $r = 2 ] && grep -q 'no product pipeline-path pattern' <<<"$out" && echo 1)" "exit $r: $out"
pb --bad; ok "an unknown argument: usage, exit 2" "$([ $r = 2 ] && grep -q '^usage' <<<"$out" && echo 1)" "exit $r: $out"
spec "{\"merged\": $(six 60), \"open\": $OPEN}"; BRAKE_MIN=70 pb; ok "BRAKE_MIN=70: a 60-min median is off" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
# The workflow (pull_request_target: main's code only) and the Lead's check.
W="$ROOTD/.github/workflows/product-brake.yml"
ok "product-brake.yml checks out main only, runs on labels, pushes and merges, and posts with --status" "$(grep -q '^          ref: main$' "$W" && grep -q 'types: \[opened, reopened, synchronize, labeled, unlabeled, ready_for_review, converted_to_draft\]' "$W" && grep -q 'branches: \[main\]' "$W" && grep -q 'product-brake.py --status' "$W" && ! grep -q 'github.event.pull_request.head' "$W" && echo 1)" "$W"
ok "lead-watch.sh step 2h2 runs product-brake.py every check and counts its ACT" "$(grep -qF 'pbr=$(python3 -I "$TOOLS/product-brake.py" 2>&1); echo "$pbr"; act=$((act + $(grep -c '"'"'^ACT'"'"' <<<"$pbr")))' "$TOOLS/lead-watch.sh" && echo 1)" "step 2h2"
finish
