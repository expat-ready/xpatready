# Lead 17 (29 Nov; file named OS-0rr17.sh: check-guards-d.sh reads only OS-<digits>...): a fresh independent reviewer's
# decision ("Fresh reviewer: <verdict> <sha>") starts a new round count in review-rounds.py, so round 3+ never waits on the
# Lead or the founder (P-293's "or a fresh reviewer").
TESTS="$TESTS check-review-rounds.sh"   # review-rounds.py: the limit, the allowance, the fresh reviewer
MUT="$MUT"'
RR17 fresh|product/tools/review-rounds.py|s/        if fresh and rounds >= allowed:   # the limit/        if False:   # the limit/|check-review-rounds.sh
RR17 reset|product/tools/review-rounds.py|s/            rounds, ids = 1, \[str(c.get("id", "?"))\]/            ids = [str(c.get("id", "?"))]/|check-review-rounds.sh
RR17 approved|product/tools/review-rounds.py|s/            approved = \[sha.lower()\] if/            approved = [] if/|check-review-rounds.sh
RR17 prose|product/tools/review-rounds.py|s/^FRESH = re.compile(r"^\\s\*/FRESH = re.compile(r"/|check-review-rounds.sh
RR17 message|product/tools/review-rounds.py|s/Fresh reviewer: <verdict> <sha>/a fresh line/|check-review-rounds.sh
RR17 limit|product/tools/review-rounds.py|s/        if fresh and rounds >= allowed:/        if fresh:/|check-review-rounds.sh
RR17 quote|product/tools/review-rounds.py|s/^FRESH = re.compile(r"^\\s\*fresh/FRESH = re.compile(r"^\\s*(?:>\\s*)?fresh/|check-review-rounds.sh'
