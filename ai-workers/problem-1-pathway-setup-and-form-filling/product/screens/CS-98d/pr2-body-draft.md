Title: runtime: CS-98d part 2 (R1.98) — officer contact, the no-channel-posted MAJOR, the validity clock and its reminders, Re-apply as a linked new file

**What and why.** Item R1.98, row CS-98d, PR 2 of 2 (brief `night/briefs/2026-12-19-2.md`, Lead 21, 19 Dec; decision P-1121: built now, held out of the merge queue until Sun 20 Dec 20:00 IST). It is stacked on PR 1 (`claude/runtime-cs98d-decision`); its diff is `64319841..` this head. API only, no screen, no migration, no `web/` file.
Three parts of the brief's PR 2 are **not built and wait for the tech lead**, because each needs a migration, a rule-format change or another lane's shared port (the brief says: "No migration is expected: if one is needed, stop and ask"):
- the refusal's root-cause category (no column to store it);
- the per-position processing fee (CS-98r's rules have no fee table);
- the government fee line through `ClientMoneyPort` (no method for it).
These are Questions 1–3 below, each with a recommendation (`product/screens/CS-98d/questions-pr2.md`).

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
- **Firm walls:** the firm comes from the session; another firm's file is 404 on every route. `case-delivery/corporate/after` is on the CS-W3 census (SETS_FIRM: its job runs in its own firm).

**Checks and results** (this cloud copy, 19 Dec):
- `tsx studio/tests/check_cs98d_lmia_decision.ts 4431 xr_studio_rt_cs98d`: exit 0, 75/75 (part 1's 41 plus part 2's 34).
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
- Every acceptance line of the row has a pass and a fail in `tests/check_cs98d_lmia_decision.ts`, split between the two PRs. This PR: officer contact; the no-channel MAJOR; the validity clock and its reminder firing once at its lead time on a fixed clock; Re-apply creates a new file linked to the earlier one. The fee line using the release's value waits for Questions 1–2.
- The CS-98b, CS-98c and case close suites still pass.
- The breaker has no open Must (money: not built here, see Questions).
- A fresh reviewer's Approve is on the full head.
- CI is green after the hold, and the Lead reads the diff.

Stop after 3 tries on any step.

Mutation: four mutations turned the check red, and the code was restored after each.
- Removing the closed-file guard in `ValidityReminders.planOf` and the end-date test in `posted()`: 60/63 (an earlier test had missed the first; it now reads the handler's count).
- Removing the reopened-file refusal and the end date in the fingerprint: 70/72.
- Removing "answer the open re-application": 71/73.
- Removing the key scoping, the open re-application answer and the OPEN condition: 70/75.

Explainer: after an LMIA file is submitted, staff can log what the officer asked and by when, and the file shows "Answer the officer" on that day. If the stream's rules need an ad to stay up until the decision and none is up, the file warns. An approval starts the validity clock from the letter's date and reminds the team before it ends, if the rule has a real source. A refused or withdrawn file can be re-applied, opening one new linked file with the same job.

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

**Confirmation: Fresh reviewer: Approve 1cab9258d9af04c060d3e2632aa4d3a5d8e9a865.** Commits after it are records only.

**Questions for the tech lead** (`product/screens/CS-98d/questions-pr2.md`, each with a recommendation):
1. Where the per-position processing fee comes from: CS-98r has no fee table. Recommendation: a `processing_fee` rule table as a small CS-98r row; until then the line reads "not known".
2. The fee line through ClientMoneyPort: a new `ClientMoneyFeeOfferPort` beside the port, with a fake and a contract test; the real adapter is FO-7b's. This needs the money lane's OK or yours.
3. Where the refusal's root cause is stored: a nullable `refusal_root_cause_ref` on `corp_job` (one additive migration).
4. What Re-apply copies: the answers and employer documents wait for CS-98s3a and AG-9-39.
5. Officer contact's "dated task for the file owner": the summary item for Release 1; a PF-29 task later.
6. "Fee: awaiting request" (US-24): buildable now, a follow-up row.
0. The hold (P-1121): the body file is pushed after Sun 20 Dec 20:00 IST, so the head moves after the Approve by records-only commits. Recommendation: a reviewer line on the final head.

Notes: the reminder kind; late reminders not sent (as the other reminders); two clocks (as part 1); re-arming after a failed arm.

Duplicate check: searched branches and open PRs ("CS-98d", "cs98d", "lmia-decision", "reapply", "officer-contact", "validity": only this row's PR 1 branch; https://github.com/expat-ready/xpatready/pull/7832 changes `recruitment.ts` and `check_cs98c_recruitment.ts`, both untouched here), `BACKLOG*.md` (CS-98d only), `main`'s code (`corp_officer_contact`, `corp_case_link` and the validity table exist unused; no route) and `qa/BUGS.md`; none.

Docs read: none (no new library API)

Card changed: `api/src/MODULE.cases.rows/CS-98d.md` (api-cases): two lines for part 2.

Size: about 615 changed lines across 8 files, half of them the check.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPRA46NGj6JVoBYetM
