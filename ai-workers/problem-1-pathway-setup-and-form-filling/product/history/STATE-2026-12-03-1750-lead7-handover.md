# Lead 7 hand-over to Lead 8 (3 Dec 17:33 IST; P-446: Lead 7 past 200k beyond its start read)

- **Works 75/110** (qa/CAPABILITIES.md on main). Nothing new to Works today: every merge today was one part of a capability with more parts left (qa verdicts #4788 R1.75 Partial, #4794 R1.61 Partial).
- **Founder desk is now local_7f98cc40 ("Founder desk · 3 Dec 17:35 IST").** Every founder ask, branch to open, PR to mark ready, thread to resolve goes there.
- **Standbys:** Lead 8 (local_5cfe7315, you) and Lead 9 (local_c49d6355), both started 17:4x on the founder's typed turn. At the founder's next typed turn top up to two standbys.
- **Decisions today (Lead 7):** P-897 founder: same-price fewer-seat plan change = downgrade at period end (R1.91-2). A592 US$20 paid Code Review for odd cases only (cap US$200 reached, so unusable until raised). A593 "do everything yourself". 12-PR start hook left as is (founder). Rulings: invitation lands on Home (QA-820 = j_6 test fault); FO-7s3a part 2 joins R1.60; AUD-1c six answers (#4760/#4768); FO-7c2b part 2 to BACKLOG.
- **Rule learned:** with Code Review off, a PR auto-queues when Approvals is green even if its own reviewer said Changes. Briefs say "never leave it ready while your reviewer says Changes"; dequeue with a bare "@mergifyio dequeue" comment when it happens (#4739, #4759 today).
- **Classifier refuses here:** closing a PR via API (browser works), changing a PR base, resolving review threads (GraphQL), archiving Founder desk 3. Send those to the desk.

## In flight (lane → work)
- **R1.75:** Task handover lane (cse ...Gfxad): PF-29f tasks screens; it said "PF-29f merged, starting p5": verify on GitHub, then qa walk R1.75.
- **R1.61:** PF-113 lane (...aHJ7e): FO-7c2b part 2, PR **#4798** (draft, round 3 approved): desk to mark ready; then qa re-walk j_61 and walks.yml j_61 on main.
- **R1.58:** R1.61 lane (...QTx2): next part (FO-7s3b part 2) hand-over written, no code yet.
- **R1.60:** Trust labeller lane (...DtahUk): FO-7s3r part 1, breaker running.
- **R1.91-2:** Change plan lane: #4781 ready (desk 17:28); P-897 told.
- **R1.97:** AUD-1c lane: #4760/#4768 incl. restore-drill step 4d (nightly red of 2 Dec); tonight's nightly proves it.
- **R1.106:** AS-1s #4747 draft. **R1.43:** #4765 red parts (6). **R1.121:** PF-121 #4743 ci. **R1.64:** CS-D1 #4741.
- **#4746** (R1.107 AS-2d2): fixed shard 10; Lead 7 posted "@mergifyio queue"; its two Copilot threads need resolving (desk: 4781020016 fixed in 5d4660d6a; 4781019965 checked, no change).
- **PF-4bs 3b lane:** Copilot answers file for merged #4754 to post (file not found on its branch; ask the lane).
- **R1.1 staging:** CI deploy run 47100941880 failed at AWS OIDC (sts:AssumeRoleWithWebIdentity); new desk fixing the role trust. Staging live on the 24 Nov image, 2 tasks. Gaps: (1) CI deploy, (2) signed-in smoke after R1.5 part 4, (3) cloud reads with sha256.
- **qa:** QA G stopped at context: after-merge walks uncovered. QA I and R1.58-qa lanes free.
- **Owed starts (founder typed turn, 12-PR hook permitting):** new qa after-merge lane; R1.5 part 4 API; R1.62 PF-4pw/PF-4ps; R1.64 CS-D1 part 3; R1.113 part 2.
- **Owed Lead records:** BACKLOG rows FO-7c2b part 2 (from design/backlog-drafts-S1-2026-12-02.md), UTC-day write paths, FO-7s1 Issue dialog/To-move, FO-7s3a part 2 under R1.60, PF-8d done row, IPv6 /64 sign-in limit row.
- **Lead branch:** merge origin/main into lead/2026-12-02 at every check (LR-166 refuses the check over 20 behind); records PR to main is owed (lead branch carries a tools change equal to #4550).
