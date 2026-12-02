# P-893 (founder A578, 2 Dec; Lead 2's tooling row): claude[bot]'s GitHub review APPROVED on the exact head counts as the
# Approve line and as the label on a records-only or tooling PR only (claude-approve.sh and every gate that reads it).
# Each part switched off in turn, its test must then fail.
TESTS="$TESTS check-claude-approve.sh"
MUT="$MUT"'
OS893 login|product/tools/claude-approve.sh|s/select((\.user\.login \/\/ "") == \$b and /select(/|check-claude-approve.sh
OS893 head|product/tools/claude-approve.sh|s/ and \.commit_id == \$h and / and /|check-claude-approve.sh
OS893 verdict|product/tools/claude-approve.sh|s/\[ "\$st" = APPROVED \]/true/|check-claude-approve.sh
OS893 app code|product/tools/claude-approve.sh|s/{ echo app; return; }/{ true; }/|check-claude-approve.sh
OS893 fail closed|product/tools/claude-approve.sh|s/rv=\$(pages "pulls\/\$PR\/reviews") .. {.*/rv=$(pages "pulls\/$PR\/reviews") \&\& true/|check-claude-approve.sh
OS893 workflow|../../.github/workflows/pr-suites.yml|s/          grep -qx .\[1-9\]\[0-9\]\*. <<< "\$ok" .. REPO=.*/          true \\/|check-claude-approve.sh
OS893 people first|product/tools/queue-gate.sh|s/if \[ -z "\$last" \] \&\& claude_ok; then/if claude_ok; then/|check-queue-gate.sh
OS893 status head|product/tools/queue-gate.sh|s/  claude_ok .. return 0$/  true/|check-queue-gate.sh
OS893 guard team|product/tools/label-guard.sh|s/ and (\.user\.login \/\/ \\"\\") != \\"claude\[bot\]\\"//|check-label-guard.sh
OS893 guard head|product/tools/label-guard.sh|s/\[ "\$1" = "\$AFTER" \] \&\& //|check-label-guard.sh
OS893 inline head|../../.github/workflows/comment-run.yml|s/ and \.commit_id == env\.HEAD and / and /|check-comment-run.sh
OS893 queue status|../../.mergify.yml|s/              - check-success = claude-approve/              - check-success = ci/|check-mergify-scopes.sh'
