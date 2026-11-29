# LR-155 slice (memory-enforcement audit top 15 no. 11, P-557; lab lane rules-enforce, 29 Nov): stop-check.sh names
# unpushed commits on a branch with no upstream too (B168); each row switches one part off, so check-stop-check.sh fails.
MUT="$MUT"'
LR155P noupstream|product/tools/stop-check.sh|s/ahead=$(git rev-list --count HEAD --not --remotes 2>\/dev\/null)/ahead=0/|check-stop-check.sh
LR155P upstream|product/tools/stop-check.sh|s/ahead=$(git rev-list --count .@{upstream}..HEAD. 2>\/dev\/null)/ahead=0/|check-stop-check.sh
LR155P rule|product/tools/stop-check.sh|s/}Rule P-557: $ahead/}$ahead/|check-stop-check.sh
LR155P detached|product/tools/stop-check.sh|s/br="a detached HEAD"; //|check-stop-check.sh'
