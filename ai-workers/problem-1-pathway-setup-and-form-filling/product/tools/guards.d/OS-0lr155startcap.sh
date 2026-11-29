# LR-155 slice (memory-enforcement audit 27 Nov row 53, LR-104): start-cap-guard.py, a PreToolUse hook on start_session /
# create_session, refuses the session start past 5 in one turn. Each row switches one part off, so
# check-start-cap-guard.sh must fail.
TESTS="$TESTS check-start-cap-guard.sh"
MUT="$MUT"'
LR155C cap|product/tools/start-cap-guard.py|s/^    if n >= cap:/    if False:/|check-start-cap-guard.sh
LR155C reset|product/tools/start-cap-guard.py|s/^                n = 0$/                pass/|check-start-cap-guard.sh
LR155C side|product/tools/start-cap-guard.py|s/ and not e.get("isSidechain"):/:/|check-start-cap-guard.sh
LR155C origin|product/tools/start-cap-guard.py|s/ and origin.get("kind") != "human":/ and False:/|check-start-cap-guard.sh
LR155C result|product/tools/start-cap-guard.py|s/return "tool_result" not in kinds and /return /|check-start-cap-guard.sh
LR155C name|product/tools/start-cap-guard.py|s/(start_session.create_session)\$/(start_session)$/|check-start-cap-guard.sh'
