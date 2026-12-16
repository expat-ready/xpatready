<!-- R1.106 records (branch claude/eloquent-gates-en1ggw, PR #5670), Q-106 for Lead 50 (Founder desk 3). Lines for the Lead to post, each as its own PR comment, in this order. A lane's gate lines are refused by hook P-911, so they are staged here. -->

1. **Walk on main's head (P-339):** run `gh workflow run walks.yml --ref main -f journeys="j_106"` (or comment `/run walks j_106` on #5693, main's head 735c64b6d's merge). Post its run id on #5670. With a PASS, qa moves R1.106 to Works with that run id. This PR does not have to merge first: j_106 tests main's app code, and this PR changes none.

2. **Batch failure** (batch #5678, run 47764164459): the only red suite was `check_fo4p2b_prospect_activity_browser.ts` (PA6, focus after a save; screens), failed twice, in shard (16), and that made ci red. #5670 changes only qa records and one qa check (`tests/qa/r1106_qa906_api_probe.ts`, not in any suite list), so it cannot touch that suite. Post:

Batch failures covered: 47764164459: shard (16), ci

3. **Review:** a fresh reviewer read the diff against main (lines below, in `claude-eloquent-gates-en1ggw.review.md`). Post with the full head SHA it names:

Reviewer: Approve c813f6e773eba4b40f650c1ed95654dc7960604b

Then relabel `review: approved` (records only).
