Title: screens: NIGHTLY-RED-1218 (J-52) — the Messages card names WhatsApp only when a WhatsApp message is listed (P-987: WhatsApp is Release 2)

Fixes red 7 of 7 in nightly run https://github.com/expat-ready/xpatready/actions/runs/50185395768 (main 284bf414e, walks batch 2, job 154768946050). US$0, live AI off. Touches `web/src/modules/platform/messages/messages-panel.tsx` and its pure check `tests/check_bulk_minor_messages_f_panel.ts`. No API, schema or contract change.

## Explainer
What failed: "J-52 W5: no screen of the walk (Connections, the lead's page, the reply form, the thread) offers or names SMS or WhatsApp (WhatsApp: Release 2, P-987)". The lead's page said "Messages this app sent to this person, by email or WhatsApp, from any of their leads."

Root cause (a product bug):
* Lane F's review round 1, I1 (commit 2ae831c4d1, PR https://github.com/expat-ready/xpatready/pull/7450, merged 17 Dec 02:03 UTC) changed the Messages card's fixed words to "by email or WhatsApp" for every firm and every person. It did so so that a WhatsApp message is never listed under words that say email only.
* But P-987 (the founder, 9 Dec) puts WhatsApp in Release 2: "no screen offers or names" it, and WhatsApp code stays switched off. J-52 W5 holds exactly that rule, so it went red on the first nightly after the merge.
* It was green on the 17 Dec nightly (509a198a8, before #7450).

The fix keeps both rules:
* The card says "by email" when no WhatsApp message is listed.
* It says "by email or WhatsApp" only when a WhatsApp message is on the card. That cannot happen while WhatsApp is off (Release 2), and when it does happen, review I1's point still holds.

The empty line, "No messages sent from this app yet.", names no channel and is unchanged.

## Plan
1. Duplicate check. 2. The words follow the listed channels. 3. The pure check: a new P-987 fail case (no WhatsApp or SMS named with no WhatsApp message), and the I1 case kept. 4. Mutation. 5. j_52 twice on fresh copies. 6. Review.

## Done when; stop after 3 tries
J-52 W5 passes, and `walk.mjs j_52` runs 15/15 twice on fresh copies. `check_bulk_minor_messages_f_panel.ts` passes twice and fails on main's words. After 3 failed tries: stop and post "Question for the tech lead".

## Checks and results
* `run-suites.sh --only "check_bulk_minor_messages_f_panel.ts"`, run 1: **6/6, exit 0**. Run 2: **6/6, exit 0**. The I1 case is still there and passes: a WhatsApp message is listed under "by email or WhatsApp".
* On this branch's web build (`web-fresh.sh build`, exit 0), `node studio/tests/journeys/walk.mjs j_52`, run 1: **15 PASS, 0 FAIL, exit 0**. W5: `{"connections":"","lead":"","replyForm":"","thread":""}`.
* Run 2: **15 PASS, 0 FAIL, exit 0**.

Mutation: main's messages-panel.tsx with this PR's check → check_bulk_minor_messages_f_panel FAILs ("QA-1061 pass: … by email, …", exit 1); restored 6/6
Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, open PRs, main's code, qa/BUGS.md for "by email or WhatsApp", MESSAGES_HOLD and J-52 W5; none
Docs read: none (no new library API)

On the demo: the lead page's Messages card says "…sent to this person, by email, from any of their leads." in place of "by email or WhatsApp".
Cost: US$0.

## Review
Not yet.

## Questions
None.

## Hand-over
Hand-over: fix and checks done on this branch; next step is the review, then the label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrAy1LJseuJRq7cYHW
