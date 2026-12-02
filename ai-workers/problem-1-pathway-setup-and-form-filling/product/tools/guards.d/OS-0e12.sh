# E1 + E2 (Lead 18, 29 Nov; file named OS-0e12.sh: check-guards-d.sh reads only OS-<digits>...): the Lead's copy starts every
# session on origin/main or the session does not start (lead-sync.sh start, session-start.sh); lead-watch ACTs on a copy
# behind origin/main (lead-sync.sh behind, step 1c5).
TESTS="$TESTS check-lead-sync.sh"   # E1 + E2: start on main or refuse; ACT when behind
MUT="$MUT"'
E12 recut|product/tools/lead-sync.sh|s/    g switch -q -C "\$new" "\$M" 2>\/dev\/null/    true/|check-lead-sync.sh
E12 stash|product/tools/lead-sync.sh|s/  g stash push -q -m "\$name" >\/dev\/null 2>\&1 /  true /|check-lead-sync.sh
E12 merge|product/tools/lead-sync.sh|s/^  g merge -q --no-edit "\$M" >\/dev\/null 2>\&1 /  true /|check-lead-sync.sh
E12 abort|product/tools/lead-sync.sh|s/{ g merge --abort >\/dev\/null 2>\&1; refuse "\${did}merging \$M into \$br/{ refuse "${did}merging $M into $br/|check-lead-sync.sh
E12 proof|product/tools/lead-sync.sh|s/^\[ "\$left" = 0 \] /true /|check-lead-sync.sh
E12 tmppack|product/tools/lead-sync.sh|s/-name .tmp_pack_\*. -delete/-name nothing -delete/|check-lead-sync.sh
E12 behind|product/tools/lead-sync.sh|s/    \[ "\$n" = 0 \] \&\& { echo "copy   in sync/    true \&\& { echo "copy   in sync/|check-lead-sync.sh
E12 marker|product/tools/lead-sync.sh|s/\[ -n "\$MARK" \] \&\& printf/false \&\& printf/|check-lead-sync.sh
E12 gate|product/tools/lead-sync-gate.sh|s/^\[ -s "\$gd\/lead-sync-refused" \]/false/|check-lead-sync.sh
E12 lift|product/tools/lead-sync.sh|s/^rm -f "\$MARK"/true/|check-lead-sync.sh
E12 upstream|product/tools/session-start.sh|s/git fetch -q origin main 2>\/dev\/null; then/git fetch -q origin main ${up:+"$up"} 2>\/dev\/null; then/|check-lead-sync.sh
E12 timeout|product/tools/lead-sync.sh|s/\${TO:+"\$TO" "\${SYNC_FETCH_S:-60}"}/timeout "${SYNC_FETCH_S:-60}"/|check-lead-sync.sh
E12 watch|product/tools/lead-watch.sh|s/^lsb=\$(bash "\$TOOLS\/lead-sync.sh" "\${LEAD_SYNC_MODE:-auto}"/lsb=$(true "$TOOLS\/lead-sync.sh" "${LEAD_SYNC_MODE:-auto}"/|check-lead-sync.sh'
