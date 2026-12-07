# qa capability R1.107 — reopened as Partial: the five provincial streams are not on the demo

Run: qa capability R1.107, 7 Dec ~16:xx IST (cloud qa, Opus 5.5 medium; lane Q-107, started by Founder desk 3 for Lead 51). Main 9441afefe. Live AI off, US$0, no priced button. No walk on :4400 from this cloud copy (the demo runs on the founder's Mac); the verdict rests on the founder's sample below.

## Verdict
**Partial (was Works).** The logic stays proven: qa's walk by screens 32/32 at 1440, 1024 and 400 px and j_107 23/23 on GitHub (walks 47685170207), on isolated copies (`2026-12-07-capability-R1.107-narrowed.md`). But a person cannot see the capability on the demo:

* **The founder's human sample, 7 Dec 11:49 IST** (Founder desk 3, journey-test on :4400): not aligned. On a lead's Assessment panel, Assess offers only "Visitor visa · release 2". None of the five provincial streams (Ontario OINP Workforce Priority, BC Skills Immigration Skilled Worker, Saskatchewan Occupation In-Demand, Alberta AAIP Opportunity Stream, Manitoba MPNP Skilled Worker Overseas) is offered.
* **Why (code read on 9441afefe):** the streams are loaded only by `prototype/studio/tests/runtime/setup_provincial_streams.ts`, a test-setup script run on isolated copies (j_107, check_as2d1_pnp_cited, the qa walk). It refuses :4400 by design (`PORT === 4400` → "refused: never the demo on :4400"). The demo's data is the checkpoint (`api/src/features/checkpoint/`, Demo › Reset to six), which releases the six and the Visitor visa, no provincial stream. `start.sh` (run by `.github/workflows/demo-update.yml` after each merge) loads no stream either.

P-782 (1): a capability a person cannot reach on the demo is not Works. Clause 1 ("Each stream says eligible or not with its cited rule") moves to `not` until the demo offers the streams; clause 2 (the client copy stored under Documents) stays confirmed (it is reached through clause 1's streams on the copies where they exist; it is re-walked with clause 1).

## Bug
**QA-908** · Gap · Major · R1.107 clause 1 · P-782 (1): the five provincial streams are not in the demo data. Owning lane: runtime (a demo-data step).

## The fix asked (separate PR, runtime lane)
A demo-data step that loads the five streams into the demo (the same data `setup_provincial_streams.ts` loads, through the same product endpoints and the same people: author, content reviewer, a different approver), so Assess on :4400 offers them; idempotent (a stream already released is skipped, as `loadStream` already does). Then qa re-walks on the demo (read-only) and on main's walks, and sets Works back with the run links.

## Done when (Lane Q-107)
The demo's Assess lists the five streams in a browser check; the walk passes twice; the reviewer approves.

## What I could not test
:4400 itself (on the founder's Mac; cloud lanes cannot reach it).

## Questions for the Lead
1. Where should the demo-data step live: a checkpoint step (then every CI copy on the checkpoint carries the streams too, and suites that count combinations may move), or a step after `start.sh`'s restart on the demo only (idempotent, data kept)? My suggestion: the start.sh step, narrowest. *Needed for the proof · Capability.*

## Step 2 — the demo-data step (runtime PR, branch `claude/nifty-newton-gwtc0g-demo-streams`, head 4d48ad218)
`studio/tools/demo-provincial-streams.ts`, run by `start.sh` on the demo database only (port 4400, no DATABASE_URL). The browser check is `studio/tests/qa/check_qa908_demo_streams.ts`: read-only on the demo, and `--setup` on a fresh copy. Runs on fresh isolated copies (outputs in `2026-12-07-capability-R1.107-demo/`):
* `check_run1.txt` and `check_run2.txt`: 10/10 each. Assess offers all five as "release 1 Assessment only".
* `check_mutation.txt`: the step loads nothing → 4/10. The check fails as it does on the demo today.
* `startsh_run1.txt`: start.sh on this cloud's empty :4400 → exit 0, the five refusals printed (failure path). The success path on :4400 was not run (resetting :4400 is refused, even in the cloud).

## Re-score, 7 Dec ~20:3x IST (Q-107b, requeue of #5763 for Lead 54)
Main 1001bdda5 merged into this branch (P-270); every other row kept as main has it. #5766 (QA-908, the demo loads the five provincial streams) is open, not merged; no change on main since 9441afefe to start.sh, tests/runtime/setup_provincial_streams.ts or samples/provincial-streams. Verdict: **Partial (unchanged)**, clause 1 not, clause 2 confirmed; waiting part #5766. No walk (nothing changed to walk). Live AI off, US$0.

## Works, 7 Dec ~22:2x IST (Q-107b, for Founder desk 5 / Lead 55; main dc658188a)
#5766 (QA-908) merged as 0d929caf1; main dc658188a merged into this branch (only R1.107 kept from the branch).
* Fresh isolated copy of dc658188a (:4471, live AI off, US$0), set up as the demo is: `check_qa908_demo_streams.ts --setup` 10/10 (Reset to the six; start.sh's streams step "all loaded"; Assess offers Alberta, BC, Manitoba, Ontario, Saskatchewan, each "Assessment only"), then read-only 8/8 twice (`check_dc658188a_run*.txt`). One earlier try stopped at sign-in (copy started without PLATFORM_IDENTITY=local); not a product defect.
* GitHub's runners (P-339): walks 47868038193 job 146799805208, j_107 23/23 on 0d929caf1; dc658188a changes only qa records after it.
* Clauses 2/2 confirmed. Verdict: **Works**. QA-908 closed. Not walked on the shared demo :4400 (a cloud lane cannot reach it): the founder's next sample there is the human check.
