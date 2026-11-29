# LR-123 health-watch part (lab lane, 29 Nov; file named OS-0lr123.sh: check-guards-d.sh reads only OS-<digits>…): the
# queue/CI health watch (pipeline-heartbeat.yml, lead-gap.yml) runs with the Mac off. Each row puts one watch where the Mac
# would stop it, or switches one rule of the check off, so check-health-watch.sh must then fail.
TESTS="$TESTS check-health-watch.sh"
MUT="$MUT"'
LR123 hosted|../../.github/workflows/pipeline-heartbeat.yml|s/runs-on: ubuntu-latest/runs-on: self-hosted/|check-health-watch.sh
LR123 cron|../../.github/workflows/lead-gap.yml|/^ *- cron:/d|check-health-watch.sh
LR123 runner rule|product/tools/check-health-watch.sh|s/\[\[ "\$t" =~ ^ubuntu-\[a-z0-9.\]+\$ \]\]/true/|check-health-watch.sh
LR123 mac rule|product/tools/check-health-watch.sh|s/grep -qiE "\$MAC" \&\& {/false \&\& {/|check-health-watch.sh'
