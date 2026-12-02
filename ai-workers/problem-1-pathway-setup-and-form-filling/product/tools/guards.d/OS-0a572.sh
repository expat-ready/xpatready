# A572 (founder, 2 Dec; file named OS-0a572.sh like OS-0e12.sh): the Lead's Stop hooks hold up a founder-typed turn only for
# its reply's wording and block on each issue once per check (stop-turn-filter.py); lead-watch merges main in itself
# when it safely can (lead-sync.sh auto, step 1c5).
TESTS="$TESTS check-stop-turn-filter.sh"   # A572: founder turns, once per check, lead-sync auto
MUT="$MUT"'
A572 founder|product/tools/stop-turn-filter.py|s/(block if REPLY_RULES.match(e) else deferred)/block/|check-stop-turn-filter.sh
A572 dedup|product/tools/stop-turn-filter.py|s/if fp in keep and/if False and/|check-stop-turn-filter.sh
A572 auto|product/tools/lead-sync.sh|s/    if g merge -q --no-edit "\$M" >\/dev\/null 2>\&1; then/    if true; then/|check-stop-turn-filter.sh
A572 dirty|product/tools/lead-sync.sh|s/    \[ -n "\$(g status --porcelain --untracked-files=no 2>\/dev\/null)" \] \&\& { echo "ACT   Mac copy \$n behind \$M with changed/    false \&\& { echo "ACT   Mac copy $n behind $M with changed/|check-stop-turn-filter.sh'
