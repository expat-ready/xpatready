#!/usr/bin/env bash
# AG7109-0 spike (P-955): the IMM 5257 browser round trip and the 18-edition table, on any copy. Not app code; nothing in
# the app changes and every XFA switch stays off (engine/xfa/index.ts). Sample values only (E1 values.complete.json),
# live AI off, US$0. Usage: bash run.sh [work dir]   (default: a new temp dir). Prints one exit line per step.
# Needs: node 22+, Playwright with its Chromium (PW_ROOT: the folder holding the playwright package; default npm root -g),
# python3 with pypdf and cryptography, openssl, pdftotext. SPIKE_PORT (default 5199) must be free.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../../../../.." && pwd)"; export ROOT
P1="$ROOT/ai-workers/problem-1-pathway-setup-and-form-filling/prototype"; STUDIO="$P1/studio"
FORMS="$ROOT/ai-workers/problem-1-pathway-setup-and-form-filling/official-sources/ircc/forms"
W="${1:-$(mktemp -d)}"; mkdir -p "$W/public" "$W/out"; W="$(cd "$W" && pwd)"; export PW_ROOT="${PW_ROOT:-$(npm root -g)}"
echo "work dir $W"
# Our Python writer and reader call OpenSSL at the Mac's Homebrew path; elsewhere link the one on PATH (container only).
[ -x /opt/homebrew/bin/openssl ] || { mkdir -p /opt/homebrew/bin 2>/dev/null && ln -sf "$(command -v openssl)" /opt/homebrew/bin/openssl; } || echo "note: /opt/homebrew/bin/openssl missing; signature checks will fail"
# 0. the engine, built from its own lockfile (unchanged)
BUILT=0; if [ ! -f "$ROOT/packages/xfa-engine/dist/index.js" ]; then (cd "$ROOT/packages/xfa-engine" && npm ci --legacy-peer-deps --no-audit --no-fund >/dev/null && npm run build >/dev/null); BUILT=$?; fi
echo "step 0 engine built: exit $BUILT"; [ "$BUILT" = 0 ] || exit 1
# 1. a filled IMM 5257 by our own writer (p5/fill.py), 67 Sample values; and the request the edited copy must match
python3 - "$P1/evidence-lane/E1/imm5257/values.complete.json" "$W" <<'PY'
import json, sys
v = json.load(open(sys.argv[1]))["values"]; w = sys.argv[2]
json.dump({"form_file": "imm5257e.pdf", "values": v, "out": w + "/public/form.pdf"}, open(w + "/fill.request.json", "w"))
v["form1[0].Page1[0].PersonalDetails[0].PlaceBirthCity[0]"] = "MUMBAI"
v["form1[0].Page1[0].MaritalStatus[0].SectionA[0].GivenName[0]"] = "FATHERB"
v["form1[0].Page2[0].MaritalStatus[0].SectionA[0].Passport[0].PassportNum[0].PassportNum[0]"] = "Z7654322"
json.dump({"form_file": "imm5257e.pdf", "values": v}, open(w + "/edited.request.json", "w"))
PY
(cd "$P1" && python3 -I p5/fill.py "$W/fill.request.json" > "$W/out/fill.json" 2>/dev/null); echo "step 1 filled IMM 5257 (our writer): exit $?"
for f in imm0008e imm0008depe imm1294e imm1295e imm1344e imm5257e imm5257_1e imm5409e imm5475e imm5476e imm5532e imm5562e imm5604e imm5645e imm5646e imm5707e imm5710e irm0002e; do cp "$FORMS/$f.pdf" "$W/public/"; done
cp "$HERE"/{index.html,main.ts,worker.ts,vite.config.mjs,roundtrip.mjs,table.mjs} "$W/"; ln -sfn "$ROOT/packages/xfa-engine/node_modules" "$W/node_modules"
cd "$W" || exit 1
./node_modules/.bin/vite --config vite.config.mjs > out/vite.log 2>&1 & VITE=$!; trap 'kill $VITE 2>/dev/null' EXIT
UP=1; for _ in $(seq 1 30); do curl -s -o /dev/null "http://localhost:${SPIKE_PORT:-5199}/" && { UP=0; break; }; sleep 1; done
[ "$UP" = 0 ] || { echo "vite did not start on port ${SPIKE_PORT:-5199} (out/vite.log): stop"; exit 1; }
# 2. the browser round trip: open, edit 3 boxes (autosave), Check form, Save copy, re-open the saved copy
node roundtrip.mjs form.pdf rt > out/rt-stdout.json; echo "step 2 browser round trip (3 edits survive a re-open): exit $?"
# 3. the saved copy read by our own reader (every value, the form's own Validate flag, barcodes against the data)
python3 -I "$STUDIO/tools/read_validated.py" out/rt-edited.pdf public/form.pdf edited.request.json > out/rt-read.json 2>/dev/null
python3 -c 'import json,sys; r=json.load(open(sys.argv[1])); sys.exit(0 if r["ok"] and r["read_back_equal"]==r["written"] and r["validation"]["passed"] and r["barcodes"]["matched"] else 1)' out/rt-read.json
echo "step 3 our reader: every value equal, form's Validate passed, barcodes match: exit $?"
# 4. signatures and the earlier file's bytes
python3 -I "$HERE/sigcheck.py" "$P1/p1" out/rt-edited.pdf public/form.pdf > out/rt-sig.json 2>/dev/null; echo "step 4 signatures verify, earlier bytes kept: exit $?"
# 5. the app's own adapter (engine/xfa askXfaEngine, switches untouched) on the filled and the edited copy
node --experimental-strip-types --no-warnings "$HERE/ask.ts" "$STUDIO" "$W/public/form.pdf" "$W/out/rt-edited.pdf" > out/rt-adapter.json 2> out/rt-adapter.err; echo "step 5 app adapter passes both copies: exit $?"
# 6. the 18 Paper editions through the browser worker
node table.mjs imm5257e.pdf imm1295e.pdf imm5645e.pdf irm0002e.pdf imm0008e.pdf imm0008depe.pdf imm1294e.pdf imm1344e.pdf imm5257_1e.pdf imm5409e.pdf imm5475e.pdf imm5476e.pdf imm5532e.pdf imm5562e.pdf imm5604e.pdf imm5646e.pdf imm5707e.pdf imm5710e.pdf > out/table-stdout.json
echo "step 6 18-edition table: exit $? ($(grep -c '"kind":"opened"' out/table-stdout.json) of 18 open; editable boxes in out/table.json)"
echo "saved copy for Adobe Reader: $W/out/rt-edited.pdf (sha256 $(sha256sum out/rt-edited.pdf 2>/dev/null | cut -c1-64))"
