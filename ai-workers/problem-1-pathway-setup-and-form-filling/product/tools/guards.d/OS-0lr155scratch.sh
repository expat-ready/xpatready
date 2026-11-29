# LR-155 slice (memory-enforcement audit top 15 no. 13, memory qa-scratch-disk-cap; lab lane rules-enforce, 29 Nov):
# stop-check.sh part (7) blocks once when this session's scratch folder is over 3 GB; each row switches one part off, so
# check-stop-check.sh fails.
MUT="$MUT"'
LR155S block|product/tools/stop-check.sh|s/    elif \[ "$kb" -gt "$capkb" \]; then reasons=/    elif false; then reasons=/|check-stop-check.sh
LR155S own|product/tools/stop-check.sh|s/for d in "$r"\/\*\/"$sid"; do/for d in "$r"\/*\/*; do/|check-stop-check.sh
LR155S rule|product/tools/stop-check.sh|s/reasons="$reasons- Rule LR-155: this session/reasons="$reasons- this session/|check-stop-check.sh'
