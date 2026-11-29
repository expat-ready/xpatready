# LR-191 (file named OS-0lr191.sh: check-guards-d.sh reads only OS-<digits>…; Lead 16 on #4231, from #4203's review): on
# Mergify's "dequeued", a read error in covered() (the PR's comments, the failed batch's jobs) keeps the review label and
# is red (exit 2); each row undoes one half, so check-queue-gate.sh must then fail.
MUT="$MUT"'
LR191 exit2|product/tools/queue-gate.sh|s/^        if has "\$LABEL" \&\& \[ -n "\${cov_unread:-}" \]; then .*$/        true/|check-queue-gate.sh
LR191 unread|product/tools/queue-gate.sh|s/its comments cannot be read"; cov_unread=1; return 1;/its comments cannot be read"; return 1;/|check-queue-gate.sh
LR191 jobs|product/tools/queue-gate.sh|s/whose failed parts cannot be read now"; cov_unread=1; return 1;/whose failed parts cannot be read now"; return 1;/|check-queue-gate.sh'
