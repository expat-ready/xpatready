Title: screens: FO-11u concept — questions for the tech lead, last review's two fixes

## Explainer
What changed: the FO-11u concept (WhatsApp screens, L-11u) is already on main, merged in #5702 (r2) and #5708 (r2.1), at `product/screens/fo-11u-whatsapp/concept.md` (with `challenge.md`, `design/fo11u-boards.html` and the review files), not at `screens/fo-11u/concept.md`. This PR is the place for the tech lead's answers (Lead 49's ask via Founder desk 3): it carries the three questions below, the second fresh review (`review-concept-fresh2.md`, Approve on 84200a9 with 0 Important), and that review's two fixes: board S4's list of reasons gains its seventh ("STOP from an earlier number"), and the BR-8 test splits into a STOP on the current number (no Record) and a phone changed since the STOP (Record offered).
Why: the Lead could not find a PR or branch: both merged and the branch was deleted. No file was moved to `screens/fo-11u/`: a second copy would drift from the merged one; the folder can be renamed if you prefer.
What could break: nothing; records only.

## What and why
L-11u (FO-11's screens part). Concept only; the build waits on the tech lead's approval of the concept, the answers below and L-11a PR 2's contract.

## Plan
1. Push the last review and its two Nit fixes from a fresh main.
2. The tech lead approves the concept (P-223 (4)) and answers the questions on this PR.
3. Then the build, against L-11a PR 2's contract, stubbed until it merges.

## Done when (this part); stop after 2 tries on any one failing check
Done when: the review file is on main, the two Nits are fixed in `concept.md` and the boards, and `pr-body-check.py` and `check-docs.sh` pass.
* Records only: no suite applies.

Mutation: none (records only; no code to mutate).

## Checks
* `pr-body-check.py`: see the last push.
* `run-suites.sh --changed`: records only, no suite selected.

## Review findings, each answered once
* Second fresh whole-head review on 84200a9a5b6ad506eba832aa86d8b5ac5192d318 (`review-concept-fresh2.md`, Approve, 0 Important): N1 board S4's order note listed six reasons, BR-6 has seven: fixed; N2 the BR-8 test did not cover a phone changed since the STOP: split.
* Earlier rounds (challenge, round 1, round 2, first fresh review) are recorded in #5702 and #5708 and in concept §8.

## Questions
1. Meta's sign-up by a full-page redirect (as Stripe's hosted page), not Meta's JavaScript SDK? Recommend redirect (no third-party script in our pages); whether Embedded Signup v4 allows it without the SDK is not known (Meta's pages refused in the cloud): the Mac check confirms; if not, the SDK goes through STANDARDS §1 separately.
2. (a) The routes no row names (publish the opt-in wording; the person's WhatsApp contact read; staff opt-in; staff opt-out) go in L-11a PR 2; (b) OK four one-line edits outside FO-11's touch list (route, menu, prospect page, lead page). Recommend yes to both; please relay concept §6 to L-11a and check the baton on the two sales pages. The WhatsApp tick on public forms: a later row.
3. For the founder: after a person replies STOP, may staff restart WhatsApp from this screen? Recommend not for now (STOP suppresses the number and nothing can lift it today); a later row decides whether an inbound "START" lifts it.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only FO-11), open PRs and remote branches (L-11a PR 1 merged #5687; L-11i `claude/runtime-wa-inbound` is API only), main's `web/src` (no `whatsapp` folder) and `screens/` (only this concept, #5702 and #5708); none.
Docs read: none (no new library API).
Branch: `claude/stoic-ritchie-pk3fcv` (this cloud session's assigned branch, in place of `claude/screens-<word>`).
Cost: US$0 (no model call; live AI off).
On the demo: nothing to see (records only).
Card unchanged: records only, no module touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox1we7rKCZMpNoJv32
