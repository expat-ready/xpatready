#!/usr/bin/env bash
# XFA-ENGINE-SURVEY harness only (not app code). bash run.sh [work dir]: installs pdfjs-dist 6.5.438 in the work dir,
# runs the 18-edition probe and the IMM 5257 edit-save round trip, checks the saved copy. One exit line per step.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../../.." && pwd)"
W="${1:-$(mktemp -d)}"; mkdir -p "$W/out"; W="$(cd "$W" && pwd)"; FORMS="$ROOT/official-sources/ircc/forms"
REPO="$(git -C "$HERE" rev-parse --show-toplevel)"
case "$W/" in "$REPO"/*) echo "work dir must be outside the repository: $W"; exit 2;; esac
[ -f "$W/package.json" ] || echo '{"private":true}' > "$W/package.json"
[ -d "$W/node_modules/pdfjs-dist" ] || npm i --silent --prefix "$W" pdfjs-dist@6.5.438 >/dev/null; echo "install exit $?"
node "$HERE/pdfjs-probe.mjs" "$W/node_modules/pdfjs-dist" "$FORMS" "$W/out" 2>/dev/null > "$W/out/probe.jsonl"; echo "probe exit $?"
node "$HERE/pdfjs-roundtrip.mjs" "$W/node_modules/pdfjs-dist" "$FORMS/imm5257e.pdf" "$W/out/pdfjs-5257.pdf" 2>/dev/null; echo "roundtrip exit $?"
python3 -I "$HERE/savecheck.py" "$ROOT/prototype/p1" "$W/out/pdfjs-5257.pdf" "$FORMS/imm5257e.pdf" FamilyName=SAMPLE GivenName=TESTER UCIClientID=0000000000 2>/dev/null; echo "savecheck exit $?"
