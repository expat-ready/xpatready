#!/usr/bin/env bash
# FO-6jb (R1.54): walks-boldsign.yml's self-check (the job runs it first; run it anywhere too). The secret-workflow
# checklist, as walks-stripe.yml's review settled it (#3636):
#   1. key-check, cut from the job and run as the job runs it under bash, passes a key of the loader's shape and fails in
#      words on no key and on every other value (a space, a second line, a shell expansion, too short, too long);
#   2. the trigger is workflow_dispatch only (no push, pull_request or other trigger, so no paths list to keep), the job
#      runs on main only, in the environment boldsign-test, with a read-only token, no cache, checkout without
#      persisted credentials, and runs this self-check before any set-up;
#   3. the key: named once (secrets.PLATFORM_BOLDSIGN_API_KEY), in the walk step's own env only; GITHUB_ENV is never
#      written or named; no later step names the key; the webhook secret is made, masked and exported in that step;
#   4. paths: every repository file the job names exists in this checkout (walk.mjs, j_54, its relay, cloud-setup, this);
#   5. clean-up: the server log, the upload and the summary run whatever the verdict (if: always()); j_54 withdraws any
#      open envelope (revokeIfOpen) in its finally and on SIGTERM/SIGINT, and walk.mjs stops the copy.
# US$0, no network, no key.   bash product/tools/check-walks-boldsign.sh [workflow-file]
set -u
. "$(dirname "$0")/guard-test-lib.sh"
ROOT="$(git rev-parse --show-toplevel)"; cd "$ROOT" || exit 2
WF="${1:-.github/workflows/walks-boldsign.yml}"
[ -f "$WF" ] || { echo "no $WF: nothing was checked"; exit 2; }
python3 -c 'import yaml' 2>/dev/null || { echo "PyYAML is missing; nothing was checked"; exit 2; }
S=ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio

# 1. The key check, cut from the file.
key_b=$(awk 'index($0,"# key-check:begin"){on=1;next} index($0,"# key-check:end"){on=0} on' "$WF" | sed 's/^          //')
ok "the job holds its marked block (key-check)" "$([ -n "$key_b" ] && echo 1 || echo 0)" "no lines between the markers"
run() { local want="$1" name="$2" words="$3"; shift 4; local o r
  o=$(env "$@" bash -c "$key_b"$'\necho CHECKED' 2>&1); r=$?
  if [ "$want" = pass ]; then ok "passes: $name" "$([ $r = 0 ] && [ "$o" = CHECKED ] && echo 1 || echo 0)" "rc $r: $o"
  else ok "fails: $name" "$([ $r = 1 ] && printf '%s' "$o" | grep -q '^::error title=j_54::' && printf '%s' "$o" | grep -qF -- "$words" && ! printf '%s' "$o" | grep -q CHECKED && echo 1 || echo 0)" "rc $r: $o"; fi; }
K=PLATFORM_BOLDSIGN_API_KEY; BAD="is not a BoldSign API key"
run pass "a key of the loader's shape" "" -- $K=Sample0123456789abcdefXYZ+/=_-
run pass "512 characters" "" -- $K="$(printf 'a%.0s' $(seq 512))"
run fail "no key (the secret not set, or not on main), in its own words" "no BoldSign sandbox key" -- $K=
run fail "15 characters" "$BAD" -- $K=abcdefghijklmno
run fail "513 characters" "$BAD" -- $K="$(printf 'a%.0s' $(seq 513))"
run fail "a space" "$BAD" -- "$K=Sample0123456789 abcdef"
run fail "a second line" "$BAD" -- "$K=Sample0123456789abcdef"$'\n'"echo injected"
run fail 'a shell expansion, never run' "$BAD" -- "$K=Sample0123456789\$(id)"

# 2-5. The shape, read with a YAML parser.
shape=$(python3 -I - "$WF" "$ROOT" "$S" <<'PY'
import os, re, sys, yaml
wf, root, studio = sys.argv[1:4]
text = open(wf).read(); y = yaml.safe_load(text)
on = y.get(True, y.get("on"))
jobs = y.get("jobs", {}); j = jobs.get("j_54", {}); steps = j.get("steps", [])
def say(name, good, why=""): print(f"{1 if good else 0}\t{name}\t{why}")
say("the trigger is workflow_dispatch only (no push or pull_request: no paths list to keep)", (on == {"workflow_dispatch": None}) or on == "workflow_dispatch" or on == ["workflow_dispatch"], repr(on))
say("one job, j_54", list(jobs) == ["j_54"], repr(list(jobs)))
say("the job runs on main only", j.get("if") == "${{ github.ref == 'refs/heads/main' }}", repr(j.get("if")))
say("the job uses the environment boldsign-test", j.get("environment") == "boldsign-test", repr(j.get("environment")))
say("the token is read-only (permissions: contents: read)", y.get("permissions") == {"contents": "read"} and "permissions" not in j, repr(y.get("permissions")))
say("no cache (CodeQL cache poisoning)", not re.search(r"actions/cache|cache:", text))
co = [s for s in steps if str(s.get("uses", "")).startswith("actions/checkout@")]
say("checkout keeps no credentials", len(co) == 1 and co[0].get("with", {}).get("persist-credentials") is False)
runs = [str(s.get("run", "")) for s in steps]
first = next((i for i, r in enumerate(runs) if r), -1)
say("this self-check is the first command, before any set-up", first >= 0 and "check-walks-boldsign.sh" in runs[first], runs[first][:80] if first >= 0 else "no run step")
named = [i for i, s in enumerate(steps) if "PLATFORM_BOLDSIGN_API_KEY" in yaml.safe_dump(s.get("env", {}))]
walk = next((i for i, r in enumerate(runs) if "walk.mjs" in r), -1)
say("the key is named once in the file (secrets.PLATFORM_BOLDSIGN_API_KEY)", len(re.findall(r"secrets\.", text)) == 1 and text.count("secrets.PLATFORM_BOLDSIGN_API_KEY") == 1)
say("the key is in the walk step's own env only (no job or workflow env)", named == [walk] and walk >= 0 and "PLATFORM_BOLDSIGN_API_KEY" not in yaml.safe_dump(j.get("env", {})) and "PLATFORM_BOLDSIGN_API_KEY" not in yaml.safe_dump(y.get("env", {})), f"steps {named}, walk {walk}")
code = "\n".join(re.sub(r"\s#\s.*$", "", l) for l in text.splitlines() if not l.lstrip().startswith("#"))
say("GITHUB_ENV is never written or named (outside comments)", "GITHUB_ENV" not in code)
say("no step after the walk names the key", walk >= 0 and not any("PLATFORM_BOLDSIGN_API_KEY" in yaml.safe_dump(s) for s in steps[walk + 1:]))
w = runs[walk] if walk >= 0 else ""
say("the webhook secret is made, masked and exported in the walk step", 'PLATFORM_BOLDSIGN_WEBHOOK_SECRET="whsec_$(openssl rand -hex 24)"; echo "::add-mask::$PLATFORM_BOLDSIGN_WEBHOOK_SECRET"' in w and re.search(r"^export .*PLATFORM_BOLDSIGN_WEBHOOK_SECRET", w, re.M) is not None and "# key-check:end" in w.split("whsec_")[0])
say("the walk walks j_54 (walk.mjs j_54)", re.search(r'walk\.mjs" j_54 ', w) is not None)
later = steps[walk + 1:] if walk >= 0 else []
say("clean-up: the server log, the upload and the summary run whatever the verdict", len(later) >= 3 and all(str(s.get("if", "")) == "always()" for s in later), repr([s.get("if") for s in later]))
up = [s for s in later if str(s.get("uses", "")).startswith("actions/upload-artifact@")]
say("the upload is walk-j_54-boldsign-<sha>, kept 30 days", len(up) == 1 and up[0]["with"].get("name") == "walk-j_54-boldsign-${{ github.sha }}" and up[0]["with"].get("retention-days") == 30)
files = {"$P/tools/check-walks-boldsign.sh": "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/check-walks-boldsign.sh",
         "$P/tools/cloud-setup.sh": "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/cloud-setup.sh",
         "$S/tests/journeys/walk.mjs": f"{studio}/tests/journeys/walk.mjs"}
missing = [k for k, v in files.items() if k not in text or not os.path.isfile(os.path.join(root, v))]
for extra in ("tests/journeys/j_54.ts", "tests/journeys/boldsign-relay.ts"):
    if not os.path.isfile(os.path.join(root, studio, extra)): missing.append(extra)
say("paths: every repository file the job names, and j_54 with its relay, exists", not missing, repr(missing))
j54 = open(os.path.join(root, studio, "tests/journeys/j_54.ts")).read() if os.path.isfile(os.path.join(root, studio, "tests/journeys/j_54.ts")) else ""
say("clean-up: j_54 withdraws any open envelope (revokeIfOpen) in its finally", re.search(r"const cleanUp = [\s\S]*revokeIfOpen", j54) is not None and re.search(r"\} finally \{\s*await cleanUp\(\);", j54) is not None)
say("clean-up: and on SIGTERM and SIGINT, before the exit (review I2, as j_91)", re.search(r'for \(const sig of \["SIGTERM", "SIGINT"\] as const\)[\s\S]{0,400}process\.once\(sig, [\s\S]{0,300}cleanUp\(\)\.then\(\(\) => process\.exit\(', j54) is not None)
PY
)
[ -n "$shape" ] || { echo "the shape could not be read: nothing was checked"; exit 2; }
while IFS=$'\t' read -r good name why; do ok "$name" "$good" "$why"; done <<< "$shape"
finish
