# L-PIPE11 challenge: the Done when's staging half (review round 1, I2)

The row's Done when: "the reset runs on staging (task id quoted), then check_qa908_demo_streams against the staging URL passes 8/8 (run quoted); the same tool pointed at a production account, role or environment name refuses before any write (a test shows each of the three refusals)".

**Evidence that the staging half cannot be met as written** (studio paths, on origin/main c3c1ea62d):
- `tests/qa/check_qa908_demo_streams.ts:20-22` builds `http://localhost:<port>` and reads through local psql; there is no staging URL argument.
- `:46-47` signs in through `/api/platform/session/local`, which is refused unless PLATFORM_IDENTITY is local, and that setting is itself refused off local (`api/src/platform/config/settings.ts:221`). Staging runs Cognito.
- `:43-45` needs a lead of the Sample firm owned by user-R. The tool seeds no lead: IR-2c's six (`seedDemoFrontOffice`) need the front office's Nest services, and the row allows no hand SQL.
- The row itself says the lane never runs the tool on staging (the run is by hand from main).

**What this PR proves instead:** the three refusals before any write (`tests/check_staging_reset_refusals.ts`). Locally, on an isolated copy, the tool's real steps followed by check_qa908 pass 8/8 twice, with the one lead inserted as the check's own `--setup` does.

**Proposed Done-when wording for the Lead to accept** (no new scope here): "the same tool pointed at a production account, role or environment name refuses before any write (a test shows each of the three refusals); on an isolated copy, its steps followed by check_qa908_demo_streams pass 8/8 twice. The staging run (task id) and check_qa908 against staging follow by hand after merge, once a follow-up row gives check_qa908 a staging mode (Cognito wall-user sign-in, lead found through the API) and the Sample firm a lead on staging."

Recommendation: accept the wording above and open the follow-up row (owner: runtime).
