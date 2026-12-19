#!/usr/bin/env bash
# PL-2 (G3): the golden demo copy, one command. Resets a LOCAL demo copy to the finished story and takes walk residue off
# its board, then checks it and stamps the Demo menu's "Last reset" line:
#   1. refuses unless the copy says it may (GET /api/demo/golden: PLATFORM_ENVIRONMENT=local and the demo workspace);
#   2. Demo › Load the finished story (it empties the demo first: the reset, IR-2c's front office, IR-2d's documents);
#   3. POST /api/demo/golden/finish: walk residue closed or marked lost through the front office's services, then the
#      check: values in >= 4 pipeline stages, >= 3 of the family case's 4 filings submitted, no name on the residue list;
#      QA-1081: no form copy of the family case out of date, its readiness open on one filing that waits only for the
#      representative's review and the validated copy (Validate in Adobe is a person's step, never simulated);
#      QA-1307: each person has one client record on Clients (no person listed twice), and the thin case is opened for its
#      principal's client (so a missing case cannot pass as "each person once").
#      CORP-GOLDEN: the story's Sample employer has one client, one LMIA file and exactly its workers' linked permit cases.
# Exit 0 only when the check passes. Only http://localhost; no model call (US$0). Run before a recording, or on a schedule.
#   bash studio/tools/demo-golden.sh            # the demo on :4400
#   bash studio/tools/demo-golden.sh 4473       # an isolated copy
set -euo pipefail
PORT="${1:-4400}"
[[ "$PORT" =~ ^[0-9]{1,5}$ ]] || { echo "refused: the port must be a number (got \"$PORT\")"; exit 2; }
BASE="http://localhost:${PORT}/api"
ACTOR="${GOLDEN_ACTOR:-user-A}"
json() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const v=JSON.parse(s||"null");const r=new Function("v","return ("+process.argv[1]+")")(v);console.log(typeof r==="string"?r:JSON.stringify(r));})' "$1"; }

# QA-1190 (2): -s alone, so a port with no copy prints only the plain refusal below, never curl's own error line first.
allowed=$(curl -s --max-time 20 -H "x-actor: $ACTOR" "$BASE/demo/golden" | json 'v && v.allowed === true ? "yes" : "no"') || { echo "refused: no demo copy answers on :$PORT"; exit 3; }
[ "$allowed" = "yes" ] || { echo "refused: the copy on :$PORT is not a local demo copy (PLATFORM_ENVIRONMENT=local, demo workspace); nothing was changed"; exit 3; }

code=$(curl -sS --max-time 60 -o /dev/null -w '%{http_code}' -X POST -H "x-actor: $ACTOR" -H "content-type: application/json" -d '{"confirm":"RESET"}' "$BASE/demo/checkpoints/finished-story")
[ "$code" = "202" ] || { echo "FAIL  the finished story did not start (HTTP $code)"; exit 1; }
echo "the finished story is loading (a few minutes)…"
state=running; family=""
for _ in $(seq 1 300); do
  sleep 3
  st=$(curl -sS --max-time 20 -H "x-actor: $ACTOR" "$BASE/demo/status") || continue
  state=$(printf '%s' "$st" | json 'v.story ? v.story.state : "idle"')
  [ "$state" = "running" ] && continue
  family=$(printf '%s' "$st" | json '(v.story && v.story.cases && v.story.cases.family) || ""')
  [ "$state" = "done" ] || { echo "FAIL  the finished story: $(printf '%s' "$st" | json '(v.story && v.story.error) || v.story.state')"; exit 1; }
  break
done
[ "$state" = "done" ] || { echo "FAIL  the finished story did not finish in 15 minutes"; exit 1; }

body=$(node -e 'console.log(JSON.stringify({confirm:"RESET", ...(process.argv[1] ? {familyCaseId: process.argv[1]} : {})}))' "$family")
out=$(curl -sS --max-time 120 -X POST -H "x-actor: $ACTOR" -H "content-type: application/json" -d "$body" "$BASE/demo/golden/finish")
printf '%s' "$out" | json '`residue: ${v.sweep.leadsClosed} leads closed, ${v.sweep.prospectsLost} prospects marked lost${v.sweep.why ? " ("+v.sweep.why+")" : ""}\npipeline: values in ${v.check.valuedStages.length} stages (${v.check.valuedStages.join(", ")})\ncase: ${v.check.submitted} of ${v.check.filings} filings submitted\nforms: ${(v.check.outOfDate || ["not read"]).length ? "out of date: " + (v.check.outOfDate || ["not read"]).join(", ") : "no copy out of date"}\nreadiness: ${v.check.readiness ? `open: ${v.check.readiness.open.join(", ") || "none"}; waits for ${v.check.readiness.waitsFor.join(" and ") || "nothing"}${v.check.readiness.mustFix.length ? "; Must fix: " + v.check.readiness.mustFix.join(" | ") : ""}` : "not read"}\nresidue names left: ${v.check.residueLeft.length ? v.check.residueLeft.join(", ") : "none"}\nthin case: ${!v.check.thinCase ? "not read" : v.check.thinCase.opened ? v.check.thinCase.reference + " opened for " + v.check.thinCase.client : v.check.thinCase.reference + " MISSING" + (v.check.thinCase.client ? " (held by " + v.check.thinCase.client + ")" : "")}\nclients: ${!v.check.twiceAsClient ? "not read" : v.check.twiceAsClient.length ? "listed twice: " + v.check.twiceAsClient.join("; ") : "each person once"}\nemployer: ${!v.check.employer ? "not read" : `${v.check.employer.name} in ${v.check.employer.firm}: ${v.check.employer.clients} client(s), ${v.check.employer.files} LMIA file(s), ${v.check.employer.workerCases.length} of ${v.check.employer.expected} linked worker cases${v.check.employer.workerCases.length ? " (" + v.check.employer.workerCases.join(", ") + ")" : ""}`}\n${v.ok ? "PASS" : "FAIL"}  golden demo copy at ${v.at}`' || { echo "FAIL  $out"; exit 1; }
[ "$(printf '%s' "$out" | json 'v.ok === true ? "yes" : "no"')" = "yes" ] || exit 1
