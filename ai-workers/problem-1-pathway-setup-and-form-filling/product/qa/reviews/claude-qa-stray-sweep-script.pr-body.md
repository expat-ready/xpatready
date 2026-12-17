**qa: the stray-address sweep as a replayable check (for the tech lead; Lead 4's ask through the desk, 17 Dec 05:5x IST, and the tech lead's answer 1 on [expat-ready/xpatready#7382](https://github.com/expat-ready/xpatready/pull/7382)).** Tests and records only; no app code. Live AI off, US$0.

**What.** `prototype/studio/tests/qa/check_stray_addresses_1216.cjs`: the script behind `product/qa/reports/2026-12-16-explore-stray-addresses.md`, with its verdict rules, a usage header, and one line in `tests/qa/README.md`. It reads the route list from the code, builds the strays around each route, opens every address typed straight in three ways (signed out, the demo picker's Case officer, the firm's Owner), prints each failing address with the open row it belongs to (QA-1340 to QA-1349), and exits 0 only when none fails.

**Checks and results.**
* The full run behind the report, main 38e482cbeb, isolated golden copy `qa_stray` :4471: 407 PASS, 252 FAIL of 659.
* A trial of this file as committed, main 74ef5a2c38, fresh isolated copy `qa_stray` :4471 (not reset to the finished story), `ONLY` set to 12 addresses: it ran end to end, 3 PASS, 9 FAIL, exit 1. `/cases/client` now shows Page not found with "Back to cases" (after #7410); `/cases`, `/content`, `/home` as the picker's person, `/settings/team`, `/book`, `/_throw`, `/library` as the picker's person, `/c/<wrong id>` and `/platform/offices/<wrong id>` still fail.
* `node --check` on the file: exit 0. `bash product/tools/check-docs.sh`: exit 0.

**Not run.** The full 659 addresses were not run again on today's main (about 25 minutes with the reset); the counts by row in the header are from 16 Dec. The file is not added to `run-suites.sh`: it fails while the rows are open, so it is a qa check to run by hand until they close.

**Before and after:** nothing visible. **On the demo:** nothing. **Cost:** US$0. **Risk:** low (one new test file, one README line). **How to revert:** revert this PR.

**Questions for the tech lead:** when the STRAY-ROUTES rows close, should this join the nightly set, or should its stray kinds go into `tests/check_all_screens_sweep_browser.ts`? Recommended: the second, one sweep.

Mutation: none: no app code, a qa check and records only
Duplicate check: read origin/main 74ef5a2c38 and the open PRs on 17 Dec: no file `tests/qa/check_stray_addresses*` and no open PR adds one.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqDz3dpZ6erpWd3iNG
