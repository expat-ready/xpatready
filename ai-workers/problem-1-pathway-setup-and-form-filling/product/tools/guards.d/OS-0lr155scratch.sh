# LR-155 slice (memory-enforcement audit top 15 no. 13, memory qa-scratch-disk-cap; lab lane rules-enforce, 29 Nov):
# stop-check.sh part (7) blocks once when this session's scratch folder is over 3 GB; each row switches one part off, so
# check-stop-check.sh fails.
MUT="$MUT"'
LR155S block|product/tools/stop-check.sh|s/      elif \[ "$kb" -gt "$capkb" \]; then reasons=/      elif false; then reasons=/|check-stop-check.sh
LR155S own|product/tools/stop-check.sh|s/for d in "$rr"\/\*\/"$sid"; do/for d in "$rr"\/*\/*; do/|check-stop-check.sh
LR155S rule|product/tools/stop-check.sh|s/reasons="$reasons- Rule LR-155: this session/reasons="$reasons- this session/|check-stop-check.sh
LR155S once|product/tools/stop-check.sh|s/case "$seen" in \*" $rr "\*) continue;; esac; //|check-stop-check.sh
LR155S id|product/tools/stop-check.sh|s/grep -qE .\^\[A-Za-z0-9_-\]+\$./grep -q ./|check-stop-check.sh
LR155S perl|product/tools/stop-check.sh|s/      case $t in perl) perl -e/      case $t in perlx) perl -e/|check-stop-check.sh
LR155S notimer|product/tools/stop-check.sh|s/125) why="no timeout, gtimeout or perl to bound du";;/125) why="du ran out of time";;/|check-stop-check.sh'
