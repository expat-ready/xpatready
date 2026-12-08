Title: runtime: R1.52-F1 — a reply from a connected mailbox sends through the local stand-in on a local copy (QA-925)

## Explainer
What changed: the reply from a record's email (`POST /api/platform/emails/:id/reply`) now goes out through the same mailbox connection that connecting and syncing use. When Gmail is set up, that is Gmail. On a local copy without Google, it is the local test mailbox. So a local copy can now prove "sends from the staff address" with no live call. Before this change, the reply stayed QUEUED and its log said `MailboxSendRefused NOT_SET_UP`.
Why: QA-925 (Major, qa capability R1.52, 8 Dec), R1.52 clause 1 "a connected mailbox sends from the staff address and files replies on the record". The founder said "Yes, start it" (row R1.52-F1, drafted by Lead 77).
What could break: nothing off local. Test and production make the same choice as before: Gmail when its client and sealing key are set, else no sending port, so a mailbox send is refused NOT_SET_UP (SF5). The stand-in exists only on `PLATFORM_ENVIRONMENT=local`, as for connect and sync (`makeMailboxBinding`).

## What and why
* `api/src/features/platform-messages.ts`: MESSAGE_PORT's factory takes `MAILBOX_BINDING` (features/platform-mailbox.ts), the server's one mailbox binding, instead of building its own `gmailFor(cfg)` with `cfg.secretBox()`. `mailboxSendDeps(b)` gives `withMailbox` the binding's port and its sealing box. Before this change the send had its own Gmail-only port, so on local it was null (QA-925's cause, `platform-messages.ts:49-50`). It also opened tokens with the key ring's box, while the local fake seals them with its own box when no ring is set. Sharing one binding fixes both.
* The row text suggests a new setting (for example `PLATFORM_MAIL=local`). I did not add one, on purpose: the stand-in sits behind the gate that connect and sync already use (`PLATFORM_ENVIRONMENT=local` and no Gmail client), on the same port (`MailboxPort`), and it is the same fake instance, so the sent copy comes back through the sync. A second setting could disagree with that gate. It could, for example, send through the fake while connect goes to Gmail.
* No screen is touched. The thread screen belongs to sister lanes F2 and F3.

## Plan
1. Bind the send to MAILBOX_BINDING (one file).
2. Add the new test `tests/check_r152_send_from_staff.ts` on an isolated copy, plus a no-server failing case.
3. Run the suites of the touched files and their readers, the mutations, and the walk.

## Done when; stop after 3 tries on any failing step
Done when: a qa walk on an isolated copy sends from the staff member's connected address and shows it in the record's thread; a new test check_r152_send_from_staff passes; ci, pr-rules and pr-suites are green; a fresh reviewer's 'Reviewer: Approve <full sha>' names the head.
* "sends from the staff member's connected address and shows it in the record's thread", test `check_r152_send_from_staff.ts` on an isolated copy (`isolated.sh r152send 4473 … PLATFORM_IDENTITY=local`), 6/6:
  * **SF1**: the Owner connects their own (PERSONAL) mailbox at their work address on the copy's stand-in consent page.
  * **SF2**: a lead's email is filed on the lead.
  * **SF3**: the reply's outbox row goes SENT. It used to stay QUEUED with NOT_SET_UP.
  * **SF4**: the sent copy is stored OUTBOUND from the staff member's own address, filed on the lead, with In-Reply-To set to the lead's email. `GET /api/platform/emails` shows it in that thread, after the email it answers.
  * **SF5 (fail case)**: off local without Google the send has no port and a mailbox send is refused NOT_SET_UP.
* "check_r152_send_from_staff passes": see Checks.
* ci, pr-rules, pr-suites, Reviewer line: on this PR.

Mutation: platform-messages.ts mailboxSendDeps gives no port when the binding is the local fake (the pre-fix behaviour) -> SF5 "the send uses the one mailbox binding" fails (exit 1)
Mutation: platform-messages.ts MESSAGE_PORT's inject without MAILBOX_BINDING -> SF5 "the send uses the one mailbox binding" fails (exit 1)

## Checks
* Run on ccc76bedb1 with `run-suites.sh --only`. `--changed` selects ALL because a feature file is shared, so I ran the suites of the touched files and of every test that imports `features/platform-messages.ts` or the mailbox send; the PR's check runs the rest. Results: `check_r152_send_from_staff` 6/6, `check_pf19mi_inbound` 144/0, `check_pf19mc_connect` 85/0, `check_pf19r_senders` 27/0, `check_pf19r_every_sender` 23/0, `check_pf19b2_ses` 46/0, `check_pff3_gate` 57/0, `check_pff1b_bind` 33/0, `check_pf113_maintenance` 40/0. Each exited 0.
* qa's own walk `tests/qa/check_qa_r152_walk.ts` on a fresh isolated copy (qa152f1 :4474, PLATFORM_IDENTITY=local, live AI off): **P6 PASS**, "the reply is stored as an outbound email filed on the lead". On main 853f114043 it was a FAIL (QA-925). The walk now scores 14/16, up from 13/16. The 2 left, P5a (Reply button, QA-926) and P13b (Move/Un-file on screen, QA-927), belong to sister lanes F2 and F3. The walk exits 1 for those two only.
* Mutation above: run, exit 1 (SF5 FAIL), then reverted.
* `eslint` on both changed code files: clean. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `module-cards.py pr`: the api-features card has its fragment `MODULE.rows/R152-F1.md`. The one remaining FAIL, `api/src/MODULE.cases.md: 41 lines, over 40`, is already on main (`module-cards.py tree` on origin/main fails on it too) and is outside this row.
* Not run here: the walk at 1440 px, because no screen changed. The UI Reply belongs to F2 (QA-926).

## Review findings, each answered once (round 1: a fresh screen-reviewer on 717dfff0fd405ab352ac110fa5cb0033bce2732e, whole diff. Verdict Approve: 0 Important, 1 Nit. Review in `qa/reviews/claude-clever-darwin-sfsp4f.review.md`)
* Nit 1 (SF5 tested the helper, not the provider): fixed in the next commit. SF5 now finds MESSAGE_PORT's provider in the feature's `default.providers` and requires `MAILBOX_BINDING` in its `inject` list, so on main it is a FAIL line rather than a TypeError. The second mutation above checks this. Re-run on a fresh isolated copy (r152b :4476): 6/6, exit 0.
* The reviewer's question for the Lead: record on row R1.52-F1 that the suggested `PLATFORM_MAIL=local` setting was not added, and why (see "What and why"). The reviewer agrees with leaving it out.

Duplicate check: searched BACKLOG*.md (R1.52-F1 is drafted by Lead 77, not yet committed; nothing else on the mailbox send binding), open PRs (sister lanes F2 Reply on thread and F3 Move/Un-file touch the thread screen, not the send binding), main's code at 61972a74c (`platform-messages.ts` binds `gmailFor` only) and qa/BUGS.md (QA-925 is this row); none.
Docs read: none (no new library API: a NestJS `inject` token, as the other feature files use).
Cost: US$0 (no model call; live AI off).
On the demo: on :4400 (local), Settings → Connections → Connect your email → Allow (test mailbox). Then a reply through the API (`POST /api/platform/emails/<id>/reply`) is sent, and the lead's Emails tab shows it in the thread. The Reply button comes with F2.
qa/built: none (R1.52 is not finished: QA-926 and QA-927 are with F2 and F3).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnpTtAvqCa4QECzEhm
