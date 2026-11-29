# LR-155 slice (memory-enforcement audit 27 Nov row 53, LR-104): start-cap-guard.py, a PreToolUse hook on start_session /
# create_session, refuses the session start past 5 in one turn (the start being checked and refused starts not counted;
# review of #4321). Each row switches one part off, so check-start-cap-guard.sh must fail.
TESTS="$TESTS check-start-cap-guard.sh"
MUT="$MUT"'
LR155C cap|product/tools/start-cap-guard.py|s/^    if n >= cap:/    if False:/|check-start-cap-guard.sh
LR155C reset|product/tools/start-cap-guard.py|s/^                starts, failed = \[\], set()$/                pass/|check-start-cap-guard.sh
LR155C side|product/tools/start-cap-guard.py|s/^            elif e.get("isSidechain"):$/            elif False:/|check-start-cap-guard.sh
LR155C origin|product/tools/start-cap-guard.py|s/ and origin.get("kind") != "human":/ and False:/|check-start-cap-guard.sh
LR155C result|product/tools/start-cap-guard.py|s/return "tool_result" not in kinds and /return /|check-start-cap-guard.sh
LR155C name|product/tools/start-cap-guard.py|s/(start_session.create_session)\$/(start_session)$/|check-start-cap-guard.sh
LR155C own|product/tools/start-cap-guard.py|s/ and not (own_id and i == own_id))/)/|check-start-cap-guard.sh
LR155C failed|product/tools/start-cap-guard.py|s/ if i not in failed and / if /|check-start-cap-guard.sh
LR155C ismeta|product/tools/start-cap-guard.py|s/ or entry.get("isSidechain") or entry.get("isMeta"):/ or entry.get("isSidechain"):/|check-start-cap-guard.sh
LR155C compact|product/tools/start-cap-guard.py|s/^    if entry.get("isCompactSummary") or entry.get("isVisibleInTranscriptOnly"):/    if False:/|check-start-cap-guard.sh'
