# Lead 15 hand-over for the early account switch (4 Dec, written 10:1x IST; switch about 11:30 IST)

Founder's yes to the early switch: "Yes, 11:30", typed to the Founder desk (local_f63dd68c) at 10:13 IST. Meter 85% at 10:11 (old account). Reason: the chain starts of P-909 wait for the new account; waiting for 95% (about 14:30) costs about 3 h.

## Read first on the new account
1. DECISIONS P-907, P-908, P-909 (word for word). The plan: `design/plan-even-108-2026-12-04.md` (rows by day 78 → 89 → 99 → 108, five moves, 18 chain lanes). Row details, grants and URLs: `design/plan-3day-2026-12-04.md` (its counts are superseded by P-909).
2. Lead 14's pages: `history/STATE-2026-12-04-0930-lead14-running.md`, `history/STATE-2026-12-04-0935-lead14-handover.md`.
3. Founder desk: "Founder desk · 4 Dec 09:50 IST", local_f63dd68c-e501-4e69-a4cf-fa9aae39e667 (took over from local_35ed2bcd at 09:50). It starts the 18 chain lanes on the new account (dup check first) and reports every 30 min against the 108 line.

## Done by Lead 15 (09:36-10:1x)
- Took over from Lead 14 at 09:36 IST. Records PR #4884 merged; #4889 (P-908, PF-8e evidence) labelled after an independent reviewer's Approve on b48fb46891.
- 3-day plan checked and sent; then P-908 (target 108) and P-909 (even schedule) recorded; even plan written (78229d8358).
- PF-8e AWS reads committed: `reports/aws-evidence/2026-12-04/` (sha256 checked). Ruling: R1.1's clause is "in Canada", met (ca-west-1 is the PF-8rc backup copy vault plus the CDK bootstrap). PF-8e's words "sit in ca-central-1" are to be reworded in BACKLOG (owed). qa: `hsts=0` on staging's HTTP lines needs reading.
- SES: the founder submitted production access (ca-central-1, Transactional, website www.expatready.com), under review up to 96 h. Account-level suppression Enabled (bounces and complaints, desk checked). **Gap found:** no SES configuration set and no event publishing in CDK, and the API's `mailLine("bounced")` has no caller, so `xr-staging-mail-bounce-rate` can never fire. Backlog row owed (configuration set → SNS → the app's bounce metric), before launch.
- Labelled: #4858 (R1.15 PF-8s p1, Lead read 9885778ac), #4857 (R1.58 FO-7s3b p2; CI fixed by its lane at 9f7cb05; Lead allowed round 3; label on a90d0820ca), #4886 (console routes; opened as draft by Lead 15, Reviewer line posted, ready, labelled on 07557164e3).
- Opened draft #4888 (R1.58 FO-7m monthly trust check, claude/beautiful-ramanujan-ohnzcn); answered its 5 questions; "Lead allows round 3" posted for two fixes (firm's time zone for "today"; no note stored at zero difference).
- Answered #4876 (R1.95 p4 updates j_95 W2 itself) and #4880 (R1.95 p5: 1-3 accepted; follow-up PF-22v-f1 `seesAll`, owed in BACKLOG).
- Grants: BoldSign key added to the Mac Keychain by the founder (10:12, from Secrets Manager); Stripe next; Google test user; Meta when PF-19mc has a PR.

## In flight at the switch
- Queue: #4841 (R1.64), #4875 (Stripe W4), #4858, #4857, #4886, #4889.
- #4874 FO-15a: head moving (c4c29528af at 10:00); needs its Reviewer line and a Lead read at the newest head.
- #4882 AUD-2c and #4883 PF-F3g GuardDuty (drafts): Lead's CDK read owed before any label; #4883's lane must give a real Reviewer line; deploys only on the founder's yes (6 Dec window).
- #4888 FO-7m round 3; #3808 R1.57 (lane pushes its fresh-reviewer comments to a file; the Lead posts them, marks ready, labels on green; plus a question on #3692).
- Date-bug re-runs after 10:31 IST: #4804, #4799, #3686 (if not done before the switch: the first check on the new account).
- 13:00-14:00 IST pipeline window (P-902, the founder merges): one tools PR: batch setting from measured failures (`max_parallel_checks` is 12 on main), quarantine of the four checks red in every run (check_pf21s_complaints_browser, check_fo7r_statement, check_fo7r_statement_send, check_fo7s3c_refund_browser; S8's 300 ms limit), cleanup B3.
- Nightly 4 Dec 02:06 red on restore-drill (run 47197678842): not yet read.
- Owed to the founder: human sample R1.35 and R1.87; one more standby Lead (only Lead 16, local_2727d5ad, now; after the switch both standbys are new sessions).
- Owed records: BACKLOG rows (SES events, PF-22v-f1, PF-8e wording), OS-88, OS-89, cycle-plan.json for the 4 Dec cycle, qa's R1.6 hold-lift PR (open refused for the lane).
