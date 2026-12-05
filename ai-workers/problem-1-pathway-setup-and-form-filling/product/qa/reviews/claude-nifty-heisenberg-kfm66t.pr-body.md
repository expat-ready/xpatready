# Draft PR body — claude/nifty-heisenberg-kfm66t (R1.36, PF-20f)

Title: runtime: R1.36 — PF-20f: the automation engine's part-1 follow-ups and review I1 (a switch-off withdraws every held message)

Kept here because opening the draft PR was refused (2 Dec); to be used as the PR body when the PR is opened.

---

Item: R1.36 (simple automation, message many with consent), part 2: row PF-20f, the automation engine's part-1 follow-ups (#3646's round-2 minors n1-n4 and n6).

**What and why.** PF-20 part 1 (#3646) left five named follow-ups in a PR comment only. This PR does them, plus round 1's review findings (I1, N1-N3; the desk's ruling, 2 Dec 12:52 IST: fix I1).

**What changes:** `api/src/platform/automation/engine.ts`, `registry.ts`, `tests/check_pf20_engine.ts`, the module card row `platform/MODULE.rows/PF-20f.md`. No schema change, no shared contract.
* **n1:** a switch-off ends the runs' steps first (the UPDATE), then withdraws a message the outbox still holds (daily limit); the ended-run count comes from the UPDATE's own result.
* **n2:** every path locks runs before steps, runs in id order, so a switch-off and an "unsubscribed" end never deadlock.
* **n3:** a step job that runs early throws and is queued again at its time (`stepDueJobKey`); the step stays QUEUED.
* **n4:** tests for the stricter-class rule and the "no steps" refusal.
* **n6:** the engine works under `xr_app` and PF-12's walls; a quiet person is not enrolled into a marketing recipe (AG-2-59) and is never sent; one audit line each for an enrolment, a skip and a run's end.
* **Review I1:** a switch-off also withdraws a held message of a run that already ended "last step done" (its step sent while the switch-off waited for the run's lock). It looks in every run of the recipe, firm-scoped, over `HELD_WINDOW_DAYS` = 14 (**Sample**: no official source; a held message waits for the next day's sweep, 14 days covers a long outage).
* **Review N1-N3:** a switch-off cancels both job keys; `endRunsFor`'s reason must be one line of 1-200 characters (refused, named, before any SQL); only an explicit `false` from a quiet check is "not quiet" (anything else is unknown).

**Done when** (the row's own lines, each with a pass and a fail, all in `tests/check_pf20_engine.ts`, scratch database, fake jobs and clock):
* n1: a switch-off while a step's message waits on the daily limit withdraws that message, and the ended-run count is right.
* n2: a switch-off and an "unsubscribed" end at once both finish, no deadlock over 50 repeats.
* n3: a step job run before its time leaves the step QUEUED and retries at its time; at its time it sends.
* n4: a step stricter than its recipe's class is refused, a recipe with no steps is refused; the allowed cases pass.
* n6: the engine works under `xr_app`, a direct call outside the firm's walls is refused; a quiet person is not enrolled in a marketing recipe but is in a service one; each enrolment, skip and run end writes one audit line.
* I1: a held last step is withdrawn by the off, during the send and after the run ended; another recipe's off leaves it.

Mutation: the I1 guard reverted (`if (!runs.length) return` in `#endRuns`) -> check_pf20_engine fails "PF-20f I1 fail: switching off while the last step is being sent, or after its run ended, withdraws its held message" (61 passed, 1 failed, exit 1)

Stop after 3 tries on the same test, then ask the tech lead.

**Checks** (each exit 0):
* `run-suites.sh --only check_pf20_engine.ts` on b1731166a: PASS 62 passed, 0 failed, exit 0 (the reviewer's own run: 62/0).
* `run-suites.sh --changed origin/main..HEAD` chose 76 suites (the change is in `api/src`, which many suites read); it did not finish within this cloud copy's 30-minute limit, so only the touched file's suite ran here (`/next` §4); the PR's GitHub check runs the rest.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 415 at base, 415 now. `module-cards.py pr`: PASS.

Docs read: none (no new library API).

Card: this row's items are in `platform/MODULE.rows/PF-20f.md` (P-712); no frozen line edited.

**Review:** round 1 on 0073ec6a3 (I1 Important, N1-N3 Nits); round 2, diff-only, on the head: `Reviewer: Approve b1731166aacfcc67c30657f9aaea9d64a8b49966` (0 Important; I1 and N1-N3 fixed). Its one Nit, the 14-day window now also bounds a still-running run's held messages (an outbox stalled over 14 days), is left as is: Sample, unlikely, and a change would need a new round; it goes to FO-12s/PF-20s if the expert's window replaces the Sample.

**Explainer**
What changed: switching an automation recipe off now reliably cancels its queued steps and withdraws every message it still holds, even one whose run had just finished; early step jobs retry at their time; quiet people are never enrolled into marketing; each enrolment, skip and run end is audited.
Why: part 1's review left these as named follow-ups (#3646), and round 1 here found a held message the switch-off missed (I1).
What could break: a switch-off now also withdraws a held message of a recipe's ended runs from the last 14 days; a module calling `endRunsFor` with an empty or multi-line reason now gets a named error.

**On the demo:** nothing visible yet (engine only; the screens are FO-12s). **Before and after:** no screen changes. **Cost:** US$0; live AI and live sending off.

Duplicate check: the row's own (PF-20 part 1, #3646's round-2 comment; none in BACKLOG*.md or history/BACKLOG-done-*.md); searched open PRs for `automation/engine.ts`, `registry.ts`, `check_pf20_engine.ts`: none.

Questions: none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoUcodWuogKYRz8cD2
