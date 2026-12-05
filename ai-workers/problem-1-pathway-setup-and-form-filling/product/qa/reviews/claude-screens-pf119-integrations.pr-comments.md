Reviewer: Changes 38a61af8341b4bad553c1f669b23b61596d688c1
Round-1 answers (screens/PF-119/review.md; break-report.md, the breaker's Changes), all fixed in 738c40860d, check_pf119_integrations 32/0:
* Review I1 / breaker M1, m2, m3: each check now reads the bound adapter's own not-ready reason, from main's own rules (`features/platform-integrations.ts` notReadyOf): SES without a sender (Not working), Stripe without its webhook secret (runtimeBillingPorts.notReady) or the Connect secret (makeCardRail.notReady), a Cognito pool without an app client (CognitoIdentity.ready) or with two-step off (as cognito.ts:43 refuses), live AI without its key file (existence only, never read). Fail cases for each; mutation: the email gate removed → 30/2.
* Review I1 (AI) / breaker m4: only a provider-side reason (main's launcherReason codes: usage limit, busy, timeout, spend cap, live off) turns the AI line red, in fixed words; a run that stopped on its content leaves it Working. BLOCKED counts.
* Review I2 / breaker M2: a row older than 15 minutes (Sample: three missed runs) reads Not working, "out of date: the checks have stopped", with what to do; "Not checked yet" turns Not working past the same age. The jobs line carries SA-08 §3.2's Waiting and Failed counts (pg-boss 12's getQueues; a new PgBossJobs.counts). Mutation: the age rule off → 30/2.
* Review I3: the key is `system/integration:view` (SA-08 v2.13 §10 line 759) in the migration, rollback, route, tests and records.
* Review I4 / breaker m5, n1: realProbes keep only the error's name and HTTP status (plainError, as PF-23's SES adapter); redact() also hides ARNs, IP addresses, Bearer/Basic tokens, password=/token= pairs, short JWTs, hex tokens of 20+, Stripe object ids, paths and %40 emails, strips zero-width and bidi characters (so a key stays one word) and cuts by character.
* Breaker m1: redact() scans the first 600 characters only: 10,000 characters of "a@" now take under 0.5 s (fail case).
* Breaker m6: rollback.sql removes the check job's pg-boss schedule (other schedules kept; fail case).
* Breaker m7: each row is stamped with its check's start time and never overwritten by an older run (fail case).
* Breaker n2: one row that cannot be written no longer stops the others (fail case).
* Review n1 / breaker n3: each probe has an abort signal (4 s) and its AWS client is destroyed after.
* Review n2 (aud3's exact list): not changed, reason: as the PR body says, PF-117's open PR edits that line; the Lead may add it after both merge.
* Review n3 / breaker n5 (rules restated): the readiness now comes from main's own functions; the files rule still reads PLATFORM_FILES as files/choose.ts does: a small copy, left with this reason.
* Breaker n4 (HeadBucket is billed, about US$0.004 a month; a SES sandbox account reads Working): the billing is in the questions below; the sandbox is now a fact on the email line (productionAccess), not a red line.
* Pre-existing (SES sender, BoldSign never bound): named in the PR body, not changed here.

Question for the tech lead: (1) HeadBucket is a billed S3 request (under US$0.01 a month): accepted as US$0? (2) The deploy role needs ses:GetAccount and s3:ListBucket or those lines read Not working. (3) The audit archive and SA-08 §3.2's mailbox, WhatsApp and invoice-copy lines are not listed (no adapter on main).

Reviewer: Block 210cbd1fd89f4519b3f091bb593c4bcfc616f95a
Round-2 answers (screens/PF-119/review-r2.md), fixed in adfdc6b3f5, check_pf119_integrations 34/0, typecheck 15 known, 0 new:
* I1 (false red from "US$" in content messages): a BLOCKED run reads as the usage limit; a FAILED run turns the line red only for busy, timeout or live off; the spend-cap code is no longer read. Fail case with both of main's messages (sources.ts:467, :610). Mutation: spend cap read again → fails.
* I2 (rollback in the wrong schema): rollback.sql deletes from platform_jobs.schedule (JOBS_SCHEMA); the test builds that schema and asserts JOBS_SCHEMA is platform_jobs. Mutation: pgboss.schedule again → fails.
* n1: a row not written is logged (integration_row_not_written, the service only).
* n2 (skip-if-newer not atomic): not changed, reason: two runs need a manual run besides the 5-minute tick, and the worst case is one row a run behind until the next run.
* n3: IPv6 needs eight groups or "::"; "12:00:05" stays, "fe80::1" is hidden (fail and pass cases).

Question for the tech lead: round 2 was the last round; both Important findings are fixed at adfdc6b3f5. Please post `Lead allows round 3:` (or a fresh reviewer's whole-head review) for adfdc6b3f548538fe3c58f082c19fcff2fde9fe5.

Reviewer: Approve 9b92026fd1ca7a91a188f67cf379e536f95e4ad7
Round 3 (Lead 22 allowed it on #4959), diff-only from 210cbd1fd8: 0 Important, 1 Nit, 0 Pre-existing (screens/PF-119/review-r3.md). r2 I1 and I2 fixed; n1, n3 fixed; n2's reason accepted; the tech lead's three answers applied. The reviewer's own suite run hit a shared Prisma client generated from another copy's schema (a setup fault, not this diff); rebuilt here, check_pf119_integrations 35/0 at this head; typecheck 15 known, 0 new. This commit adds only review-r3.md and these lines (records).
* Nit 1 (a FAILED run that says "429 rate limit" and also quotes a cost reads Working, as launcherReason checks US$ first): left, reason: a change now would need another review round; a one-line follow-up (test the busy words before launcherReason) for the tech lead to place.
Note for the tech lead on answer (1): HeadBucket is not Refresh-only in this part; there is no Refresh until part 2's page, so it runs with the 5-minute check job (under US$0.01 a month), as the PR body says. Please confirm, or say whether storage should leave the scheduled run.

Reviewer: Approve a5e71fa3c8c5e07d9523cb1ddc0705202b9c734c
Re-stamp review (one diff-only round, Lead 23's limit of 2): main merged at bb9afa47ad with no conflicts or hand edits; the migration re-stamped to 20261205022500_shared__pf119_integrations (CI migration-slots: after main's newest 20261204190000; still true at main 5a8e2fd526, which merges cleanly), SQL body unchanged, every reference renamed (screens/PF-119/review-restamp.md: 0 Important, 0 Nit). After the merge: check_pf119_integrations 35/0 (the reviewer's re-run too, rollback and re-apply under the new name), check_pf4s_system_signin 104/104, pf12_walls 110/0, aud3_access 67/0, pf14_jobs 95/0, typecheck 15 known 0 new. This commit adds only review-restamp.md and these lines (records).
Question for the tech lead: PF-119 part 1 is approved at a5e71fa3c8 (code). Marking it ready and labelling it was refused here, word for word: "Permission to use Bash with command cd /home/user/wt-pf118 && gh pr ready 4954 --repo expat-ready/xpatready 2>&1 has been denied." (the same lane, on #4954; no built-in browser in this session). Please mark #4959 ready and add `review: approved`. Still open from round 3: confirm HeadBucket on the 5-minute job (no Refresh until part 2).
