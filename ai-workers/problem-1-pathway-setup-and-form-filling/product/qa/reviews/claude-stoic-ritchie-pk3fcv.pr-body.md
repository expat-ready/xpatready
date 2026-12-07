Title: screens: FO-11u concept — WhatsApp connect panel, opt-in wording (versioned), channel choice on a person

## Explainer
What changed: a screen concept and its boards, `product/screens/fo-11u-whatsapp/concept.md` and `design/fo11u-boards.html`, plus the fresh challenge, `challenge.md`. It designs FO-11's screens part (L-11u): the firm's WhatsApp page (connect the firm's own WhatsApp Business account, Meta's templates and their status, the opt-in wording clients agree to, versioned), and "How we contact <name>" on the prospect and lead pages (Email or WhatsApp per person, record an opt-in with its wording version, stop WhatsApp).
Why: P-574 (4) (WhatsApp beside email; each firm its own account; opt-in and opt-out recorded). Lead 47's ask via Founder desk 3: concept first, the tech lead approves (P-223 (4)), then the build against L-11a PR 2's contract.
What could break: nothing; records only. No code, no migration.

## What and why
L-11u (FO-11's screens part). Concept only. The build is a later PR on this row once the tech lead approves and L-11a PR 2's contract is agreed.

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

## Questions
1. Meta's sign-up by a full-page redirect (as Stripe's hosted page), not Meta's JavaScript SDK (recommend redirect; whether Embedded Signup v4 allows it without the SDK is not known: the Mac check confirms).
2. The routes no row names (publish the opt-in wording, the person's contact read, staff opt-in, staff opt-out) go in L-11a PR 2 (recommend yes; a screens PR adds no API). Please relay §6's proposed contract to L-11a.
3. The WhatsApp tick on the public web form and booking page: a later row (recommend), outside this row's touch list.
4. For the founder (from the challenge): (a) after a STOP reply, may staff restart WhatsApp? Recommend not from this screen for now (nothing can lift a STOP's suppression today). (b) French opt-in wording now or later? Recommend later.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only FO-11; no screens row for WhatsApp), open PRs and remote branches (L-11a PR 1 merged #5687; L-11i `claude/runtime-wa-inbound` is API only; no WhatsApp screen), main's `web/src` (no `whatsapp` folder; `CHANNEL.WHATSAPP` words only), `screens/` (none) and qa/BUGS.md (none); none.
Docs read: none (no new library API).
Branch: `claude/stoic-ritchie-pk3fcv` (this cloud session's assigned branch, in place of `claude/screens-<word>`).
Cost: US$0 (no model call; live AI off).
On the demo: nothing to see (records only).
Card unchanged: records only, no module touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox1we7rKCZMpNoJv32
