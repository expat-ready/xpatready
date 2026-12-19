<!-- DRAFT of the PR body for branch claude/qa-gj13-screens (R1.80). Kept here so it is not only in /tmp; at the Lead's release message it is copied to product/qa/pr-body/qa-gj13-screens.md with a "qa:" commit, after main is merged and the check passes twice. -->
**What and why.** Item R1.80, row GJ-RESCORE-SCREENS: GJ13 (staff off-boarding), proven through the screens (P-1100). The 19 Dec strict check (`qa/reports/2026-12-19-qa-gj-rescore-a-1219.md` § GJ13; Lead 21's answer 3 on https://github.com/expat-ready/xpatready/pull/7864) found GJ13 not proven: its people and open work were made by raw SQL and a direct API call. This PR changes only `prototype/studio/tests/qa/check_qa_gj13_offboarding_screens.ts`, a test file. It changes no app code.

**Plan.** The set-up now runs by screens:
* U0: a released Visitor visa, from Content › Demo › Load the configured checkpoint. This is ExpatReady's side; a firm cannot release a program.
* U1: the Owner signs in on the card.
* U2: the Owner frees three seats by deactivating three demo people who are not in the walk. The plan has 4 of 4 seats used, and a local copy cannot change plan without Stripe.
* U3: Team › Invite people: the leaver, the colleague and a Billing person. Each accepts from the local inbox in their own browser, as j_5 W1 does.
* U4: Add lead, then Assign it to the leaver.
* U5: Add task twice, on the lead's Tasks panel.
* U6: Open a case on the Visitor visa, then Case team › Assign a case officer: the leaver, then the colleague.

S1-S4 and S6 (o1-o5) are unchanged. A new step, o9, covers S7 between firms: sample-solo's Owner opens the Sample firm's case address and gets the not-found page. Nothing of the case shows, and every case read answers 404.

In the file: no SQL write, no triggers-off SQL, no API write, no token injection. `sql()` refuses anything but SELECT. Elements are found by data-* hooks, roles and labels; on the case page, tabs are found by name. The API refusal probes are now outside this journey: j_5 DW1 and j_3 W3.

**Checks and results:**
* `<run line from the file header>`: PASS 17/17, twice, on fresh copies of main <sha after the merge> (exit 0).
* Deliberate breaks, each on a fresh copy, `BREAK=u3|u5|u6|o1|o3|o5|o9`: each fails exactly its own step, 16/17 (exit 1).
* Fresh reviewer agent on the full head: APPROVE.

**Before and after:** nothing visible (test file only).

**On the demo:** nothing.

**Cost:** US$0. Live AI off, isolated copies only, never :4400, nothing on staging.

**Risk:** low. Test file only. A fresh copy loads the configured checkpoint in about 2 minutes, so one run takes about 4 minutes.

**How to revert:** revert this PR.

**Preconditions, accepted by the tech lead (Lead 21, 19 Dec):**
1. To free seats, U2 deactivates three demo people on Team, through the screens, on the isolated copy only. The Sample plan has 4 of 4 seats used, and a local copy cannot change plan without Stripe.
2. The released program comes from Content › Demo › Load the configured checkpoint, by clicks, as a precondition. A firm cannot release a program.

**Not claimed:** S5 (signing in again is refused) needs staging and is not claimed by this check.

Duplicate check: read origin/main a6928d0f at 08:13 IST and again before the first commit (search of open PRs and remote branches for GJ13: none).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiU7gURMv3n4Lrg3EBB
