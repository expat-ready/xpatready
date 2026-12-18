Title: pipeline: SETUP-DRIFT-ENF943 — approved set-up follows the live .mergify.yml; ENF-943 accepts one session's local_ and cse_ ids by its Lead number

**What and why.** Lane SETUP-DRIFT-ENF943 (tooling), Lead 12's brief via the Founder desk. lead-watch printed two false reds at every Lead check:
1. `conformance-check.py`: `mergify.max_parallel_checks: expected 12; found 2`, plus `queue_order`, and `batch_size` for verdicts, product and records (and verdicts' conditions). The live `.mergify.yml` values were deliberate and founder-merged. `design/engineering-approved-setup.json` was never updated. This PR does not touch `.mergify.yml`.
2. `RED ENF-943`: `lead-blockers.py` part (c) compared CURRENT-LEAD.md's `local_…` id (the desktop app's) with the view's `cse_…` id (claude.ai's) of the same session. Those never compare equal, so it read "one of them is wrong" on every run.

**Plan.**
1. Manifest 1.13.0 (change_log row): `max_parallel_checks` 2; `queue_order` urgent > verdicts > product > product-alone > pipeline > records; `batch_size` verdicts 6, product 4, records 6; verdicts' `queue_conditions_required` become the live qa: title rule (13 Dec control plan); the queues `urgent` and `product-alone` are pinned with their live conditions. Each changed value has a `source` note (`max_parallel_checks_source`, `queue_order_source`, `queues.<name>.source`) naming the `.mergify.yml` comment it comes from. The check reads only named keys, so the notes are inert.
2. `lead-blockers.py` part (c): a new `kind()` sorts an id as local (`local_`) or cloud (`cse_`/`session_`). When the one "▶ CURRENT Lead" session's id and CURRENT-LEAD.md's id are of different kinds, the title's `Lead <n>` decides. The same kind, or a kind unknown, compares ids as before. Every existing red stays: two CURRENT Leads, another Lead number, no CURRENT Lead, no `current_lead` line.
3. `check-lead-blockers.sh`: three new (c) cases. A mixed-id pass (local_ against cse_, same Lead 56). A mixed-id fail (session_ id, title Lead 57). A check that mixed ids still show two CURRENT Leads as red.

**Checks and results** (each command and its exit code):
* `bash product/tools/check-lead-blockers.sh`: 19 passed, 0 failed, exit 0. With main's `lead-blockers.py` put back, the new mixed-id pass case fails (18/1). So the test proves the fix.
* `python3 product/tools/conformance-check.py --manifest product/design/engineering-approved-setup.json` (reads origin/main's `.mergify.yml`): every mergify item passes (13 of 13), `enforced: yes · 37 of 37 checked items pass`, exit 0. Before this change, 5 mergify items failed.
* Conformance test: no `tools/check-*conformance*` exists. The run above is the test on the new manifest.

**Before and after:** nothing visible.

**On the demo:** nothing.

**Cost:** US$0.

**Risk:** low. Pipeline tooling only, no app code. The manifest now pins today's live values, so a quiet revert of a founder-merged value turns red, as it should. When max_parallel_checks goes back to 6 (ticket 5023043), this file needs the same change in that PR. Part (c): a title match is weaker than an id match. It is used only when the two ids cannot be compared, and the "two CURRENT Leads" red still catches a second session.

**How to revert:** revert this PR.

**Explainer**
What changed: the approved set-up file now lists the queue settings the founder already merged, and the current-Lead check accepts a session's two ids (desktop and claude.ai) when its title names the same Lead number.
Why: both checks went red every half hour on things that were right.
What could break: if CURRENT-LEAD.md and the app view show different id kinds, a wrong session titled with the right Lead number would pass. Two sessions marked CURRENT still go red.

**Questions** (each with your recommendation):
1. `queue-depth.py`'s rule says max_parallel_checks "is 12" while the failed-batch rate is low. Its own ACT line may still suggest 12, against the deliberate 2 (180-job cap). That is out of this brief. Recommendation: a separate small row to make queue-depth.py respect the cap note.
2. When the saved session list (TSV) and the view show one Lead session under two id kinds, the two rows are still counted as two "▶ CURRENT Lead" sessions (unchanged behaviour). Recommendation: leave as is until it is seen. lead-watch's TSV comes from list_sessions (cloud ids), and the view's Lead row is one of those.

**Done when:** check-lead-blockers.sh passes with the new cases; conformance-check prints no mergify fail on origin/main's `.mergify.yml`; a fresh reviewer's verdict is in a comment; the founder merges (pipeline files).

Duplicate check: `git log origin/main --oneline -20 -- product/design/engineering-approved-setup.json product/tools/lead-blockers.py` shows one commit, #6635 (unrelated). None of the open PRs touches either file (gh api pulls + files, 17 Dec).
