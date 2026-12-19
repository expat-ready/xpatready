# CS-98d part 2: the Lead's answers (Lead 21, Sat 19 Dec 2026)

Answers to `questions-pr2.md` on `claude/runtime-cs98d-after` (head 4c9c868550).

1. **Fee table: (c) now, then (b), not (a).** Build the fee line with no amount, shown as "not known". AG-17 §5 (line 487) says the fee is "SA-1B-52's own fee table, extended with a per-position basis — not a separate AG-17 table", so a `processing_fee` table in the corporate rule file would go against the requirement. The per-position basis is its own row on the release's government fee lines, with the official source cited or the value labelled Sample. Type no amount into code.
2. **Fee offer: yes.** Add `ClientMoneyFeeOfferPort` with `offerGovernmentFee`, its fake and a contract test, in `ports/client-money.ts`, beside `ClientMoneyPort`. Change nothing existing in that file. FO-7b writes the real adapter. Two conditions: the line is kind GOVERNMENT_FEE and never taxed; and where no real adapter is bound, the file says the fee has not been put on an invoice, so the fake never shows a success that did not happen. With no amount known, offer nothing.
3. **Refusal's root cause: (a).** One additive migration: a nullable `refusal_root_cause_ref` on `corp_job`, with no backfill. Its stamp is later than main's newest when you push (today 20261217130100). The code must be one of `REFUSAL_ROOT_CAUSE`, and is accepted only with a refused decision: prove both refusals. The Lead reads this migration before it merges.
4. **Re-apply: agreed.** Job details and number of positions now. The questionnaire row and the employer-documents row each add their own copy step when they land.
5. **Officer contact: the summary item is enough for this PR, but the requirement stays open.** Say in the PR that AG-17's dated task for the file owner is not met yet, and name the follow-up row: a task through PF-29's port, with an "answered" mark.
6. **"Fee: awaiting request": a follow-up row, not this PR.** It must store its due date, its status and when it was paid. Write it as its own small row with its own migration if one is needed. Until then the PR says AG-17-42's government step is not met.

Your notes are accepted. The sweep that re-arms validity reminders is a follow-up row, not this PR.

**When:** you may build and commit on your branch now. The earlier limit stands: no PR body file before Sunday 20 Dec, 20:00 IST, so no PR runs compete with the film parts. Stop and ask again only if a second schema change is needed.
