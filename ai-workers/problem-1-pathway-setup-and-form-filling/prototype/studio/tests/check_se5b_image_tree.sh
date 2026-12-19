#!/usr/bin/env bash
# SE-5b, Lead 21's ask 3 on #7865: step e with the files the staging image really holds. Builds the tree studio/Dockerfile
# copies (its COPY lines through Dockerfile.dockerignore's allow-list) from a commit, then runs
# tests/check_se5b_staging_visitor_visa.ts against that tree's code, placed beside it (tests/ is not in the image).
# The image installs no Python (studio/Dockerfile: "No Python, poppler or qpdf"), so the tree has no .tools: the content
# staging already holds (the six, the five streams) is made by the setup with the .tools named in SE5B_SETUP_TOOLS, and
# the link is removed before step e runs. With SURVEY=1 a logging stand-in takes Python's place during step e instead and
# the Python calls step e makes are listed (19 Dec, 08e0..a33041f: one, studio/tools/read_form.py irm0002e.pdf, step 030).
#   bash tests/check_se5b_image_tree.sh [<commit, default HEAD>]      (from studio/; never :4400; US$0)
#   SIX_NO_READER=1 bash tests/check_se5b_image_tree.sh                (the six loaded with no reader; lines S)
set -euo pipefail
STUDIO=$(cd "$(dirname "$0")/.." && pwd)
REPO=$(git -C "$STUDIO" rev-parse --show-toplevel)
P=ai-workers/problem-1-pathway-setup-and-form-filling
REF=${1:-HEAD}
TOOLS=${SE5B_SETUP_TOOLS:-$REPO/.tools}
# SIX_NO_READER=1 (Lead 21 on #7865): the six are loaded with no reader too (an empty folder in .tools' place), as staging
# most likely got them; the check then runs step e with no reader, then with the real .tools as the reader (lines S).
READER=""
if [ "${SIX_NO_READER:-}" = 1 ]; then READER="$TOOLS"; TOOLS=$(mktemp -d "${TMPDIR:-/tmp}/se5b-no-tools-XXXXXX"); fi
OUT=$(mktemp -d "${TMPDIR:-/tmp}/se5b-image-XXXXXX")
trap 'rm -rf "$OUT"; [ -n "${READER:-}" ] && rm -rf "$TOOLS"' EXIT
git -C "$REPO" archive "$REF" -- "$P/prototype" "$P/official-sources" AGENTS.md | tar -x -C "$OUT"
cd "$OUT/$P/prototype"
# the ignore list's leave-outs that git tracks (the untracked ones are not in a commit either)
rm -rf studio/var studio/web/dist studio/tests studio/evidence studio/deploy/cdk tests
find . \( -name '*.log' -o -name '.env' -o -name '.env.*' -o -name '.DS_Store' \) -not -path '*/node_modules/*' -delete
# the installed packages (the image runs npm ci on the same lockfiles; here those installs are linked)
rm -rf studio/node_modules node_modules
ln -s "$STUDIO/node_modules" studio/node_modules
ln -s "$(readlink -f "$STUDIO/../node_modules")" node_modules
mkdir -p studio/var studio/imagecheck
cp "$STUDIO/tests/check_se5b_staging_visitor_visa.ts" studio/imagecheck/check_se5b_image.ts
STEP=""
if [ "${SURVEY:-}" = 1 ]; then
  STEP="$OUT/shim"; mkdir -p "$STEP/solution-1-prototype/.venv/bin"
  printf '#!/bin/sh\necho "$*" >> "%s/calls.log"\nexec "%s/solution-1-prototype/.venv/bin/python" "$@"\n' "$STEP" "$TOOLS" > "$STEP/solution-1-prototype/.venv/bin/python"
  chmod +x "$STEP/solution-1-prototype/.venv/bin/python"
fi
echo "image tree of $REF: $(find "$OUT" -type f -not -path '*/node_modules/*' | wc -l) files; no .tools (no Python) during step e${STEP:+ (survey: a logging stand-in)}"
cd studio
code=0
SE5B_SIX_NO_READER="${SIX_NO_READER:-}" SE5B_READER_TOOLS="$READER" SE5B_SETUP_TOOLS="$TOOLS" SE5B_STEP_TOOLS="$STEP" node_modules/.bin/tsx --tsconfig api/tsconfig.json imagecheck/check_se5b_image.ts || code=$?
if [ -n "$STEP" ]; then echo "Python calls step e made:"; sed "s#$OUT/##g" "$STEP/calls.log" 2>/dev/null | sort | uniq -c || echo "  none"; fi
exit $code
