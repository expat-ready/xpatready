# LR-155 slice (memory-enforcement audit top 15 no. 12 (b), P-478; lab lane rules-enforce, 29 Nov): the Lead's message to
# the founder names each PR or issue as a full link (founder-link-check.py, stop-check.sh part (8)); each row switches one
# part off, so check-founder-link-check.sh fails.
TESTS="$TESTS check-founder-link-check.sh"
MUT="$MUT"'
LR155L exit|product/tools/founder-link-check.py|s/^sys.exit(1 if bare else 0)/sys.exit(0)/|check-founder-link-check.sh
LR155L linked|product/tools/founder-link-check.py|s/    if n not in linked and n not in bare:/    if n not in bare:/|check-founder-link-check.sh
LR155L fence|product/tools/founder-link-check.py|s/^text = re.sub(r"```.\*?(```.\\Z)", " ", text, flags=re.S)/pass/|check-founder-link-check.sh
LR155L https|product/tools/founder-link-check.py|s/r"https:\/\/github/r"(?:https:\/\/)?github/|check-founder-link-check.sh
LR155L wired|product/tools/stop-check.sh|s/  \[ -n "$bare" \] \&\& reasons=/  false \&\& reasons=/|check-founder-link-check.sh
LR155L lead|product/tools/stop-check.sh|s/^if \[ "$LANE" = lead \]; then   # part (8)/if true; then   # part (8)/|check-founder-link-check.sh
LR155L rule|product/tools/stop-check.sh|s/reasons="$reasons- Rule P-478: this message/reasons="$reasons- this message/|check-founder-link-check.sh'
