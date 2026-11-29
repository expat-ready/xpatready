# LR-193 (file named OS-0lr193.sh: check-guards-d.sh reads only OS-<digits>…; Lead 17 on #4241, from #4235's review): on
# Mergify's "dequeued", autocover's read of a full run's jobs and the full runs (full_state) that cannot be read keep
# the review label and are red (exit 2); each row undoes one part, so check-queue-gate.sh must then fail.
MUT="$MUT"'
LR193 fullproof|product/tools/queue-gate.sh|s/^        if has "\$LABEL" \&\& \[ "\${full_state:-}" = unread \]; then .*$/        true/|check-queue-gate.sh
LR193 jobs|product/tools/queue-gate.sh|s/\(per_page=100" 2>\/dev\/null) ..\) { cov_unread=1; return 1; }/\1 { return 1; }/|check-queue-gate.sh'
