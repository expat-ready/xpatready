Title: runtime: CS-98d part 2 (R1.98) — officer contact, the no-channel-posted MAJOR, the validity clock and its reminders, Re-apply as a linked new file, the refusal's root cause, the government fee line (amount not known)

**What and why.** Item R1.98, row CS-98d, PR 2 of 2 (brief `night/briefs/2026-12-19-2.md`, Lead 21, 19 Dec; decision P-1121: built now, held out of the merge queue until Sun 20 Dec 20:00 IST). It is stacked on PR 1 (`claude/runtime-cs98d-decision`); its diff is `64319841..` this head. API only, no screen, no `web/` file.
The brief said "No migration is expected: if one is needed, stop and ask". Three parts needed a migration, a fee source or a shared port, so I stopped and asked (`product/screens/CS-98d/questions-pr2.md`). The tech lead answered on 19 Dec (`product/screens/CS-98d/answers-pr2.md` on `lead/2026-12-18-l21b`), and this PR builds those answers:
- **Shared contract/migration (the Lead reads it before merge):** one additive migration, `20261219120000_shared__cs98d_refusal_root_cause`: a nullable `corp_job.refusal_root_cause_ref`, no backfill, stamped after main's newest (20261217130100).
- **Shared contract (port):** a new `ClientMoneyFeeOfferPort` in `ports/client-money.ts`, with its fake and a contract test. Nothing existing in that file changes; FO-7b writes the real adapter.
- The fee line has no amount: "not known" (answer 1, option c).

**As built.**
- **Officer contact** `POST /api/runtime/cases/:id/corporate/officer-contacts` (key `agent/case:submit`; US-22 groups it with the submission), AG-17-37:
  - The body: date, who, channel, summary, and an optional response deadline.
  - Refused before submission, after the decision and on a closed file (409); a date after today or before the submission (422); a deadline before the contact (422).
  - The file summary's "Answer the officer" item shows, due on the deadline, in What's next. It reads done once the decision is recorded.
  - The audit line does not carry the contact's words.
- **No channel posted after submission** (AG-17-38): where the stream's advertising rule says a channel stays posted until the decision, a submitted, undecided, open file with no such channel posted today raises ONE MAJOR `NO_CHANNEL_ACTIVE`.
  - It is listed under Submitted ("Advertising kept up until the decision"), not under Set-up.
  - It is acknowledged in one click like every MAJOR.
  - Its fingerprint carries each requirement's latest end date, so an acknowledgement holds while the lapse lasts and a later lapse is a new warning.
- **Validity clock** (AG-17-40, SA1B-D132): it starts on the approval's decision date (from the letter).
  - Its length and unit come from the release's validity row for the file's stream, current on that date (months are calendar months, with the day clamped to the month's end).
  - "Not known" when there is no row, the row's length is null, or two rows disagree.
  - Read at `GET …/corporate/after`.
- **Validity reminders:** after an approval commits, one keyed `JobPort` job per lead time of a CITED row (a Sample row arms none).
  - The job tells the file's officer and lead representative through `NotificationPort`.
  - It tells nobody when the file is closed, the decision or end date moved, or the firm is not the file's.
  - Kind `case-milestone-deadline`: the existing government-step kind. A new kind needs a `web/` label, which the brief forbids (Notes).
- **Re-apply** `POST …/corporate/reapply` (key `agent/case:create`; US-23 is the Case Officer's), AG-17-41:
  - Allowed after a refusal or a withdrawal. Refused on any other file, and on a file reopened after it while it stays open.
  - It opens a NEW LMIA file through CS-98b's opening, which brings its checks, the conflict gate, `case.opened` and the current release. "Copy from a previous LMIA" copies the job details and the number of positions (all Requested). Recruitment is never copied.
  - It links the new file to the earlier one, `corp_case_link` `REAPPLICATION_OF`, written once.
  - Only one live re-application per earlier file: while one is open, any Re-apply answers it (other job details: 409 `REAPPLICATION_OPEN`). A caller's idempotency key is scoped to the earlier file. A crash between the opening and the link replays the same opening on retry. A later Re-apply, once the first is closed, opens another file.
- **Refusal's root cause** `PUT …/corporate/refusal-root-cause` (key `agent/case:record-decision`), AG-17-41:
  - The body is `{code}`: a code from the pinned release's `REFUSAL_ROOT_CAUSE` list, or null to clear it.
  - Accepted only when the file's latest decision is a refusal (409 `NOT_REFUSED`). A code not on the list is 422 `UNKNOWN_ROOT_CAUSE`. A closed file is 409 `CASE_CLOSED`. Nothing is stored on a refusal.
  - Stored on `corp_job.refusal_root_cause_ref`, read in `GET …/corporate/after` with its label and the list's choices. One audit line, `lmia_file.refusal_root_cause.recorded`.
- **Government fee line** in `GET …/corporate/after` (AG-17-42):
  - Basis per position, the requested positions, and no amount: "Processing fee: not known. The release carries no per-position government fee line for this stream yet." No amount is typed into code.
  - No real adapter is bound, so the file says "Not on an invoice: client money cannot take this government fee line yet". With no amount known, nothing is offered (answer 2).
  - `ClientMoneyFeeOfferPort.offerGovernmentFee(firmId, offer)`: a GOVERNMENT_FEE line, never taxed, amount = quantity × unit. A replay with the same key returns the same line; the same key with other content is `KEY_REUSED`; another firm's company is `NOT_FOUND`; a bad offer is `INVALID`. Never throws. `fakeFeeOffers` passes `ports/contracts/client-money-fee-offer-port.contract.ts`, run by the check.
- **Firm walls:** the firm comes from the session; another firm's file is 404 on every route. `case-delivery/corporate/after` is on the CS-W3 census (SETS_FIRM: its job runs in its own firm).

**Checks and results** (this cloud copy, 19 Dec):
- `tsx studio/tests/check_cs98d_lmia_decision.ts 4431 xr_studio_rt_cs98d` at 3227a86455: exit 0, 92/92 (part 1's 41 plus part 2's 51; the contract 4 of 4).
- `run-suites.sh --only` at 447f3a6f (each on its own copy), all PASS: `check_cs98d_lmia_decision` 88/88, `check_csc1_close` 55, `check_csw3_firm_scope` 166/166, `check_fo7b_invoices` 108, `check_fo7b_refunds` 29, `check_fo7g3_bill_to` 30, `check_pf8b_f4_migrations` 9/9; at 1fdb3eed32: `check_cs98b_lmia_setup` 49/49, `check_cs98c_recruitment` 55/55, `check_cs98c_reminders` 19/19.
- Earlier, before the Lead's answers:
- `run-suites.sh --only` (each on its own copy), all PASS at 87e4414c:
  - `check_cs98b_lmia_setup` 49/49
  - `check_cs98c_recruitment` 55/55
  - `check_cs98c_reminders` 19/19
  - `check_cs98d_lmia_decision` 63/63
  - `check_csc1_close` 55
  - `check_csc1s_view` 26
  - `check_csw3_firm_scope` 166/166
  - `check_features_registry` 27
  - `check_ag17_offer_generate` 35
- Again at 14bb170f, after the census entry: `check_csw3_firm_scope` 166/166 (88 files, 15 SETS_FIRM), `check_cs98b_lmia_setup` 49/49, `check_cs98c_reminders` 19/19, `check_csc1_close` 55.
- `tsc` 0 errors; eslint 0 on the touched files; `graph.mjs --check` exit 0; `count-any` 413, as at the base.

Done when:
- Every acceptance line of the row has a pass and a fail in `tests/check_cs98d_lmia_decision.ts`, split between the two PRs. This PR: officer contact; the no-channel MAJOR; the validity clock and its reminder firing once at its lead time on a fixed clock; Re-apply creates a new file linked to the earlier one; the root cause, both refusals proved; the fee line shows "not known" and the fake fee-offer port passes its contract. The fee line using the release's value waits for the follow-up row below (the Lead's option b).
- The CS-98b, CS-98c and case close suites still pass.
- The breaker has no open Must, including on the root cause, the fee line and the fee-offer port.
- A fresh reviewer's Approve is on the full head.
- CI is green after the hold, and the Lead reads the diff.

Stop after 3 tries on any step.

**Not met yet** (the Lead's answers 5 and 6; each is a follow-up row):
- AG-17's dated task for the file owner after an officer contact: the summary item only. Follow-up: a task through PF-29's port, with an "answered" mark.
- AG-17-42's government step "Fee: awaiting request" (US-24): its due date, status and paid date. Follow-up: its own small row, with its own migration if one is needed.
- The fee's amount: the release's government fee lines need a per-position row, cited or labelled Sample (SA-1B-52's fee table). Found: `samples/fee-table.json` already has a cited `lmia_processing` line (per_position) that no combination lists and that is not frozen with releases; it is not read here.
- The sweep that re-arms validity reminders after a failed arm: a follow-up row.

Mutation: five mutations turned the check red, and the code was restored after each.
- Removing the closed-file guard in `ValidityReminders.planOf` and the end-date test in `posted()`: 60/63 (an earlier test had missed the first; it now reads the handler's count).
- Removing the reopened-file refusal and the end date in the fingerprint: 70/72.
- Removing "answer the open re-application": 71/73.
- Removing the key scoping, the open re-application answer and the OPEN condition: 70/75.
- Removing both root-cause refusals (NOT_REFUSED and UNKNOWN_ROOT_CAUSE) at 1fdb3eed32: 83/88.

Explainer: after an LMIA file is submitted, staff can log what the officer asked and by when, and the file shows "Answer the officer" on that day. If the stream's rules need an ad to stay up until the decision and none is up, the file warns. An approval starts the validity clock from the letter's date and reminds the team before it ends, if the rule has a real source. A refused or withdrawn file can be re-applied, opening one new linked file with the same job. A refusal can carry a root cause from the release's list. The government fee shows as not known until the rules carry it.

**On the demo:** API only; no screen until CS-98s2. At :4400 nothing new shows.

**Cost:** US$0. No model call. Live AI off.

**Round 1 at 87e4414c:**
- **Reviewer: Changes** (4 Important, 3 Nit).
  - I1 census → fixed (SETS_FIRM entry; a test that firm B's job tells nobody).
  - I2 the acknowledgement covered a later lapse → fixed (end date in the fingerprint; tests).
  - I3 untested behaviours → tests (a Sample row arms no reminder; a crash before the link; the acknowledgement holds).
  - I4 the copy gap → Question 4.
  - N1 → reworked twice (see round 2); N2 → fixed; N3 → Notes.
- **Breaker: no Must, 3 Should, 6 Could.**
  - S1 an upper-case id armed reminders nobody received → fixed (lower-cased), with a test.
  - S2 Re-apply on a reopened file → fixed, with a test.
  - S3 a reused key silently answered the old file → fixed, with a test.
  - C2 a retired stream → fixed; C4 a year 9999 date → fixed.
  - C3, C5 → Notes; C1 → covered by the later one-live-re-application rule; C6 (error field names without `job.`) → left as is.

**Round 2 at dbeb16df: reviewer Block** (1 Important, from the N1 fix: a keyless retry after a lost answer opened a second file) → fixed in 14bb170f (a keyless Re-apply answers the open re-application), with tests.

**Fresh reviewer** (REVIEW.md §6; no Lead reachable from this cloud session to allow round 3), whole part at 14bb170f: **Changes** (2 Important, 2 Nit).
- I1 a caller key replayed across earlier files → fixed in 1cab9258 (one live re-application per file; the key scoped to the earlier file).
- I2 a file once reopened could never be re-applied → fixed (refused only while open).
- N1 → fixed; N2 → kept as a defensive check.

**Fresh reviewer: Approve 1cab9258d9af04c060d3e2632aa4d3a5d8e9a865** (before the Lead's answers).

**After the Lead's answers, at 447f3a6f** (the root cause, the fee line and the port):
- **Fresh reviewer: Changes** (1 Important, 1 Nit). I1: the closed-file refusal had no test → test added in 3227a86455 (close a refused file; PUT is 409 `CASE_CLOSED`, the cause unchanged, no audit line, no action offered). N1: a PUT that changes nothing wrote an audit line → fixed in 3227a86455, with a test.
- **Breaker: no Blocker, no Major, 7 Minor.**
  - R3-m2 (the same as N1) → fixed, with a test.
  - R3-m5 a release with no root-cause list still offered the action → fixed (`can.recordRootCause` false), with a test.
  - R3-m6 the fee offer's description check was looser than the invoice line's → fixed (no broken, control, C1 or bidi character; some visible text), with a contract case.
  - R3-m1 a root cause tied to another stream: the release's rows are frozen per combination (`engine/snapshot.ts`, CS-98r), so a pinned file never sees another stream's row; left as is, the same as the other reference lists.
  - R3-m3 last writer wins on two sessions' PUTs: every change has its audit line; left as is, as the other optional fields of the file.
  - R3-m4 a code later retired reads with label null: the code is kept and shown; a new choice needs a current code. Left as is.
  - R3-m7 the port does not check the case id: FO-7b's adapter checks it; the contract can name it then. Left to FO-7b (Notes).
- Mutations at 3227a86455: removing the closed-file refusal and the description check: 89/92.
- **Fresh reviewer: Approve 3227a86455f71c867822f65d9bfe0c033df84cef** (round fresh-2b). Commits after it are records only; after the hold a reviewer line goes on the final head.

**Questions for the tech lead, answered** (19 Dec, `answers-pr2.md`): 1 fee source → "not known" now, then the release's fee lines (follow-up); 2 the fee-offer port → built; 3 the root cause → built, with one migration; 4 Re-apply copy → agreed; 5 officer task → not met, follow-up; 6 fee awaiting request → not met, follow-up. The hold (P-1121): the body file is pushed after Sun 20 Dec 20:00 IST, so the head moves after the Approve by records-only commits; a reviewer line goes on the final head.

Notes: the reminder kind; late reminders not sent (as the other reminders); two clocks (as part 1); re-arming after a failed arm (follow-up); the fee-offer port does not check the case id (breaker R3-m7): FO-7b's adapter checks that the case is the firm's, and adds the contract case.

Duplicate check: searched branches and open PRs ("CS-98d", "cs98d", "lmia-decision", "reapply", "officer-contact", "validity": only this row's PR 1 branch; https://github.com/expat-ready/xpatready/pull/7832 changes `recruitment.ts` and `check_cs98c_recruitment.ts`, both untouched here), `BACKLOG*.md` (CS-98d only), `main`'s code (`corp_officer_contact`, `corp_case_link` and the validity table exist unused; no route) and `qa/BUGS.md`; none.

Docs read: none (no new library API)

Card changed: `api/src/MODULE.cases.rows/CS-98d.md` (api-cases): two lines for part 2 (routes, tables, the new column and the port).
Card unchanged: `api/src/features/MODULE.md` (api-features): `case-corporate.ts` only registers the new controller, service and reminder factory; no entry point, invariant, table or test of that card changes.
Pre-existing: `api/src/MODULE.cases.md` is 41 lines on main (over 40); this PR does not touch it.

Size: about 780 changed lines across 12 files; about 230 of them are the check.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPRA46NGj6JVoBYetM
