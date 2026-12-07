#!/bin/bash
# Push guard (P-82): ported from the P-81 filtered-mirror push check. Refuses a range of commits that adds
# an excluded path, a PDF, a secret, a personal name, a bulk delete without its reason (ENF-803) or an image over 300 KB (LR-162). Called by .githooks/pre-push for every pushed ref
# and by the CI guard job for each pull request.
#   push-guard.sh <old>..<new> [...]   check the given commit ranges
#   push-guard.sh --unpushed <sha> [remote]   check every commit on <sha> not on <remote>'s branches (default origin)
# Exit 1 and print every violation; exit 0 when the range is clean.
set -u
GDIR="$(cd "$(dirname "$0")" && pwd)"; HERE="$(git rev-parse --show-toplevel)"; cd "$HERE" || exit 2

# Never on GitHub (P-81): sources/, code/, archive/, local tools, databases/dumps, archives, env/secret files, every PDF
# except the manifest-checksummed official blanks under official-sources/ (P-83, enforced below), and any .pem key file
# (LR-174: the org App's private key lives outside the repository).
# A bare name too: lane worktrees link .tools (lane.sh setup), and a link is a file, not a folder.
PATH_RE='(^|/)(sources|code|archive|\.tools)/|^(sources|code|archive|\.tools)$|(^|/)\.tools$|\.(pdf|zip|tar\.gz|dump|sql\.gz|pem)$|(^|/)\.env(\.|$)'
# Secrets: private keys and the well-known token shapes, plus high-entropy key=value assignments.
SECRET_RE='-----BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22}|sk-[A-Za-z0-9_-]{20}|xox[baprs]-[A-Za-z0-9-]{10}|AIza[0-9A-Za-z_-]{35}|(password|passwd|api[_-]?key|secret|token)[[:space:]]*[:=][[:space:]]*["'"'"']?[A-Za-z0-9._~+/=-]{16,}'
# S1 (OS-PM 3, 25 Nov): a value that is wholly an UPPER_SNAKE constant name (with at least one underscore, so an
# all-capitals key such as an AWS key ID is never one), bare and followed by , } ) or the end of
# the line, is a Nest provider's injection token, not a secret: it is replaced by "=const" before the secrets scan, so
# only that assignment is dropped and a real value elsewhere on the line still refuses. Key letters spelled both cases
# (the scan is case-insensitive; the value test must not be). Test: check-push-guard-fixtures.sh (S1 rows).
CONST_KEY='([Pp][Aa][Ss][Ss][Ww][Oo][Rr][Dd]|[Pp][Aa][Ss][Ss][Ww][Dd]|[Aa][Pp][Ii][_-]?[Kk][Ee][Yy]|[Ss][Ee][Cc][Rr][Ee][Tt]|[Tt][Oo][Kk][Ee][Nn])'
CONST_SED="s/${CONST_KEY}[[:space:]]*[:=][[:space:]]*[A-Z][A-Z0-9]*_[A-Z0-9_]*([[:space:]]*([,})]|\$))/\\1=const\\2/g"
# S2 (Lead 12, 4 Dec, R1.91's j_91.ts): a value that is wholly a read of a named environment variable,
# process.env.UPPER_SNAKE with at least one underscore, as S1 (so a key ID such as AKIA… is never a name) (optionally followed by `!` or `?? ""`), then , } ) ; or the end of the line, names where a
# secret comes from and is never the secret itself: it is replaced by "=env" before the scan, like S1's constants. A
# real value elsewhere on the line still refuses. Test: check-push-guard-fixtures.sh (S2 rows).
ENV_SED="s/${CONST_KEY}[[:space:]]*[:=][[:space:]]*process\\.env\\.[A-Z][A-Z0-9]*_[A-Z0-9_]*(!|[[:space:]]*\\?\\?[[:space:]]*\"\")?([[:space:]]*([,});]|\$))/\\1=env\\3/g"
# S3 (P-912, founder 4 Dec "Allow those 3 lines"; FO-3s2, R1.43; P-918, founder 5 Dec "Yes, that line in that file only": FO-6v p2, R1.54; P-941, founder 7 Dec "Yes, allow both (Recommended)": FO-11, R1.52): in exactly these files, exactly this literal on an added
# line is replaced by "P912_ALLOWED" before the secrets scan, nothing broader. The rest of the line is still scanned, so a
# real secret beside it refuses; the same literal at any other path, or any other secret-shaped text in these files,
# refuses. Without python3 nothing is masked (fail closed: the lines refuse). Test: check-push-guard-fixtures.sh (S3 rows).
#   path <TAB> literal
S3_MASK='ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_fo3s2_google_adapter.ts	sample-client-secret-fo3s2-0123456789
ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/platform/oauth/oauth.ts	client.clientSecret.reveal()'
# P-918's literal is built from parts, as in check-push-guard-fixtures.sh, so this file never carries a line the guard refuses.
S3_WK="webhookSe""cret"
S3_MASK="$S3_MASK
ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/front-office/signing/choose.ts	$S3_WK: boldsign.$S3_WK"
# P-941 (founder 7 Dec 15:5x IST "Yes, allow both (Recommended)"; FO-11 L-11a PR 2, R1.52): Meta's code exchange in
# meta.adapter.ts, and the Meta stand-in's Sample app secret in its test fixture (built from parts, as P-918's).
S3_HX="0123456789abcdef""0123456789abcdef"
S3_MASK="$S3_MASK
ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/front-office/whatsapp/meta.adapter.ts	this.o.appSecret.reveal()
ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/fixtures/fo11-whatsapp/meta-server.ts	$S3_HX"
s3_mask() {
  command -v python3 >/dev/null 2>&1 || { cat; return; }
  python3 -I -c 'import sys
rules={}
for l in sys.argv[1].splitlines():
    p,_,lit=l.partition("\t")
    if p and lit: rules.setdefault(p,[]).append(lit)
path=None
for raw in sys.stdin.buffer:
    line=raw.decode("utf-8","surrogateescape")
    if line.startswith("diff --git "): path=None
    elif line.startswith("+++ "):
        p=line[4:].rstrip("\n"); path=p[2:] if p.startswith("b/") else None
    elif line.startswith("+") and path in rules:
        for lit in rules[path]: line=line.replace(lit,"P912_ALLOWED")
    sys.stdout.buffer.write(line.encode("utf-8","surrogateescape"))' "$S3_MASK"
}
# Personal names (AGENTS.md rule 5: roles, not names). Edit this list when a name must be added.
NAMES_RE='\b(Ranjan|Sanjay|Tanu|Vishrutha|Ayush|Vivek|Ishaan|Tanvi)\b'
# L1 (B170a, accepted by Lead 16, 11 Nov): the XFA engine's four made-up test PDFs (no IRCC form: a "Sample Services
# Form" and three ~1.5 KB encryption samples; its unit tests need them), admitted by path AND SHA-256 only. Other bytes at
# these paths, or these bytes at any other path, still refuse. Test: check-push-guard-fixtures.sh.
FIXTURE_PDFS='packages/xfa-engine/fixtures/synthetic/synthetic-form.pdf 945434b8b64395dcc2570acf38f43f600118137d79b09bec587cbad83126dd15
packages/xfa-engine/src/__tests__/fixtures/aesv2-cleartext-metadata.pdf 35d418d0d5fbc020780facc151edeb666fa0844af4e1745482d9d414ffa9d4fb
packages/xfa-engine/src/__tests__/fixtures/aesv2-sample.pdf 16892a0dae502879df423609ede5679ba8c90b4fefcfcaaf12d0fb835e804614
packages/xfa-engine/src/__tests__/fixtures/rc4-sample.pdf c9949be9719f563c39c10ef9c099f9d8c8a893c2d6689a74523b58d265a060c1'
# Self-exclusion: this file legitimately contains the name list; it is skipped for the names scan only
# (the secrets scan still covers it). Add future names to NAMES_RE — this file is the mechanism.
GUARD_REL="ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/push-guard.sh"

bad=0
# Private temp folder, created up front: if it cannot be made the guard refuses (fail closed). Before 6 Nov it wrote
# fixed /tmp files; where /tmp was not writable (the Mac's sandbox) every scan silently found nothing and said "clean".
G_TMP=$(mktemp -d "${TMPDIR:-/tmp}/push-guard.XXXXXX" 2>/dev/null) && [ -d "$G_TMP" ] && [ -w "$G_TMP" ] \
  || { echo "push guard: REFUSED — cannot create a temp folder under ${TMPDIR:-/tmp}, so nothing could be checked"; exit 1; }
trap 'rm -rf "$G_TMP"' EXIT
check_range() {
  local range="$1" commits
  # Intentionally unquoted: $range carries several rev-list args (e.g. "HEAD --not --remotes").
  commits=$(git rev-list $range 2>/dev/null) || { echo "GUARD: unresolvable range '$range' — refusing"; bad=1; return; }
  [ -n "$commits" ] || return 0
  # ENF-803 (P-803): a commit deleting more than 50 files needs "BULK-DELETE-OK: <reason>" (22 Nov: 54e27fc66, 10,753 files).
  bash "$GDIR/bulk-delete-guard.sh" range $range || bad=1
  # LR-162 (Lead 11, 28 Nov; LR-095): an image (png, jpg, jpeg, webp, gif) new to history and over IMAGE_MAX_KB (300)
  # refuses: image-size.sh --enforce on the same range; the --unpushed form counts the head over the remote's branches.
  # Its exit 2 (cannot read the range, tool missing) refuses too. Test: check-push-guard-images.sh.
  local img_out img_rc
  case "$range" in
    *" --not --remotes="*) img_out=$(bash "$GDIR/image-size.sh" --enforce --remote "${range##* --not --remotes=}" "${range%% *}" 2>&1); img_rc=$? ;;
    *..*) img_out=$(bash "$GDIR/image-size.sh" --enforce "$range" 2>&1); img_rc=$? ;;
    *) img_out="not a base..head range"; img_rc=2 ;;
  esac
  if [ "$img_rc" = 1 ]; then
    printf '%s\n' "$img_out" | grep '^  OVER ' | sed "s/^  /GUARD: image too big in $range (LR-162; shrink it, e.g. pngquant or a smaller viewport, then amend): /"; bad=1
  elif [ "$img_rc" != 0 ]; then
    echo "GUARD: image size could not be checked in $range — refusing ($(printf '%s' "$img_out" | head -1))"; bad=1
  fi
  # Paths added, modified, renamed-to or copied-into by the range (deletions are safe, so D is excluded).
  # P-83: a .pdf is admitted ONLY under official-sources/ and only when the blob's SHA-256 at its commit
  # equals a "sha256" value in an official-sources/*/manifest.json at the range tip; every other PDF refuses.
  local tip pdf_dir manifest_list
  tip=$(echo "$commits" | head -1)
  pdf_dir='ai-workers/problem-1-pathway-setup-and-form-filling/official-sources/'
  manifest_list="$G_TMP/manifests"
  git ls-tree -r --name-only "$tip" -- "$pdf_dir" 2>/dev/null | grep '/manifest\.json$' | while read -r m; do
    git show "$tip:$m" 2>/dev/null | grep -oE '"sha256"[[:space:]]*:[[:space:]]*"[0-9a-f]{64}"' | grep -oE '[0-9a-f]{64}'
  done | sort -u > "$manifest_list"
  while IFS=$'\t' read -r c f; do
    [ -n "$f" ] || continue
    case "$f" in
      *.pdf|*.PDF)
        want=$(printf '%s\n' "$FIXTURE_PDFS" | awk -v f="$f" '$1 == f { print $2 }')
        if [ -n "$want" ]; then
          h=$(git show "$c:$f" 2>/dev/null | shasum -a 256 | cut -d' ' -f1)
          [ "$h" = "$want" ] || { echo "GUARD: engine test PDF with other bytes than its listed SHA-256 (L1): $f"; bad=1; }
          continue
        fi
        case "$f" in
          "$pdf_dir"*) ;;
          *) echo "GUARD: excluded path in $range -> $f"; bad=1; continue ;;
        esac
        h=$(git show "$c:$f" 2>/dev/null | shasum -a 256 | cut -d' ' -f1)
        grep -qx "$h" "$manifest_list" 2>/dev/null || { echo "GUARD: PDF under official-sources but not manifest-checksummed (P-83): $f"; bad=1; }
        ;;
      *)
        printf '%s\n' "$f" | grep -iqE "$PATH_RE" && { echo "GUARD: excluded path in $range -> $f"; bad=1; }
        ;;
    esac
  done < <(echo "$commits" | while read -r c; do git diff-tree --no-commit-id -r --diff-filter=AMRC --name-only "$c" | sed "s/^/$c\t/"; done)
  rm -f "$manifest_list"
  # Added lines only: secrets and personal names.
  # Held in variables, not files, so a failed write can never read as "nothing found" (#1174 review m4).
  local hits
  hits=$(git log -p --format='' $range 2>/dev/null | s3_mask | grep -nE '^\+' | grep -ivE '^\+\+\+' | LC_ALL=C sed -E -e "$CONST_SED" -e "$ENV_SED" | grep -inE -e "$SECRET_RE" | head -5)
  [ -n "$hits" ] && { printf '%s\n' "$hits" | while read -r m; do echo "GUARD: possible secret in $range: $m"; done; bad=1; }
  hits=$(git log -p --format='' $range -- . ":(exclude)$GUARD_REL" 2>/dev/null | grep -nE '^\+' | grep -inE -e "$NAMES_RE" | head -5)
  [ -n "$hits" ] && { printf '%s\n' "$hits" | while read -r m; do echo "GUARD: personal name in $range: $m"; done; bad=1; }
}

if [ "${1:-}" = "--unpushed" ]; then
  # Only the pushed remote's own branches count as already checked (#1174 review m2): never a hand-made ref under
  # refs/remotes/ (pr/, rev/ ...) or another remote. A rev-list error refuses (m3).
  rem="${3:-origin}"
  cs=$(git rev-list "$2" --not --remotes="$rem" 2>/dev/null) || { echo "GUARD: cannot list commits of '$2' — refusing"; exit 1; }
  [ -n "$cs" ] && check_range "$2 --not --remotes=$rem"
else
  for r in "$@"; do check_range "$r"; done
fi
[ "$bad" = 0 ] && echo "push guard: clean" || { echo "push guard: REFUSED — see above (P-81/P-82: sources/, code/, archive/, PDFs, tools, databases, secrets and personal names never go to GitHub; LR-162: no image over 300 KB)"; exit 1; }
exit 0
