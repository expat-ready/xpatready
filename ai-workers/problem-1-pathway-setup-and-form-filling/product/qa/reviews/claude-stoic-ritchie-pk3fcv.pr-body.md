Title: screens: FO-11u concept r2.1 — review round 1's fixes (touch-line OK asked, every state drawn, three questions)

## Explainer
What changed: the FO-11u concept (WhatsApp screens, merged as r2 in #5702) gets review round 1's fixes, which could not be pushed while #5702 sat in the merge queue (hook B193). `concept.md` asks the tech lead to OK four one-line edits outside FO-11's touch list (question 2 (b)), folds to three questions, says where "Edit the phone" goes, and makes the STOP state follow the gate on the current number (a shared or changed number). The boards gain S7 (every state the concept names) and a separate Part 2 board; S4 no longer draws the part-2 Email/WhatsApp choice. The reviews are added (`review-concept-r1.md`, `review-concept-r2.md`, `review-concept-fresh.md`).
Why: #5702 merged at a head its fresh reviewer marked Changes (comment on #5702); this PR carries the fixes.
What could break: nothing; records only.

## What and why
L-11u (FO-11's screens part). Concept only; the build waits on the tech lead's approval and L-11a PR 2's contract.

## Plan
1. Read the row's task spec (`task-spec.py FO-11`), the gate note (#5687), what is on main (consent port and store, Card payments' connect section, account menu, prospect and lead pages) and the in-flight inbound branch (L-11i).
2. Write the concept (screen-concept skill, steps 1-8) and the boards.
3. A fresh challenger attacks it (`challenge.md`); fix Blockers and Majors or answer them.
4. The tech lead approves; then the build.

## Done when (this part); stop after 2 tries on any one failing check
Done when: `concept.md` covers the skill's steps 1-8 with sources, the boards draw every state named, `challenge.md` has a verdict from a context that did not draft the concept with every Blocker and Major answered, and `pr-body-check.py` and `check-docs.sh` pass.
* Records only: the test is the read of the concept against the skill's steps; no suite applies.

Mutation: none (records only; no code to mutate).

## Checks
* `pr-body-check.py`: see the last push.
* `run-suites.sh --changed`: records only, no suite selected.

## Review findings, each answered once
* Fresh challenge on concept r1 (5c3bd6d8d0) (`challenge.md`, Build after these changes): B1 (connect key is SA-06's `agent/integration-whatsapp:manage`, Owner and Admin, not Owner only) fixed; B2 (an opt-in after a STOP reply is never honoured: STOP suppresses the number) fixed: the person's state comes from the gate and no opt-in is offered after STOP; M1 route clash with L-11i fixed (`…/whatsapp/contact`); M2 stop reason dropped (nothing stores it), "how" kept in `sourceRef`; M3 number read-only from the Phone row; M4 wording per language, English only, lock-compare-publish for the 409; M5 split: part 1 (connection, templates read-only, wording, opt-in/opt-out) after L-11a PR 2, part 2 (the Email/WhatsApp choice) with PR 3; Minors m1-m7 answered (concept §8). Lead response and Agreement in `challenge.md` are the tech lead's.

* Review round 1 on 9100938897db7e043aa5e6f44c840a4bedc16e0e (fresh screen-reviewer, `review-concept-r1.md`, Changes; #5702 merged at that head while queued, comment there): I1 (four one-line edits outside the touch list, no OK asked) fixed: question 2 (b), concept §2; I2 (boards missing states; part-2 choice on the part-1 board) fixed: board S7, S4 without the choice, a Part 2 board; N1 count; N2 three questions; N3 "Edit the phone" target; the shared and changed number cases in BR-6 and BR-8.
* Review round 2 on 1dde6f508157cd04e5de76de9b386fef68b9254c (`review-concept-r2.md`, Approve, 0 Important): Nit 1 (this body's questions and findings not updated) fixed here; Nit 2 (stale question numbers in concept §6b and §8) fixed; Nit 3 (board S4's old STOP wording) fixed.
* Fresh whole-head review on 5ff26ef6841fab753a7c2980190ccc4661f11036 (`review-concept-fresh.md`, Changes): I1 (board S6 at 375 px still drew the part-2 Email/WhatsApp choice; round 1's I2 fix had covered S4 only) fixed: S6 has the state line only, and no other board but Part 2 draws the choice; N1 (no reason for a STOP from an earlier number) fixed in BR-6 and S7; N2 (Explainer named one review file) fixed.

## Questions
1. Meta's sign-up by a full-page redirect (as Stripe's hosted page), not Meta's JavaScript SDK (recommend redirect; whether Embedded Signup v4 allows it without the SDK is not known: the Mac check confirms).
2. (a) The routes no row names (publish the opt-in wording, the person's contact read, staff opt-in, staff opt-out) go in L-11a PR 2; (b) OK four one-line edits outside FO-11's touch list (route, menu, prospect page, lead page). Recommend yes to both; please relay concept §6 to L-11a and check the baton on the two sales pages. The WhatsApp tick on public forms: a later row.
3. For the founder: after a STOP reply, may staff restart WhatsApp? Recommend not from this screen for now (nothing can lift a STOP's suppression today).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only FO-11; no screens row for WhatsApp), open PRs and remote branches (L-11a PR 1 merged #5687; L-11i `claude/runtime-wa-inbound` is API only; no WhatsApp screen), main's `web/src` (no `whatsapp` folder; `CHANNEL.WHATSAPP` words only), `screens/` (none) and qa/BUGS.md (none); none.
Docs read: none (no new library API).
Branch: `claude/stoic-ritchie-pk3fcv` (this cloud session's assigned branch, in place of `claude/screens-<word>`).
Cost: US$0 (no model call; live AI off).
On the demo: nothing to see (records only).
Card unchanged: records only, no module touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox1we7rKCZMpNoJv32
